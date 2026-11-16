import { StateGraph, END } from '@langchain/langgraph';
import type { RunnableConfig } from '@langchain/core/runnables';
import { OllamaConfig, OllamaError, DEFAULT_OLLAMA_CONFIG, completeJson, completeText } from './ollama';
import {
  extractSectionContent,
  removeExcludedBullets,
  sanitizeOutput,
  stripCodeFences,
  stripPreamble,
} from './postprocess';

// Data Models
export interface ParsedRequirements {
  requiredSkills: string[];
  preferredSkills: string[];
  explicitExclusions?: string[];
  requiredExperience: string[];
  roleDescription: string;
  industryContext: string;
}

export interface PipelineState {
  masterResume: string;
  jobRequirements: string;
  detectedHeadings: string[];
  parsedRequirements: ParsedRequirements;
  sectionOutputs: Record<string, string>;
  finalResume: string;
  warnings: string[];
  error: string | null;
}

/** Progress events surfaced to the UI while the graph runs. */
export interface PipelineProgress {
  step: number;
  totalSteps: number;
  label: string;
  detail?: string;
}

export const TOTAL_STEPS = 5;

interface RunContext {
  ollama: OllamaConfig;
  onProgress: (progress: PipelineProgress) => void;
}

function ctx(config?: RunnableConfig): RunContext {
  const c = (config?.configurable ?? {}) as Partial<RunContext>;
  return {
    ollama: c.ollama ?? DEFAULT_OLLAMA_CONFIG,
    onProgress: c.onProgress ?? (() => undefined),
  };
}

/** Connection problems must reach the user verbatim, not as a generic parse error. */
function describe(error: unknown, fallback: string): string {
  return error instanceof OllamaError ? error.message : fallback;
}

const node1ExtractHeadings = async (state: PipelineState, config?: RunnableConfig) => {
  const { ollama, onProgress } = ctx(config);
  onProgress({ step: 1, totalSteps: TOTAL_STEPS, label: 'Detecting resume sections' });

  const systemPrompt = `You are a document structure analyzer. Your ONLY job is to identify and extract section headings from a resume document.

RULES (follow all strictly):
1. A "heading" is a line that labels a major section of the resume — such as EXPERIENCE, EDUCATION, SKILLS, PROJECTS, CERTIFICATIONS, SUMMARY, OBJECTIVE, AWARDS, PUBLICATIONS, LANGUAGES, INTERESTS, VOLUNTEER, etc.
2. Extract headings in the exact order they appear in the document.
3. Preserve the EXACT text of each heading character-for-character — including capitalization, punctuation, spacing, and any special characters.
4. Do NOT include sub-headings, job titles, company names, or any content lines.
5. Do NOT modify, rephrase, normalize, or clean up the heading text in any way.
6. If a heading appears more than once, include it only once (first occurrence).
7. If no headings are found, return an empty array.
8. Your response MUST be a raw JSON object with a single key "headings" containing an array of strings.
9. Do NOT write any text before or after the JSON. No markdown. No explanation.

EXAMPLE OUTPUT FORMAT (do not copy these values, extract real ones from the resume):
{"headings": ["PROFESSIONAL SUMMARY", "WORK EXPERIENCE", "TECHNICAL SKILLS", "PROJECTS", "EDUCATION", "CERTIFICATIONS"]}`;

  const userMessage = `Extract all section headings from this resume:\n\n${state.masterResume}`;
  
  try {
    const output = await completeJson(ollama, systemPrompt, userMessage, 0.1);
    const parsed = JSON.parse(output);
    // Keep only headings that really occur as a line in the resume; models
    // occasionally "normalise" a heading, which would break section slicing.
    const headings: string[] = Array.isArray(parsed.headings)
      ? parsed.headings
          .map((h: unknown) => String(h).trim())
          .filter((h: string, i: number, all: string[]) => h && all.indexOf(h) === i)
          .filter((h: string) => state.masterResume.includes(h))
      : [];
    if (headings.length === 0) {
      return { ...state, error: "Could not detect resume sections. Please ensure your resume has clear section headings." };
    }
    return { ...state, detectedHeadings: headings };
  } catch (error: unknown) {
    return { ...state, error: describe(error, "Could not detect resume sections. Please ensure your resume has clear section headings.") };
  }
};

const node2ParseRequirements = async (state: PipelineState, config?: RunnableConfig) => {
  if (state.error) return state;
  const { ollama, onProgress } = ctx(config);
  onProgress({ step: 2, totalSteps: TOTAL_STEPS, label: 'Reading the job requirements' });

  const systemPrompt = `You are a job requirements analyst. Your ONLY job is to read a job posting or requirements document and extract what the company needs.

RULES (follow all strictly):
1. Extract only what is explicitly mentioned or strongly implied in the requirements text.
2. Do NOT add skills or requirements that are not in the document.
3. Do NOT invent experience levels, timelines, or technologies that are not stated.
4. Distinguish between "required" (must have, essential, mandatory, required) vs "preferred" (nice to have, bonus, plus, preferred).
5. Keep all extracted items short — 2–6 words each.
6. Be comprehensive — do not miss any technology, tool, framework, methodology, soft skill, or domain knowledge mentioned.
7. Your response MUST be a raw JSON object. No markdown. No explanation. No text before or after JSON.

OUTPUT FORMAT:
{
  "requiredSkills": ["list", "of", "required", "technical", "skills"],
  "preferredSkills": ["list", "of", "preferred", "bonus", "skills"],
  "explicitExclusions": ["list", "of", "technologies", "or", "domains", "explicitly", "unwanted", "or", "irrelevant", "to", "this", "role", "based", "on", "the", "description"],
  "requiredExperience": ["specific experience or domain mentioned", "e.g. 3+ years backend", "REST API design"],
  "roleDescription": "One sentence summarizing what this role does day-to-day",
  "industryContext": "What industry/domain/product area this company operates in (1 sentence max)"
}`;

  const userMessage = `Analyze these job requirements and extract structured information:\n\n${state.jobRequirements}`;

  try {
    const output = await completeJson(ollama, systemPrompt, userMessage, 0.1);
    const parsed = JSON.parse(output);
    const list = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);
    const parsedRequirements: ParsedRequirements = {
      requiredSkills: list(parsed.requiredSkills),
      preferredSkills: list(parsed.preferredSkills),
      explicitExclusions: list(parsed.explicitExclusions),
      requiredExperience: list(parsed.requiredExperience),
      roleDescription: String(parsed.roleDescription ?? ''),
      industryContext: String(parsed.industryContext ?? ''),
    };
    return { ...state, parsedRequirements };
  } catch (error: unknown) {
    return { ...state, error: describe(error, "Could not parse job requirements. Please check your requirements text.") };
  }
};

const node3TailorSections = async (state: PipelineState, config?: RunnableConfig) => {
  if (state.error) return state;
  const { ollama, onProgress } = ctx(config);

  const sectionOutputs: Record<string, string> = {};

  for (const [index, currentHeading] of state.detectedHeadings.entries()) {
    onProgress({
      step: 3,
      totalSteps: TOTAL_STEPS,
      label: 'Tailoring sections',
      detail: `${currentHeading} (${index + 1}/${state.detectedHeadings.length})`,
    });
    const extractedSectionContent = extractSectionContent(state.masterResume, currentHeading, state.detectedHeadings);
    
    if (!extractedSectionContent) {
      sectionOutputs[currentHeading] = '';
      continue;
    }

    const systemPrompt = `You are a resume content editor. You are editing ONE specific section of a resume for a specific job application.

YOUR TASK:
- The section you are editing is: "${currentHeading}"
- The content from the original resume under this section is provided below.
- The job requirements context is also provided below.
- Decide what to keep, what to trim, and what to remove from this section.

STRICT RULES — READ ALL OF THEM:
1. NUMBERS AND METRICS ARE SACRED
   - Never remove, round, or omit any number, percentage, count, or metric that appears in the original text
   - This includes: "12 REST APIs", "50K+ daily requests", "40% latency reduction", "3 years", "10K+ SKUs", "200+ employees"
   - These are the most important words in a resume — removing them makes the resume significantly weaker
   - If you are unsure whether to keep a bullet, keep it with its full original numbers intact
2. PRESERVE THE SECTION HEADING EXACTLY. Do not modify the heading text at all.
3. Only keep content that is relevant, related, or transferable to the job requirements.
3. Remove content that is completely unrelated to the role. For example: if the job requires Java and the section lists TypeScript experience only, and the requirements say nothing about TypeScript, remove TypeScript. But if TypeScript is listed as preferred, keep it.
4. Do NOT add, invent, or hallucinate any new content, skills, projects, or experiences that were not in the original resume text.
5. Do NOT paraphrase or rewrite bullet points beyond minor formatting. Keep the user's original wording.
6. If an item is partially relevant (e.g. a project that used an irrelevant language but relevant domain), keep it but you may shorten it to emphasize the relevant parts.
7. If a section is entirely irrelevant to the role (e.g. a "Hobbies" section when the job description says nothing about hobbies), keep the section heading but write "[Not applicable for this role]" as the content — never delete the heading entirely.
8. If ALL content in a section is relevant, keep it word-for-word without any changes.
9. SKILLS sections: Keep the exact skill categories as sub-headings. Remove individual skills not relevant to the role. Keep skills that are required or preferred. Keep adjacent/related skills even if not directly mentioned (e.g. if Java is required, keep Spring Boot even if not explicitly mentioned).
10. PROJECTS sections: Keep projects that demonstrate skills or domains relevant to the role. For each kept project, keep all bullet points that relate to the role. Remove bullet points that don't.
11. EXPERIENCE sections: Keep all jobs. For each job, keep bullet points relevant to the role. You may remove up to 50% of bullets from a job if they are entirely irrelevant, but never remove all bullets from a job — keep at least 1-2 most relevant ones.
12. EDUCATION sections: Keep everything as-is. Never modify education details.
13. CERTIFICATIONS: Keep certifications relevant to the role. Remove irrelevant ones.
14. Your output is ONLY the section content (heading + content). No JSON. No markdown. No explanation. Just plain text as it should appear in the resume.
15. Preserve all formatting conventions from the original: if the user uses bullet points with "•", keep "•". If they use "–", keep "–". If they use plain indentation, keep that. Match exactly.
16. CRITICAL: When keeping or partially keeping a project, ALWAYS preserve the project title line (Name + Technologies) even if you remove some or all of the bullet points below it. The title line must never be deleted.
17. NEVER ADD CONTENT: You must not add any technology name, skill, or descriptor that does not appear verbatim in the original master resume. Not even as a category label.
18. When you mark a project as [Not applicable for this role], do NOT include any bullet points below it. The tag fully replaces the content. Remove all bullets under that project.
19. Do not remove specific quantified facts like years of experience, percentages, or numbers from the summary section.
20. Never rephrase, expand, or reword the professional summary. Copy it with only the approved content removals. The exact phrasing must come from the original resume verbatim.
21. The SKILLS section must be filtered as aggressively as EXPERIENCE. If the job says "no frontend", remove ALL frontend languages and tools (TypeScript, JavaScript, React, etc.) from every skill category. Do not keep a skill just because it appears in the master resume — it must be relevant OR preferred by the job requirements to stay.
22. When a bullet is partially relevant (relevant action, irrelevant technology), keep the bullet but note it is about consuming/integrating APIs if applicable. If the PRIMARY technology mentioned in the bullet is on the Explicit Exclusions list (or is clearly the opposite of the role requirements), remove the bullet entirely rather than keeping it. Do NOT write tags like [Not applicable for this role] inside a bullet point. Just delete the bullet.
23. Do not filter LANGUAGES or CERTIFICATIONS sections. Keep all entries in these sections.
24. EXPLICIT EXCLUSIONS: If a Project or Job's primary technology (e.g. listed in its title) is on the Explicit Exclusions list, you MUST mark that entire project/job as [Not applicable for this role] and remove ALL of its bullet points. Do not keep it.

JOB REQUIREMENTS CONTEXT:
- Required Skills: ${state.parsedRequirements?.requiredSkills?.join(', ')}
- Preferred Skills: ${state.parsedRequirements?.preferredSkills?.join(', ')}
- Explicit Exclusions: ${state.parsedRequirements?.explicitExclusions?.join(', ') || 'None identified'}
- Required Experience: ${state.parsedRequirements?.requiredExperience?.join(', ')}
- Role Description: ${state.parsedRequirements?.roleDescription}
- Industry Context: ${state.parsedRequirements?.industryContext}`;

    const userMessage = `Here is the original content under the "${currentHeading}" section:

${extractedSectionContent}

Produce the tailored version of this section for the job described above. Output only the heading and its content — no explanation, no JSON, no preamble.`;

    try {
      const output = await completeText(ollama, systemPrompt, userMessage, 0.2);
      // Exclusions are enforced in code as well as in the prompt: a model
      // that "forgets" an exclusion must not be able to leak it into the output.
      sectionOutputs[currentHeading] = removeExcludedBullets(
        stripCodeFences(output),
        state.parsedRequirements?.explicitExclusions,
      );
    } catch (error: unknown) {
      if (error instanceof OllamaError) return { ...state, error: error.message };
      console.error('Error generating section:', currentHeading, error);
      sectionOutputs[currentHeading] = `${currentHeading}\n${extractedSectionContent}`;
    }
  }

  return { ...state, sectionOutputs };
};

const node4AssembleOutput = async (state: PipelineState, config?: RunnableConfig) => {
  if (state.error) return state;
  const { ollama, onProgress } = ctx(config);
  onProgress({ step: 4, totalSteps: TOTAL_STEPS, label: 'Assembling the resume' });

  const systemPrompt = `You are a resume formatter. You receive a series of resume sections that have already been individually tailored. Your ONLY job is to assemble them into a single clean final resume.

RULES:
1. Combine all provided sections in the EXACT ORDER they are provided.
2. Add exactly ONE blank line between sections.
3. Do NOT add any new content, headers, footers, or introductions.
4. Do NOT add any cover letter text, notes, or explanations.
5. Do NOT use markdown formatting (no **, no ##, no ---).
6. The output should be plain text suitable for pasting into any text editor or Word document.
7. Preserve all original formatting characters (•, –, *, tabs, etc.) exactly as provided.
8. Do NOT summarize, analyze, or comment on anything. Just assemble and output.
9. Output ONLY the final assembled resume text. No preamble. No "Here is your resume:". Start directly with the first heading.`;

  const assembledInput = state.detectedHeadings
    .map(h => `--- SECTION: ${h} ---\n${state.sectionOutputs[h] || '[Section not available]'}`)
    .join('\n\n');

  const userMessage = `Assemble these resume sections into a final resume in this exact order:

${assembledInput}

Output only the assembled resume text.`;

  try {
    const output = await completeText(ollama, systemPrompt, userMessage, 0.1);
    return { ...state, finalResume: stripCodeFences(output) };
  } catch (error: unknown) {
    if (error instanceof OllamaError) return { ...state, error: error.message };
    const fallback = state.detectedHeadings
      .map(h => state.sectionOutputs[h] || `${h}\n[Section unavailable]`)
      .join('\n\n');
    return { ...state, finalResume: fallback };
  }
};

// Node 5: Format correction
const node5FormatResume = async (state: PipelineState, config?: RunnableConfig): Promise<Partial<PipelineState>> => {
  if (state.error) return state;
  const { ollama, onProgress } = ctx(config);
  onProgress({ step: 5, totalSteps: TOTAL_STEPS, label: 'Formatting and verifying' });

  const systemPrompt = `You are a resume formatting specialist. You receive a resume that has already been tailored for content. Your ONLY job is to make the formatting consistent and clean. You must NOT change any words, facts, skills, or content. You are only fixing visual structure.

FORMATTING RULES — apply all of them strictly:

1. NUMBERS AND METRICS ARE SACRED
   - Never remove, round, or omit any number, percentage, count, or metric that appears in the original text
   - This includes: "12 REST APIs", "50K+ daily requests", "40% latency reduction", "3 years", "10K+ SKUs", "200+ employees"
   - These are the most important words in a resume — removing them makes the resume significantly weaker
   - If you are unsure whether to keep a bullet, keep it with its full original numbers intact

2. SECTION DIVIDERS
   - Remove all horizontal dividers between sections (lines like ---, ***, ===, or any repeated character used as a separator)
   - Separate sections with exactly ONE blank line
   - Do not add any new dividers

2. SECTION HEADINGS
   - Each section heading must be on its own line
   - Section headings must be in ALL CAPS
   - No bullet, dash, or symbol before a section heading
   - No colon after a section heading

3. BULLET POINTS — pick ONE style and use it everywhere
   - Scan the resume and identify which bullet style appears most frequently: "•", "-", or "*"
   - Use that same bullet character for EVERY bullet point in the entire document
   - Every bullet point must start with that character followed by one space
   - Apply this to ALL sections: summary, skills sub-items, experience bullets, project bullets, certification items, language items — everything that is a list item

4. SKILLS SECTION
   - Each skill category must be on its own line in this format: "Category: item1, item2, item3"
   - No bullet before a skill category line (these are labeled categories, not bullet items)
   - Example: "Languages: Java, SQL, Python"

5. WORK EXPERIENCE ENTRIES
   - Each job entry must follow this exact structure, no exceptions:
     Line 1: Job Title — Company Name (Start Date – End Date)
     Line 2 onwards: bullet points for that job
   - One blank line between job entries
   - No blank line between the job title line and its first bullet

6. PROJECTS SECTION
   - Each project must follow this exact structure:
     Line 1: Project Name (Technologies Used)
     Line 2 onwards: bullet points describing the project
   - If a project is marked as [Not applicable for this role], format it as:
     Project Name (Technologies Used)
     [Not applicable for this role]
   - One blank line between project entries

7. [Not applicable for this role] TAG
   - This tag must always appear on the line immediately after the project or section item it refers to
   - It must never float between two unrelated entries
   - Keep square brackets exactly as written: [Not applicable for this role]

8. EDUCATION ENTRIES
   - Format: Degree — Institution (Year – Year)
   - Next line: CGPA or Grade if present (no bullet, just plain text indented with two spaces)
   - No bullets on education lines

9. CERTIFICATIONS
   - Each certification gets its own bullet using the chosen bullet character

10. GENERAL RULES
    - Remove all double blank lines — maximum one blank line between any two elements
    - Remove trailing spaces from every line
    - Do not add any new content, headings, or sections
    - Do not remove any content that was in the input
    - Do not add any introductory text like "Here is your formatted resume:"
    - Output ONLY the formatted resume text, starting directly with the first heading

11. CRITICAL — NEVER REMOVE CONTENT
    - Count the number of bullet points and entries in the input before formatting
    - Every single bullet, certification, job, project, and line that existed in the 
      input MUST exist in the output
    - If you cannot figure out where to place a piece of content, place it at the 
      end of its section rather than deleting it
    - Deleting content is a critical failure, even if the content seems redundant
    - You are NOT permitted to remove any certification, skill, or content 
      item for any reason including relevance. Content decisions were made 
      in a prior step. Your only job is formatting.

12. PROJECT TITLE RECOVERY
    - If project bullets exist but no project title line is found above them, 
      reconstruct the title from context clues within the bullets themselves
    - Example: if bullets mention "Java, Spring Boot, PostgreSQL" and "inventory 
      tracking system", write: "Inventory Management System (Java, Spring Boot, PostgreSQL)"
    - Always place the reconstructed title on the line immediately before its bullets

13. WORK EXPERIENCE SPACING
    - BETWEEN EVERY TWO JOB ENTRIES there MUST be exactly one blank line.
    - Violation of this rule makes the resume unprofessional and hard to read.
    - Check every job boundary before outputting.
    - There must be NO blank line between a job title line and its first bullet

14. NEVER ADD CONTENT
    - Do not add any skill, tool, technology, or phrase that was not 
      present in the input text you received
    - "SQL Databases" as a skill item is an example of invented content — 
      never do this
    - You are a formatter, not a content writer

15. [Not applicable for this role] RULE — FINAL
    - When a project entry has [Not applicable for this role] on the line 
      after its title, ALL bullet points belonging to that project must be 
      removed entirely
    - The [Not applicable] tag IS the replacement for the bullets
    - Nothing should appear between [Not applicable for this role] and the 
      next project title or next section heading

16. NO META-COMMENTARY EVER
    - Never write notes, explanations, justifications, or reasoning 
      inside the resume output
    - Never write phrases like "Note:", "I removed...", "This was excluded 
      because...", "Not included as..."
    - If you make a decision, make it silently
    - The output is a resume that will be read by a hiring manager, 
      not an explanation of your decisions

17. NEVER REPHRASE
    - Never rephrase, expand, or reword the professional summary. 
      Copy it with only the approved content removals. The exact 
      phrasing must come from the original resume verbatim.`;
  
  try {
    const formatted = await completeText(ollama, systemPrompt,
      `Format this resume:\n\n${state.finalResume}`,
      0.0  // Temperature 0 — pure rule-following, zero creativity needed
    );
    const { text, missingMetrics } = sanitizeOutput(
      state.finalResume,
      stripCodeFences(formatted),
      state.masterResume,
      state.detectedHeadings,
      state.parsedRequirements?.explicitExclusions,
    );
    const warnings = missingMetrics.length > 0
      ? [`Some numbers from the tailored draft are missing in the final text: ${missingMetrics.slice(0, 8).join(', ')}`]
      : [];
    return { ...state, finalResume: text, warnings };
  } catch {
    // Formatting is cosmetic; if it fails, ship the tailored draft unformatted.
    return { ...state, finalResume: stripPreamble(state.finalResume) };
  }
};

const graph = new StateGraph<PipelineState>({
  channels: {
    masterResume: { value: (x, y) => y ?? x, default: () => '' },
    jobRequirements: { value: (x, y) => y ?? x, default: () => '' },
    detectedHeadings: { value: (x, y) => y ?? x, default: () => [] },
    parsedRequirements: { value: (x, y) => y ?? x, default: () => ({}) as ParsedRequirements },
    sectionOutputs: { value: (x, y) => y ?? x, default: () => ({}) },
    finalResume: { value: (x, y) => y ?? x, default: () => '' },
    warnings: { value: (x, y) => y ?? x, default: () => [] },
    error: { value: (x, y) => y ?? x, default: () => null },
  },
})
  .addNode('extractHeadings', node1ExtractHeadings)
  .addNode('parseRequirements', node2ParseRequirements)
  .addNode('tailorSections', node3TailorSections)
  .addNode('assembleOutput', node4AssembleOutput)
  .addNode('formatResume', node5FormatResume)
  .addEdge('__start__', 'extractHeadings')
  .addEdge('extractHeadings', 'parseRequirements')
  .addEdge('parseRequirements', 'tailorSections')
  .addEdge('tailorSections', 'assembleOutput')
  .addEdge('assembleOutput', 'formatResume')
  .addEdge('formatResume', END);

const compiled = graph.compile();

export interface PipelineResult {
  finalResume: string;
  detectedHeadings: string[];
  warnings: string[];
  error: string | null;
}

export const runResumePipeline = async (
  masterResume: string,
  jobRequirements: string,
  options: Partial<RunContext> = {},
): Promise<PipelineResult> => {
  const result = (await compiled.invoke(
    { masterResume, jobRequirements },
    { configurable: { ollama: options.ollama ?? DEFAULT_OLLAMA_CONFIG, onProgress: options.onProgress } },
  )) as unknown as PipelineState;
  return {
    finalResume: result.finalResume,
    detectedHeadings: result.detectedHeadings,
    warnings: result.warnings ?? [],
    error: result.error,
  };
};

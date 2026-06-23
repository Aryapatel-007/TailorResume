export interface ResumeSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  masterResume: string;
  jobRequirements: string;
  tailoredOutput: string;
  isGenerated: boolean;
  detectedHeadings: string[];
}

export interface PipelineState {
  masterResume: string;
  jobRequirements: string;
  detectedHeadings: string[];
  parsedRequirements: ParsedRequirements;
  sectionOutputs: Record<string, string>;
  finalResume: string;
  error: string | null;
}

export interface ParsedRequirements {
  requiredSkills: string[];
  preferredSkills: string[];
  requiredExperience: string[];
  roleDescription: string;
  industryContext: string;
}

export interface SidebarItem {
  id: string;
  title: string;
  createdAt: string;
  isGenerated: boolean;
}

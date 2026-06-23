const { runResumePipeline } = require('./electron/dist/llmChain.js');

const masterResume = `
PROFESSIONAL SUMMARY
Full-stack software engineer with 3 years of experience building scalable web applications. Proficient in Java, TypeScript, Python, and React. Strong background in distributed systems, REST APIs, and cloud infrastructure.

TECHNICAL SKILLS
Languages: Java, TypeScript, Python, JavaScript, SQL
Frameworks: Spring Boot, React, Next.js, Express.js
Databases: PostgreSQL, MongoDB, Redis
Cloud & DevOps: AWS (EC2, S3), Docker, Kubernetes, GitHub Actions
Tools: Git, Postman

WORK EXPERIENCE
Software Engineer — TechCorp Pvt. Ltd. (Jan 2022 – Present)
- Designed and built 12 REST APIs using Spring Boot serving 50K+ daily requests
- Migrated legacy Python monolith to Java microservices, reducing latency by 40%
- Built React dashboards for internal analytics teams used by 200+ employees

Junior Developer — StartupXYZ (Jun 2021 – Dec 2021)
- Integrated Stripe payment gateway using Node.js and Express
- Fixed 40+ bugs across a legacy PHP codebase
- Built SEO-optimized landing pages using Next.js

PROJECTS
Inventory Management System (Java, Spring Boot, PostgreSQL)
- Built a full inventory tracking system for local retail stores
- Implemented role-based access control using Spring Security
- Deployed on AWS EC2 using Docker

AI Chatbot (Python, Flask, LangChain)
- Built a RAG-based customer support chatbot using LangChain and OpenAI

Personal Portfolio (React, Next.js, Tailwind CSS)
- Designed and built a responsive portfolio website

EDUCATION
Bachelor of Technology in Computer Science — University of Tech (2017 – 2021)
  CGPA: 3.8/4.0

CERTIFICATIONS
- AWS Certified Developer Associate (2023)
- Oracle Java SE 11 Developer Certified (2022)

LANGUAGES
- English (Fluent)
- Spanish (Intermediate)
- Hindi (Native)
`;

const frontendJob = `
Looking for a passionate Frontend Engineer to join our core product team.
Responsibilities:
- Build highly responsive user interfaces using React and TypeScript.
- Architect frontend applications using Next.js.
- Work closely with designers to implement pixel-perfect UIs.

Requirements:
- 2+ years of experience in frontend development.
- Deep expertise in React, TypeScript, and modern JavaScript (ES6+).
- Experience with state management and frontend routing.
- Knowledge of CSS, Tailwind, or similar styling solutions.
- MUST NOT BE A BACKEND DEV. No Java, Spring Boot, or Python experience needed. We only want pure frontend specialists.
`;

async function runTests() {
  console.log("==========================================");
  console.log("🧪 RUNNING TEST SUITE");
  console.log("==========================================");

  console.log("\n[Test 1] P1: Standard Role Pivot (Backend -> Frontend)");
  console.log("Executing LLM pipeline... (This will take ~30-60s)\n");
  
  const result = await runResumePipeline(masterResume, frontendJob);
  
  if (result.error) {
    console.error("Test Failed with Error:", result.error);
    return;
  }
  
  const out = result.finalResume;
  console.log("=== FINAL PIPELINE OUTPUT ===");
  console.log(out);
  console.log("=============================\n");
  
  // Verification Checks
  console.log("📝 VERIFICATION RESULTS:");
  
  // 1. Explicit Exclusions Check
  const hasSpringBootBullets = out.includes("REST APIs using Spring Boot") || out.includes("Spring Security");
  const hasOracleCert = out.includes("Oracle Java SE 11");
  console.log(`[ ] Backend explicitly excluded (No Spring Boot bullets / Java certs): ${!hasSpringBootBullets && !hasOracleCert ? '✅ PASS' : '❌ FAIL'}`);
  
  // 2. Sacred Numbers Check (40% is from Python bullet which should be excluded)
  const hasMetrics = out.includes("12") && out.includes("50K+") && out.includes("200+");
  console.log(`[ ] Sacred numbers preserved: ${hasMetrics ? '✅ PASS' : '❌ FAIL'}`);
  
  // 3. Not Applicable tag for AI Chatbot and Inventory
  const hasInventoryBullets = out.includes("tracking system for local");
  const hasChatbotBullets = out.includes("RAG-based customer support");
  console.log(`[ ] Irrelevant projects cleanly removed or marked N/A: ${!hasInventoryBullets && !hasChatbotBullets ? '✅ PASS' : '❌ FAIL'}`);
  
  // 4. Bullet character normalization
  const hasDashes = /^-\s/m.test(out);
  const hasStars = /^\*\s/m.test(out);
  const hasBullets = /^•\s/m.test(out);
  console.log(`[ ] Bullet character normalization (only • allowed): ${!hasDashes && !hasStars && hasBullets ? '✅ PASS' : '❌ FAIL'}`);
  
  // 5. Small section guardians (Languages and Certs)
  const hasEnglish = out.includes("English");
  const hasHindi = out.includes("Hindi");
  const hasSpanish = out.includes("Spanish");
  console.log(`[ ] Small sections (Languages) fully preserved: ${hasEnglish && hasHindi && hasSpanish ? '✅ PASS' : '❌ FAIL'}`);
  
  // 6. Job spacing
  const spacingRegex = /\n\nJunior Developer/m;
  console.log(`[ ] Job entries separated by exact blank lines: ${spacingRegex.test(out) ? '✅ PASS' : '❌ FAIL'}`);
  
  console.log("\n==========================================");
}

runTests().catch(console.error);

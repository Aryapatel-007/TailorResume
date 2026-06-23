const masterResume = `PROFESSIONAL SUMMARY
Full-stack software engineer with 3 years of experience.

TECHNICAL SKILLS
Languages: Java, TypeScript`;

const allHeadings = ["PROFESSIONAL SUMMARY", "TECHNICAL SKILLS"];

function extractSectionContent(masterResume, heading, allHeadings) {
  const currentIndex = allHeadings.indexOf(heading);
  if (currentIndex === -1) return '';

  const nextHeading = currentIndex < allHeadings.length - 1 ? allHeadings[currentIndex + 1] : null;

  const escapeRegExp = (string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const startRegex = new RegExp(`^\\s*${escapeRegExp(heading)}\\s*$`, 'im');
  const startMatch = masterResume.match(startRegex);
  if (!startMatch) {
    console.log(`Failed to match start for ${heading}`);
    return '';
  }

  const startIndex = startMatch.index + startMatch[0].length;
  
  if (nextHeading) {
    const endRegex = new RegExp(`^\\s*${escapeRegExp(nextHeading)}\\s*$`, 'im');
    const endMatchMatch = masterResume.substring(startIndex).match(endRegex);
    if (endMatchMatch) {
      return masterResume.substring(startIndex, startIndex + endMatchMatch.index).trim();
    } else {
      console.log(`Failed to match end for ${nextHeading}`);
    }
  }
  
  return masterResume.substring(startIndex).trim();
}

console.log("Section 1:", extractSectionContent(masterResume, "PROFESSIONAL SUMMARY", allHeadings));
console.log("Section 2:", extractSectionContent(masterResume, "TECHNICAL SKILLS", allHeadings));

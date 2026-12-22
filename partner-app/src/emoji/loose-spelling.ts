// Copied from src/lib/search/loose-spelling.ts by npm run sync:emoji. Change it there.
// Spelling-tolerant form: "Kandi Pappu", "kandipapu" and "kamdippappu" all match.
export function looseSpelling(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z]/g, "")
    .replace(/m(?=[^aeioumpby])/g, "n") // anusvara before a consonant sounds like n
    .replace(/(ph|f)/g, "p")
    .replace(/([kgcjtdpbs])h/g, "$1")
    .replace(/ee|ii/g, "i")
    .replace(/oo|uu/g, "u")
    .replace(/w/g, "v")
    .replace(/z/g, "j")
    .replace(/(.)\1+/g, "$1");
}

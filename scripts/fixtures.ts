import { PDFDocument } from "pdf-lib";
import { Document, Packer, Paragraph } from "docx";
import { mkdir, writeFile } from "node:fs/promises";
export const lines = [
  "Fictional Candidate - demonstration only",
  "Role: Software Engineer",
  "Employment: Jan 2022 - Dec 2024",
  "Built React dashboards and JavaScript applications.",
  "Developed Python APIs using PostgreSQL.",
  "Skills: TypeScript, SQL, Docker",
  "Project: Built a RAG chatbot with LLM APIs.",
  "B.Tech Computer Science completed 2021",
];
export async function makePDF(n = 1, blank = false) {
  const pdf = await PDFDocument.create();
  for (let p = 0; p < n; p++) {
    const page = pdf.addPage();
    if (!blank)
      lines.forEach((t, i) =>
        page.drawText(t, { x: 42, y: 750 - 32 * i, size: 14 }),
      );
  }
  return Buffer.from(await pdf.save());
}
export function makeWord() {
  return Packer.toBuffer(
    new Document({
      sections: [{ children: lines.map((t) => new Paragraph(t)) }],
    }),
  );
}
export async function fixtures() {
  await mkdir("artifacts/private", { recursive: true });
  await writeFile("artifacts/private/Fictional.pdf", await makePDF());
  await writeFile("artifacts/private/Fictional.docx", await makeWord());
}

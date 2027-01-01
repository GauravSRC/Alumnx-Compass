import { loadEnvConfig } from "@next/env";
import { mkdir, copyFile, writeFile } from "node:fs/promises";
import { makePDF, makeWord } from "./fixtures";
loadEnvConfig(process.cwd(), process.env.npm_lifecycle_event === "predev");
async function main() {
  await mkdir("public/local", { recursive: true });
  await Promise.all([
    copyFile(
      "node_modules/pdfjs-dist/build/pdf.min.mjs",
      "public/local/pdf.min.mjs",
    ),
    copyFile(
      "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
      "public/local/pdf.worker.min.mjs",
    ),
    copyFile(
      "node_modules/pdfjs-dist/LICENSE",
      "public/local/pdfjs-LICENSE.txt",
    ),
    makePDF().then((data) => writeFile("public/local/fictional.pdf", data)),
    makeWord().then((data) => writeFile("public/local/fictional.docx", data)),
  ]);
}
void main();

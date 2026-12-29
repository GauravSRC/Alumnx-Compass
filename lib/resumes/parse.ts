import { assertOk, Problem } from "../config";
import { hash } from "../kb/sources";
import yauzl from "yauzl";
import mammoth from "mammoth";
export const maxBytes = 5 * 1024 * 1024;
export const types = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
export function checkFile(name: string, mime: string, size: number) {
  const ext = name.split(".").pop()?.toLowerCase();
  assertOk(
    ext === "pdf" || ext === "docx",
    "Convert legacy DOC or other formats to PDF or DOCX first.",
  );
  assertOk(types[ext] === mime, "File type does not match the extension.");
  assertOk(size > 0 && size <= maxBytes, "Choose a nonempty file up to 5 MB.");
  return ext;
}
async function archive(buffer: Buffer) {
  await new Promise<void>((resolve, reject) =>
    yauzl.fromBuffer(
      buffer,
      { lazyEntries: true, validateEntrySizes: true },
      (err, zip) => {
        if (err || !zip) return reject(err);
        let total = 0,
          actual = 0;
        const names = new Set<string>();
        const fail = () => {
          zip.close();
          reject(new Problem("Unsafe, encrypted or oversized Word archive."));
        };
        if (zip.entryCount > 180) return fail();
        zip
          .on("error", fail)
          .on("end", () =>
            names.has("word/document.xml") && names.has("[Content_Types].xml")
              ? resolve()
              : fail(),
          );
        zip.on("entry", (en: yauzl.Entry) => {
          total += en.uncompressedSize;
          if (
            total > 16000000 ||
            en.isEncrypted() ||
            /vba|\.bin$|embeddings|activeX|\.exe$/i.test(en.fileName) ||
            names.has(en.fileName)
          )
            return fail();
          names.add(en.fileName);
          zip.openReadStream(en, (error, stream) => {
            if (error || !stream) return fail();
            let xml = "";
            stream.on("data", (c: Buffer) => {
              actual += c.length;
              if (actual > 16000000) {
                stream.destroy();
                fail();
              } else if (/\.xml$/.test(en.fileName)) xml += c.toString();
            });
            stream
              .on("error", fail)
              .on("end", () =>
                /macroEnabled|<!DOCTYPE|<!ENTITY/i.test(xml)
                  ? fail()
                  : zip.readEntry(),
              );
          });
        });
        zip.readEntry();
      },
    ),
  );
}
export type Part = { label: string; text: string };
export async function parse(
  buffer: Buffer,
  name: string,
  mime: string,
  source = false,
) {
  const ext = checkFile(name, mime, buffer.length),
    digest = hash(buffer);
  const parts: Part[] = [];
  try {
    if (ext === "pdf") {
      assertOk(
        buffer.subarray(0, 5).toString() === "%PDF-" &&
          !/\/(JavaScript|Launch|EmbeddedFile|Encrypt)\b/.test(
            buffer.toString("latin1"),
          ),
        "Use a standard, unlocked PDF.",
      );
      const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const doc = await pdf.getDocument({
        data: new Uint8Array(buffer),
        isEvalSupported: false,
        stopAtErrors: true,
        verbosity: 0,
        maxImageSize: 5000000,
      }).promise;
      try {
        assertOk(
          doc.numPages <= (source ? 100 : 10),
          "PDF exceeds the 10-page resume limit.",
        );
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i),
            lines = new Map<number, { x: number; s: string }[]>();
          const content = await page.getTextContent();
          assertOk(content.items.length < 18000, "Page too complex.");
          for (const item of content.items)
            if ("str" in item) {
              const y = Math.round(item.transform[5] / 2);
              if (!lines.has(y)) lines.set(y, []);
              lines.get(y)?.push({ x: item.transform[4], s: item.str });
            }
          const text = [...lines]
            .sort(([a], [b]) => b - a)
            .map(([, row]) =>
              row
                .sort((a, b) => a.x - b.x)
                .map((v) => v.s)
                .join(" ")
                .trim(),
            )
            .filter(Boolean)
            .join("\n");
          parts.push({ label: "Page " + i, text });
          page.cleanup();
        }
      } finally {
        await doc.destroy();
      }
    } else {
      assertOk(
        buffer.readUInt32LE() === 0x04034b50,
        "Expected a valid DOCX archive.",
      );
      await archive(buffer);
      // Raw-text extraction uses Mammoth's default external-file denial.
      const result = await mammoth.extractRawText({ buffer });
      result.value
        .split(/\n+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .forEach((text, i) =>
          parts.push({ label: "Paragraph " + (i + 1), text }),
        );
    }
    const length = parts.map((p) => p.text).join("\n").length;
    assertOk(
      length >= 45,
      "Too little readable text. Check scan or reading order and export a text-based document.",
    );
    assertOk(
      length <= (source ? 180000 : 30000) && parts.length <= 1200,
      "Extracted document is too long.",
    );
    return {
      digest,
      parser: ext === "pdf" ? "pdfjs-5.4.624" : "mammoth-1.13.1",
      parts,
    };
  } catch (e) {
    if (e instanceof Problem) throw e;
    throw new Problem(
      "Cannot read this document. Export an unlocked PDF or DOCX.",
    );
  }
}

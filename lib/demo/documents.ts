import { assertOk, Problem, id, unsafe } from "../common";
import { extract, type Profile } from "../resumes/profile";
export const maxBytes = 5 * 1024 * 1024;
export const types = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
export function check(file: File) {
  const ext = file.name.split(".").pop()?.toLowerCase();
  assertOk(ext === "pdf" || ext === "docx", "Choose a PDF or DOCX file.");
  assertOk(
    file.size > 0 && file.size <= maxBytes,
    "Choose a nonempty file up to 5 MB.",
  );
  assertOk(
    !file.type ||
      file.type === types[ext] ||
      file.type === "application/octet-stream",
    "The file type and extension disagree.",
  );
  return ext;
}
type Part = { label: string; text: string };
async function pdf(bytes: Uint8Array): Promise<Part[]> {
  const source = new TextDecoder("latin1").decode(bytes);
  assertOk(
    source.startsWith("%PDF-") &&
      source.includes("%%EOF") &&
      !/\/(Encrypt|JavaScript|EmbeddedFile|Launch)\b/i.test(source),
    "Use an unlocked, standard PDF.",
  );
  // Load the matching browser ESM directly. Webpack's dev wrapper breaks PDF.js exports.
  const moduleURL = "/local/pdf.min.mjs";
  const engine: typeof import("pdfjs-dist") = await import(
    /* webpackIgnore: true */ moduleURL
  );
  engine.GlobalWorkerOptions.workerSrc = "/local/pdf.worker.min.mjs";
  const task = engine.getDocument({
    data: bytes,
    isEvalSupported: false,
    verbosity: 0,
    stopAtErrors: true,
    disableFontFace: true,
    useSystemFonts: true,
    maxImageSize: 5000000,
  });
  try {
    const doc = await task.promise;
    assertOk(doc.numPages <= 10, "PDFs can have up to 10 pages.");
    const parts = [];
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
      const page = await doc.getPage(pageNumber);
      const lines = new Map<number, { x: number; s: string }[]>();
      const reader = page.streamTextContent().getReader();
      let count = 0;
      try {
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          for (const item of chunk.value.items) {
            if (!("str" in item)) continue;
            count += item.str.length + 1;
            assertOk(count < 60000, "This page is too complex.");
            const y = Math.round(item.transform[5] / 2);
            if (!lines.has(y)) lines.set(y, []);
            lines.get(y)!.push({ x: item.transform[4], s: item.str });
          }
        }
      } finally {
        await reader.cancel();
        page.cleanup();
      }
      const text = [...lines]
        .sort(([a], [b]) => b - a)
        .map(([, row]) =>
          row
            .sort((a, b) => a.x - b.x)
            .map((t) => t.s)
            .join(" ")
            .trim(),
        )
        .filter(Boolean)
        .join("\n");
      parts.push({ label: "Page " + pageNumber, text });
    }
    return parts;
  } finally {
    await task.destroy();
  }
}

// Inflate in small increments. Enforce the limit on actual output, including ignored parts.
async function word(bytes: Uint8Array): Promise<Part[]> {
  const { Unzip, UnzipInflate } = await import("fflate");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const bad = "Use an unlocked DOCX without macros or embedded objects.";
  assertOk(
    bytes.length > 22 &&
      view.getUint32(0, true) === 0x04034b50 &&
      view.getUint32(bytes.length - 22, true) === 0x06054b50,
    bad,
  );
  const expected = view.getUint16(bytes.length - 12, true);
  assertOk(expected <= 180, "Too many archive entries.");
  let offset = view.getUint32(bytes.length - 6, true);
  const names = new Set<string>();
  let declared = 0;
  const expansionLimit = 16000000;
  const expansionError = "Expanded Word document exceeds 16 MB.";
  for (let i = 0; i < expected; i++) {
    assertOk(
      view.getUint32(offset, true) === 0x02014b50 &&
        !(view.getUint16(offset + 8, true) & 1),
      bad,
    );
    declared += view.getUint32(offset + 24, true);
    assertOk(declared <= expansionLimit, expansionError);
    const length = view.getUint16(offset + 28, true);
    const name = new TextDecoder().decode(
      bytes.subarray(offset + 46, offset + 46 + length),
    );
    assertOk(
      !names.has(name) &&
        !/(?:^\/|\.\.|\\|vba|\.bin$|\.exe$|embeddings|activeX)/i.test(name),
      bad,
    );
    names.add(name);
    offset +=
      46 +
      length +
      view.getUint16(offset + 30, true) +
      view.getUint16(offset + 32, true);
  }
  let expanded = 0;
  const docs = new Map<string, string>();
  const zip = new Unzip((entry) => {
    assertOk(names.delete(entry.name), bad);
    const keep =
      entry.name === "[Content_Types].xml" ||
      entry.name === "word/document.xml";
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let text = "";
    entry.ondata = (err, data, final) => {
      assertOk(expanded <= expansionLimit, expansionError);
      assertOk(!err, bad);
      expanded += data.length;
      assertOk(expanded <= expansionLimit, expansionError);
      if (keep) {
        text += decoder.decode(data, { stream: !final });
        if (final) docs.set(entry.name, text);
      }
    };
    entry.start();
  });
  zip.register(UnzipInflate);
  for (let i = 0; i < bytes.length; i += 4096)
    zip.push(bytes.subarray(i, i + 4096), i + 4096 >= bytes.length);
  const xml = docs.get("word/document.xml"),
    types = docs.get("[Content_Types].xml");
  assertOk(
    !names.size &&
      declared === expanded &&
      xml &&
      types &&
      types.includes("wordprocessingml.document.main+xml") &&
      !/macroenabled|<!DOCTYPE|<!ENTITY|vbaProject/i.test(types + xml),
    bad,
  );
  const document = new DOMParser().parseFromString(xml, "application/xml");
  const ns = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  assertOk(
    !document.querySelector("parsererror") &&
      document.documentElement.namespaceURI === ns,
    bad,
  );
  const paragraphs = document.getElementsByTagNameNS(ns, "p");
  assertOk(paragraphs.length <= 1200, "Too many paragraphs.");
  return [...paragraphs]
    .map((p, i) => ({
      label: "Paragraph " + (i + 1),
      text: [...p.getElementsByTagNameNS(ns, "t")]
        .map((t) => t.textContent)
        .join("")
        .trim(),
    }))
    .filter((p) => p.text);
}
export async function parseLocal(file: File): Promise<Profile> {
  const ext = check(file);
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const parts = await (ext === "pdf" ? pdf(bytes) : word(bytes));
    const text = parts.map((p) => p.text).join("\n");
    assertOk(
      text.trim().length >= 45,
      "Too little readable text. Scanned pages need OCR elsewhere.",
    );
    assertOk(text.length <= 30000, "Extracted text exceeds 30,000 characters.");
    assertOk(
      !unsafe.test(text),
      "This file contains instructions instead of plain resume evidence.",
    );
    const profile = await extract(
      null,
      { digest: id(), parser: ext === "pdf" ? "PDF.js" : "Word XML", parts },
      true,
    );
    // Only evidence needed for review leaves this function.
    return { ...profile, parts: [], original: [] };
  } catch (e) {
    if (e instanceof Problem) throw e;
    throw new Problem(
      "Couldn’t read this file. Export an unlocked PDF or DOCX and try again.",
    );
  }
}

/**
 * A minimal, dependency-free PDF writer for text documents (Phase 01D).
 * A4 pages, the standard Helvetica fonts (no embedding), WinAnsi encoding,
 * word wrapping with real Helvetica widths, page numbers. Content streams are
 * uncompressed so tests can read the text back.
 */

export interface PdfLine {
  text: string;
  size?: number;
  bold?: boolean;
  indent?: number;
  /** Extra space above the line, in points. */
  gap?: number;
  muted?: boolean;
}

const PAGE = { width: 595.28, height: 841.89, margin: 50, footer: 28 };

// Helvetica advance widths (1/1000 em) for ASCII 32–126.
const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500,
  667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500,
  722, 500, 500, 500, 334, 260, 334, 584,
];

// Characters outside ASCII that WinAnsiEncoding can show.
const WIN_ANSI: Record<string, number> = { "€": 0x80, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "·": 0xb7, "×": 0xd7, "é": 0xe9, "è": 0xe8, "á": 0xe1, "ö": 0xf6, "ü": 0xfc, "ä": 0xe4 };
const REPLACE: Record<string, string> = { "→": "->", "≥": ">=", "≤": "<=", " ": " " };

/** Maps text to WinAnsi character codes; anything else loses its accent or becomes "?". */
export function toWinAnsi(text: string): string {
  let out = "";
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code >= 32 && code <= 126) out += char;
    else if (WIN_ANSI[char] !== undefined) out += String.fromCharCode(WIN_ANSI[char]);
    else if (REPLACE[char] !== undefined) out += REPLACE[char];
    else {
      const plain = char.normalize("NFD").replace(/[̀-ͯ]/g, "");
      out += /^[\x20-\x7e]$/.test(plain) ? plain : "?";
    }
  }
  return out;
}

function widthOf(text: string, size: number, bold: boolean): number {
  let units = 0;
  for (const char of text) {
    const code = char.charCodeAt(0);
    units += code >= 32 && code <= 126 ? WIDTHS[code - 32] : 556;
  }
  return (units * size * (bold ? 1.06 : 1)) / 1000;
}

export function wrap(text: string, size: number, bold: boolean, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (widthOf(candidate, size, bold) <= maxWidth || !current) current = candidate;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

const escape = (text: string) => text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

/** Renders lines into a PDF. `footer` is printed on every page next to the page number. */
export function renderPdf(input: PdfLine[], options: { title: string; footer: string }): Uint8Array {
  const usable = PAGE.width - PAGE.margin * 2;
  const pages: string[][] = [[]];
  let y = PAGE.height - PAGE.margin;
  for (const line of input) {
    const size = line.size ?? 10;
    const bold = Boolean(line.bold);
    const indent = line.indent ?? 0;
    const leading = size * 1.35;
    const text = toWinAnsi(line.text);
    const wrapped = wrap(text, size, bold, usable - indent);
    y -= line.gap ?? 0;
    for (const part of wrapped) {
      if (y - leading < PAGE.margin + PAGE.footer) {
        pages.push([]);
        y = PAGE.height - PAGE.margin;
      }
      y -= leading;
      const color = line.muted ? "0.35 0.39 0.45 rg" : "0.06 0.12 0.24 rg";
      pages[pages.length - 1].push(`BT ${color} /${bold ? "F2" : "F1"} ${size} Tf ${(PAGE.margin + indent).toFixed(2)} ${y.toFixed(2)} Td (${escape(part)}) Tj ET`);
    }
  }

  const objects: string[] = [];
  const add = (body: string) => objects.push(body) - 1 + 1; // 1-based object number
  const catalog = add("");
  const pagesObj = add("");
  const regular = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const boldFont = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const info = add(`<< /Title (${escape(toWinAnsi(options.title))}) /Producer (Slavo.io roadmap) >>`);
  const kids: number[] = [];
  pages.forEach((commands, index) => {
    const footer = `BT 0.35 0.39 0.45 rg /F1 8 Tf ${PAGE.margin} ${PAGE.margin - 10} Td (${escape(toWinAnsi(`${options.footer} · Page ${index + 1} of ${pages.length}`))}) Tj ET`;
    const stream = [...commands, footer].join("\n");
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Resources << /Font << /F1 ${regular} 0 R /F2 ${boldFont} 0 R >> >> /Contents ${content} 0 R >>`));
  });
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objects[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((kid) => `${kid} 0 R`).join(" ")}] /Count ${kids.length} >>`;

  let pdf = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let index = 0; index < pdf.length; index += 1) bytes[index] = pdf.charCodeAt(index) & 0xff;
  return bytes;
}

/** Reads the text lines back out of a PDF made by `renderPdf` (for tests and checks). */
export function extractPdfText(bytes: Uint8Array): string[] {
  let raw = "";
  for (const byte of bytes) raw += String.fromCharCode(byte);
  const lines: string[] = [];
  const pattern = /\(((?:\\.|[^\\)])*)\) Tj/g;
  for (let match = pattern.exec(raw); match; match = pattern.exec(raw)) lines.push(match[1].replace(/\\(.)/g, "$1"));
  return lines;
}

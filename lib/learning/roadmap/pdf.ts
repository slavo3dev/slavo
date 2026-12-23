/**
 * A minimal, dependency-free PDF writer for text documents (Phase 01D).
 * A4 pages, the standard Helvetica fonts (no embedding), WinAnsi encoding,
 * word wrapping with real Helvetica widths, page numbers. Content streams are
 * uncompressed so tests can read the text back. The output is a tagged PDF
 * (structure tree, marked content, document language and title), an
 * approximation of PDF/UA basics; fonts aren't embedded and there's no XMP
 * metadata, so it doesn't claim formal PDF/UA conformance.
 */

/** The structural role of a line: a heading level, a paragraph, or a list item (consecutive items form one list). */
export type PdfRole = "h1" | "h2" | "h3" | "h4" | "p" | "li";

export interface PdfLine {
  text: string;
  /** Default "p". */
  role?: PdfRole;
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

/** A PDF text string: a literal for printable ASCII, otherwise UTF-16BE hex with a byte-order mark. */
function textString(text: string): string {
  if (/^[\x20-\x7e]*$/.test(text)) return `(${escape(text)})`;
  let hex = "FEFF";
  for (let index = 0; index < text.length; index += 1) hex += text.charCodeAt(index).toString(16).toUpperCase().padStart(4, "0");
  return `<${hex}>`;
}

const STRUCT_TYPE: Record<PdfRole, string> = { h1: "H1", h2: "H2", h3: "H3", h4: "H4", p: "P", li: "LBody" };

/** A node of the structure tree while the PDF is laid out. */
interface StructNode {
  type: string;
  parent: number; // index into the node list; -1 for the StructTreeRoot
  kids: ({ node: number } | { page: number; mcid: number })[];
}

export interface PdfOptions {
  /** Document title, shown in the viewer's title bar (DisplayDocTitle). */
  title: string;
  /** Printed on every page next to the page number, marked as a pagination artifact. */
  footer: string;
  subject?: string;
  /** BCP 47 language tag of the document. Default "en-GB". */
  lang?: string;
}

/**
 * Renders lines into a tagged PDF: each line is a marked-content sequence
 * owned by a structure element (H1–H4, P, or L > LI > LBody for runs of list
 * items), in the order the lines are given; footers are pagination artifacts.
 * No timestamps, so the same lines always give the same bytes.
 */
export function renderPdf(input: PdfLine[], options: PdfOptions): Uint8Array {
  const usable = PAGE.width - PAGE.margin * 2;
  const pages: string[][] = [[]];
  const mcids: number[][] = [[]]; // per page: the structure node that owns each MCID
  const nodes: StructNode[] = [{ type: "Document", parent: -1, kids: [] }];
  const addNode = (type: string, parent: number) => {
    nodes.push({ type, parent, kids: [] });
    nodes[parent].kids.push({ node: nodes.length - 1 });
    return nodes.length - 1;
  };
  let list = -1; // the open L node, while consecutive list items run
  let y = PAGE.height - PAGE.margin;
  for (const line of input) {
    const role = line.role ?? "p";
    const size = line.size ?? 10;
    const bold = Boolean(line.bold);
    const indent = line.indent ?? 0;
    const leading = size * 1.35;
    const text = toWinAnsi(line.text);
    const wrapped = wrap(text, size, bold, usable - indent);
    let owner: number;
    if (role === "li") {
      if (list < 0) list = addNode("L", 0);
      owner = addNode(STRUCT_TYPE.li, addNode("LI", list));
    } else {
      list = -1;
      owner = addNode(STRUCT_TYPE[role], 0);
    }
    y -= line.gap ?? 0;
    let segment: { page: number; commands: string[] } | null = null;
    const close = () => {
      if (!segment) return;
      const mcid = mcids[segment.page].push(owner) - 1;
      nodes[owner].kids.push({ page: segment.page, mcid });
      pages[segment.page].push(`/${nodes[owner].type} <</MCID ${mcid}>> BDC\n${segment.commands.join("\n")}\nEMC`);
      segment = null;
    };
    for (const part of wrapped) {
      if (y - leading < PAGE.margin + PAGE.footer) {
        close();
        pages.push([]);
        mcids.push([]);
        y = PAGE.height - PAGE.margin;
      }
      y -= leading;
      const color = line.muted ? "0.35 0.39 0.45 rg" : "0.06 0.12 0.24 rg";
      if (!segment) segment = { page: pages.length - 1, commands: [] };
      segment.commands.push(`BT ${color} /${bold ? "F2" : "F1"} ${size} Tf ${(PAGE.margin + indent).toFixed(2)} ${y.toFixed(2)} Td (${escape(part)}) Tj ET`);
    }
    close();
  }

  const objects: string[] = [];
  const add = (body: string) => objects.push(body); // 1-based object number
  const catalog = add("");
  const pagesObj = add("");
  const regular = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const boldFont = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const subject = options.subject ? ` /Subject ${textString(options.subject)}` : "";
  const info = add(`<< /Title ${textString(options.title)}${subject} /Producer (Slavo.io) /Creator (Slavo.io) >>`);
  const structRoot = add("");
  const parentTree = add("");
  const nodeObjects = nodes.map(() => add(""));
  const kids: number[] = [];
  pages.forEach((commands, index) => {
    const footer = `/Artifact <</Type /Pagination /Subtype /Footer>> BDC\nBT 0.35 0.39 0.45 rg /F1 8 Tf ${PAGE.margin} ${PAGE.margin - 10} Td (${escape(toWinAnsi(`${options.footer} · Page ${index + 1} of ${pages.length}`))}) Tj ET\nEMC`;
    const stream = [...commands, footer].join("\n");
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    kids.push(
      add(
        `<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Resources << /Font << /F1 ${regular} 0 R /F2 ${boldFont} 0 R >> >> /Contents ${content} 0 R /StructParents ${index} /Tabs /S >>`,
      ),
    );
  });

  nodes.forEach((node, index) => {
    const parent = node.parent < 0 ? structRoot : nodeObjects[node.parent];
    const firstPage = node.kids.find((kid): kid is { page: number; mcid: number } => "page" in kid)?.page;
    const pg = firstPage === undefined ? "" : ` /Pg ${kids[firstPage]} 0 R`;
    const k = node.kids
      .map((kid) => ("node" in kid ? `${nodeObjects[kid.node]} 0 R` : kid.page === firstPage ? `${kid.mcid}` : `<< /Type /MCR /Pg ${kids[kid.page]} 0 R /MCID ${kid.mcid} >>`))
      .join(" ");
    objects[nodeObjects[index] - 1] = `<< /Type /StructElem /S /${node.type} /P ${parent} 0 R${pg} /K [${k}] >>`;
  });
  objects[structRoot - 1] = `<< /Type /StructTreeRoot /K [${nodeObjects[0]} 0 R] /ParentTree ${parentTree} 0 R /ParentTreeNextKey ${pages.length} >>`;
  objects[parentTree - 1] = `<< /Nums [${mcids.map((owners, page) => `${page} [${owners.map((owner) => `${nodeObjects[owner]} 0 R`).join(" ")}]`).join(" ")}] >>`;
  objects[catalog - 1] =
    `<< /Type /Catalog /Version /1.7 /Pages ${pagesObj} 0 R /Lang ${textString(options.lang ?? "en-GB")} /MarkInfo << /Marked true >> /StructTreeRoot ${structRoot} 0 R /ViewerPreferences << /DisplayDocTitle true >> >>`;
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

/**
 * Reads the text lines back out of a PDF made by `renderPdf` (for tests and
 * checks), in reading order: tagged content first, so a line that crosses a
 * page stays whole, then the pagination artifacts (footers).
 */
export function extractPdfText(bytes: Uint8Array): string[] {
  let raw = "";
  for (const byte of bytes) raw += String.fromCharCode(byte);
  const content: string[] = [];
  const artifacts: string[] = [];
  let inArtifact = false;
  const pattern = /(\/Artifact\b[^\n]*BDC)|(^EMC$)|\(((?:\\.|[^\\)])*)\) Tj/gm;
  for (let match = pattern.exec(raw); match; match = pattern.exec(raw)) {
    if (match[1]) inArtifact = true;
    else if (match[2]) inArtifact = false;
    else (inArtifact ? artifacts : content).push(match[3].replace(/\\(.)/g, "$1"));
  }
  return [...content, ...artifacts];
}

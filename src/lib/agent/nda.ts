import "server-only";
import { PDFDocument, PDFTextField, PDFCheckBox, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { getDocumentProxy } from "unpdf";
import { askJson, MODEL_SMART } from "../groq";
import { SIGNATURE_FONT_TTF_BASE64 } from "./signature-font";

export interface Signer {
  legalName: string;
  title?: string | null;
  company?: string | null;
  address?: string | null;
  email?: string | null;
  phone?: string | null;
}

type Kind = "signature" | "name" | "title" | "company" | "date" | "address" | "email" | "phone";
interface Placement {
  kind: Kind;
  page: number; // 1-based
  x: number;
  y: number;
}

export interface SignResult {
  ok: boolean;
  pdf?: Buffer;
  method: "form" | "layout";
  filled: Kind[];
  reason?: string;
}

const today = () =>
  new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });

function valueFor(kind: Kind, s: Signer): string | null {
  switch (kind) {
    case "name":
      return s.legalName;
    case "title":
      return s.title ?? null;
    case "company":
      return s.company ?? null;
    case "date":
      return today();
    case "address":
      return s.address ?? null;
    case "email":
      return s.email ?? null;
    case "phone":
      return s.phone ?? null;
    default:
      return null;
  }
}

/** Guess what a form field is for from its name. */
function fieldKind(name: string): Kind | null {
  const n = name.toLowerCase();
  if (/sign/.test(n) && !/design/.test(n)) return "signature";
  if (/date|dated/.test(n)) return "date";
  if (/title|position/.test(n)) return "title";
  if (/company|entity|firm|organi[sz]ation|business name/.test(n)) return "company";
  if (/e-?mail/.test(n)) return "email";
  if (/phone|tel|mobile|cell/.test(n)) return "phone";
  if (/address|street|city|zip/.test(n)) return "address";
  if (/name|print/.test(n)) return "name";
  return null;
}

/** Buyer-side form fields only: skip fields that look like the seller/broker side. */
const sellerSide = (name: string) => /seller|broker|owner|disclos|company rep|agent/i.test(name);

function drawSignature(page: PDFPage, font: PDFFont, text: string, x: number, y: number, maxWidth = 200) {
  let size = 22;
  while (size > 10 && font.widthOfTextAtSize(text, size) > maxWidth) size -= 1;
  page.drawText(text, { x, y, size, font, color: rgb(0.05, 0.1, 0.35) });
}

async function fillForm(doc: PDFDocument, sig: PDFFont, helv: PDFFont, s: Signer): Promise<Kind[]> {
  const form = doc.getForm();
  const filled: Kind[] = [];
  for (const f of form.getFields()) {
    const name = f.getName();
    if (sellerSide(name)) continue;
    const kind = fieldKind(name);
    if (!kind) continue;
    if (kind === "signature") {
      for (const w of f.acroField.getWidgets()) {
        const r = w.getRectangle();
        const pageRef = w.P();
        const page = doc.getPages().find((p) => p.ref === pageRef) ?? doc.getPages().at(-1)!;
        drawSignature(page, sig, s.legalName, r.x + 2, r.y + 3, Math.max(80, r.width - 4));
      }
      if (f instanceof PDFTextField) f.setText(""); // signature text fields: we draw the script signature instead
      filled.push("signature");
    } else if (f instanceof PDFTextField) {
      const v = valueFor(kind, s);
      if (v) {
        f.setText(v);
        f.updateAppearances(helv);
        filled.push(kind);
      }
    } else if (f instanceof PDFCheckBox) {
      // leave checkboxes alone
    }
  }
  if (filled.length) form.flatten();
  return filled;
}

/** Text lines with coordinates for the last few pages (what the AI reasons over). */
async function layoutLines(buf: Buffer, pageCount: number) {
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const first = Math.max(1, pageCount - 2);
  const lines: string[] = [];
  const blanks: Blank[] = [];
  const sizes: Record<number, { w: number; h: number }> = {};
  for (let p = first; p <= pageCount; p++) {
    const page = await pdf.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    sizes[p] = { w: vp.width, h: vp.height };
    const tc = await page.getTextContent();
    const rows = new Map<number, { x: number; text: string; end: number }[]>();
    for (const it of tc.items as { str: string; transform: number[]; width: number }[]) {
      if (!it.str?.trim()) continue;
      const y = Math.round(it.transform[5]);
      const key = [...rows.keys()].find((k) => Math.abs(k - y) <= 2) ?? y;
      const arr = rows.get(key) ?? [];
      const x0 = it.transform[4];
      const per = it.str.length ? it.width / it.str.length : 0;
      // Split "Label: ______" into a label segment and a blank segment (widths proportional to characters).
      const m = it.str.match(/_{3,}/);
      if (m && m.index !== undefined) {
        const before = it.str.slice(0, m.index).trimEnd();
        const bx = x0 + per * m.index;
        const bend = bx + per * m[0].length;
        if (before) arr.push({ x: Math.round(x0), text: before, end: Math.round(x0 + per * before.length) });
        arr.push({ x: Math.round(bx), text: "____", end: Math.round(bend) });
        blanks.push({ page: p, y, x: bx, end: bend });
      } else {
        arr.push({ x: Math.round(x0), text: it.str, end: Math.round(x0 + it.width) });
      }
      rows.set(key, arr);
    }
    for (const [y, items] of [...rows.entries()].sort((a, b) => b[0] - a[0])) {
      items.sort((a, b) => a.x - b.x);
      const text = items.map((i) => `${i.text}{x=${i.x}..${i.end}}`).join(" ");
      lines.push(`p${p} y=${y}: ${text}`);
    }
  }
  return { lines: lines.slice(-160), sizes, blanks };
}

interface Blank {
  page: number;
  y: number;
  x: number;
  end: number;
}

/** Snap a value onto the blank on its line (if any) so it never overlaps the label. */
function snap(p: Placement, blanks: Blank[]): Placement {
  const onLine = blanks.filter((b) => b.page === p.page && Math.abs(b.y - p.y) <= 5);
  if (!onLine.length) return p;
  const b = onLine.sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x))[0];
  return { ...p, x: b.x + 4, y: b.y + 2 };
}

async function placeByLayout(buf: Buffer, doc: PDFDocument): Promise<{ placements: Placement[]; reason?: string }> {
  const { lines, sizes, blanks } = await layoutLines(buf, doc.getPageCount());
  if (!lines.length) return { placements: [], reason: "The NDA is a scanned image with no readable text." };
  const res = await askJson<{ placements?: Placement[]; reason?: string }>({
    model: MODEL_SMART,
    maxTokens: 1200,
    effort: "medium",
    system:
      "You place a business BUYER's details onto an NDA PDF. The buyer is the party receiving confidential information " +
      "(called Recipient, Buyer, Prospective Purchaser, Receiving Party, Interested Party, or similar). " +
      "Input: text lines as `pN y=Y: text{x=X1..X2} ...` in PDF points, origin bottom-left. Underscores ____ mark blanks. " +
      "Return JSON {\"placements\":[{\"kind\":\"signature|name|title|company|date|address|email|phone\",\"page\":N,\"x\":X,\"y\":Y}],\"reason\":\"...\"}. " +
      "Rules: only fill the buyer/recipient block, never the seller, broker, company, or disclosing-party block. " +
      "Put each value on the same line as its label. If that line has a blank (____{x=..}), use the blank's x and the line's y; " +
      "otherwise start 6pt right of the label's end (x2+6) at the label's y. Include a signature placement only if a buyer signature spot exists. " +
      "If the document has a single unlabeled signature block meant for the reader, treat it as the buyer's. If unsure, return no placements and explain in reason.",
    user: lines.join("\n"),
  });
  const placements = (res.placements ?? [])
    .filter((p) => {
      const sz = sizes[p.page];
      return sz && p.x >= 0 && p.x < sz.w - 20 && p.y > 10 && p.y < sz.h - 10;
    })
    .map((p) => snap(p, blanks));
  return { placements, reason: res.reason };
}

/** Sign an NDA PDF for the buyer. Never guesses: returns ok=false with a reason when unsure. */
export async function signNda(buf: Buffer, signer: Signer): Promise<SignResult> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  } catch {
    return { ok: false, method: "layout", filled: [], reason: "The PDF couldn't be opened (it may be password-protected)." };
  }
  doc.registerFontkit(fontkit);
  const sig = await doc.embedFont(Buffer.from(SIGNATURE_FONT_TTF_BASE64, "base64"));
  const helv = await doc.embedFont(StandardFonts.Helvetica);

  // 1) Fillable form fields
  const hasFields = doc.getForm().getFields().length > 0;
  if (hasFields) {
    const filled = await fillForm(doc, sig, helv, signer);
    if (filled.includes("signature")) {
      return { ok: true, pdf: Buffer.from(await doc.save()), method: "form", filled };
    }
  }

  // 2) Flat PDF: AI-assisted placement from text layout
  const { placements, reason } = await placeByLayout(buf, doc);
  if (!placements.some((p) => p.kind === "signature")) {
    return { ok: false, method: "layout", filled: [], reason: reason || "Couldn't find a clear place for the buyer's signature." };
  }
  const pages = doc.getPages();
  const filled: Kind[] = [];
  for (const p of placements) {
    const page = pages[p.page - 1];
    if (!page) continue;
    if (p.kind === "signature") {
      drawSignature(page, sig, signer.legalName, p.x, p.y - 2);
      filled.push("signature");
    } else {
      const v = valueFor(p.kind, signer);
      if (!v) continue;
      page.drawText(v, { x: p.x, y: p.y, size: 10, font: helv, color: rgb(0.05, 0.05, 0.05) });
      filled.push(p.kind);
    }
  }
  return { ok: true, pdf: Buffer.from(await doc.save()), method: "layout", filled };
}

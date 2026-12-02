import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { ParsedMessage } from "../gmail";

// Made-up broker emails for the test inbox. Every name, firm and number is fictional.

export type SampleKind = "nda" | "pof" | "cim" | "question" | "alert";

async function textPdf(pages: { title: string; lines: string[] }[]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const pg of pages) {
    const page = doc.addPage([612, 792]);
    page.drawText(pg.title, { x: 72, y: 720, size: 16, font: bold });
    let y = 690;
    for (const line of pg.lines) {
      if (line === "") {
        y -= 10;
        continue;
      }
      const isHead = line.startsWith("## ");
      page.drawText(isHead ? line.slice(3) : line, { x: 72, y, size: isHead ? 12 : 10.5, font: isHead ? bold : font, color: rgb(0.1, 0.1, 0.1) });
      y -= isHead ? 20 : 15;
    }
  }
  return Buffer.from(await doc.save());
}

function ndaPdf() {
  return textPdf([
    {
      title: "CONFIDENTIALITY AND NON-DISCLOSURE AGREEMENT",
      lines: [
        "This Agreement is entered into between Harborline Business Brokers (\"Broker\"), on behalf of the Seller of",
        "\"Project Sunbeam\" (a commercial HVAC services company), and the undersigned prospective buyer (\"Recipient\").",
        "",
        "1. Recipient agrees to keep all information about the Business strictly confidential and to use it only to",
        "   evaluate a possible purchase of the Business.",
        "2. Recipient will not contact the Seller, its employees, customers or vendors without the Broker's consent.",
        "3. Recipient will not disclose that the Business is for sale.",
        "4. This Agreement is governed by the laws of the State of Texas and remains in effect for two (2) years.",
        "",
        "## BROKER",
        "Harborline Business Brokers",
        "By: Alex Rivera, Managing Broker",
        "",
        "## RECIPIENT (PROSPECTIVE BUYER)",
        "Signature: ______________________________",
        "Printed Name: ___________________________",
        "Title: _________________________________",
        "Company: _______________________________",
        "Date: __________________________________",
      ],
    },
  ]);
}

function cimPdf() {
  return textPdf([
    {
      title: "CONFIDENTIAL INFORMATION MEMORANDUM: PROJECT SUNBEAM",
      lines: [
        "Prepared by Harborline Business Brokers. Fictional sample for testing.",
        "",
        "## Business overview",
        "Project Sunbeam is a commercial HVAC installation and service company based in Austin, TX, founded in 2009.",
        "It serves 420 commercial customers under recurring maintenance agreements (62% of revenue).",
        "Team of 24 employees including 3 field supervisors. The owner handles all estimating and key accounts.",
        "",
        "## Financial summary",
        "Revenue: 2023 $5,400,000 | 2024 $5,950,000 | 2025 $6,310,000",
        "Adjusted EBITDA: 2023 $1,020,000 | 2024 $1,140,000 | 2025 $1,190,000",
        "Add-backs in 2025 include $210,000 owner compensation and $95,000 one-time consulting.",
        "Largest customer: a property management group representing 31% of 2025 revenue.",
        "",
        "## Transaction",
        "Asking price: $4,800,000 (business only). Facility is leased through 2028.",
        "Reason for sale: owner retirement. Owner will stay 6 months for transition.",
      ],
    },
  ]);
}

const now = () => new Date().toUTCString();
const base = (id: string, subject: string, text: string, attachments: ParsedMessage["attachments"] = []): ParsedMessage => ({
  id,
  threadId: `test-thread-${id}`,
  from: "Alex Rivera <alex.rivera@harborline-example.com>",
  fromAddress: "alex.rivera@harborline-example.com",
  to: "you@example.com",
  subject,
  date: now(),
  messageIdHeader: `<${id}@test.local>`,
  references: "",
  text,
  links: [],
  attachments,
  labelIds: ["INBOX"],
});

export async function sampleEmail(kind: SampleKind): Promise<{ message: ParsedMessage; files: Record<string, Buffer> }> {
  const id = `test-${kind}-${Date.now()}`;
  switch (kind) {
    case "nda": {
      const pdf = await ndaPdf();
      return {
        message: base(
          id,
          "Project Sunbeam - NDA",
          "Hi,\n\nThanks for your interest in Project Sunbeam, a commercial HVAC company in Austin, TX. Please sign and return the attached NDA and I'll send over the CIM.\n\nBest,\nAlex Rivera\nHarborline Business Brokers",
          [{ filename: "Project Sunbeam NDA.pdf", mimeType: "application/pdf", attachmentId: "att-nda", size: pdf.length }],
        ),
        files: { "att-nda": pdf },
      };
    }
    case "pof":
      return {
        message: base(
          id,
          "Re: Project Sunbeam - next steps",
          "Thanks for the signed NDA. Before we share the CIM, the seller asks that buyers provide proof of funds or a recent bank/financing letter. Could you send that over?\n\nAlex",
        ),
        files: {},
      };
    case "cim": {
      const pdf = await cimPdf();
      return {
        message: base(
          id,
          "Project Sunbeam - CIM attached",
          "Attached is the CIM for Project Sunbeam. Let me know if you'd like to set up a call with the owner.\n\nAlex",
          [{ filename: "Project Sunbeam CIM.pdf", mimeType: "application/pdf", attachmentId: "att-cim", size: pdf.length }],
        ),
        files: { "att-cim": pdf },
      };
    }
    case "question":
      return {
        message: base(
          id,
          "Re: Project Sunbeam",
          "Quick questions before I set up an owner call: how are you planning to finance the purchase, and what's your timeline to close? Also, do you have operating experience in the trades?\n\nThanks,\nAlex",
        ),
        files: {},
      };
    case "alert":
      return {
        message: {
          ...base(
            id,
            "New listings matching your saved search",
            "New businesses for sale this week:\n\n" +
              "1) Commercial Cleaning Company - Charlotte, NC. Asking $2,100,000. Cash flow $610,000. Revenue $3,400,000. https://listings.example.com/l/1001\n" +
              "2) Fire Protection Services - Tampa, FL. Asking $3,600,000. Cash flow $880,000. Revenue $4,900,000. https://listings.example.com/l/1002\n" +
              "3) Liquor Store - Phoenix, AZ. Asking $650,000. Cash flow $140,000. https://listings.example.com/l/1003\n" +
              "4) Precision Machine Shop - Nashville, TN. Asking $5,200,000. Cash flow $1,150,000. Revenue $7,800,000. https://listings.example.com/l/1004",
          ),
          from: "Listing Alerts <alerts@listings-example.com>",
          fromAddress: "alerts@listings-example.com",
          links: [
            "https://listings.example.com/l/1001",
            "https://listings.example.com/l/1002",
            "https://listings.example.com/l/1003",
            "https://listings.example.com/l/1004",
          ],
        },
        files: {},
      };
  }
}

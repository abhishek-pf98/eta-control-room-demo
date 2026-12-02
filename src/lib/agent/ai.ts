import "server-only";
import { askJson, askText, clip, MODEL_FAST, MODEL_SMART } from "../groq";
import type { ParsedMessage } from "../gmail";
import type { RedFlag } from "../models";

export type Category = "nda" | "pof_request" | "cim" | "listing_alert" | "broker_other" | "ignore";

export interface Classification {
  category: Category;
  business_name: string | null;
  broker_name: string | null;
  esign_link: string | null;
  data_room_link: string | null;
  reason: string;
}

export interface BuyerProfile {
  full_name: string | null;
  legal_name: string | null;
  title: string | null;
  company: string | null;
  phone: string | null;
  contact_email: string | null;
  buyer_bio: string | null;
  funding: string | null;
  timeline: string | null;
}

const NO_REPLY = /no-?reply|do-?not-?reply|mailer-daemon|notifications?@|alerts?@/i;

export function isAutomatedSender(addr: string) {
  return NO_REPLY.test(addr);
}

export async function classify(m: ParsedMessage): Promise<Classification> {
  const atts = m.attachments.map((a) => a.filename).join(", ") || "none";
  const linkHosts = [...new Set(m.links.map((l) => l.replace(/^https?:\/\/([^/]+).*/, "$1")))].slice(0, 15).join(", ");
  const r = await askJson<Partial<Classification>>({
    model: MODEL_FAST,
    maxTokens: 400,
    system:
      "You triage email for someone buying a small business. Classify ONE email into exactly one category:\n" +
      "nda = a broker/seller sends a non-disclosure/confidentiality agreement for the buyer to sign (PDF attached or an e-sign link).\n" +
      "pof_request = asks the buyer for proof of funds, bank/financial statement, or evidence of capital/financing.\n" +
      "cim = sends a CIM, offering memorandum, confidential business profile/info packet, or data-room access for a business for sale.\n" +
      "listing_alert = an automated digest/alert listing several businesses for sale (e.g. from a marketplace).\n" +
      "broker_other = any other personal message from a broker/seller/intermediary about a business for sale that expects a reply (questions, buyer questionnaire, call scheduling).\n" +
      "ignore = everything else: newsletters, marketing, receipts, personal mail, automated confirmations like 'your inquiry was sent'.\n" +
      "If one email both asks for proof of funds and attaches an NDA, choose nda. " +
      'Return JSON {"category":"...","business_name":string|null,"broker_name":string|null,"esign_link":string|null,"data_room_link":string|null,"reason":"<10 words"}.',
    user: `From: ${m.from}\nSubject: ${m.subject}\nAttachments: ${atts}\nLink hosts: ${linkHosts || "none"}\n\n${clip(m.text, 900)}`,
  });
  const cats: Category[] = ["nda", "pof_request", "cim", "listing_alert", "broker_other", "ignore"];
  return {
    category: cats.includes(r.category as Category) ? (r.category as Category) : "ignore",
    business_name: r.business_name ?? null,
    broker_name: r.broker_name ?? null,
    esign_link: r.esign_link && m.links.includes(r.esign_link) ? r.esign_link : null,
    data_room_link: r.data_room_link && m.links.includes(r.data_room_link) ? r.data_room_link : null,
    reason: r.reason ?? "",
  };
}

export function signature(p: BuyerProfile): string {
  return [p.full_name || p.legal_name, [p.title, p.company].filter(Boolean).join(", "), p.phone, p.contact_email]
    .filter(Boolean)
    .join("\n");
}

const greeting = (broker: string | null) => `Hi ${broker?.split(/\s+/)[0] || "there"},`;

export function ndaReplyText(p: BuyerProfile, broker: string | null, business: string | null): string {
  return `${greeting(broker)}\n\nThank you for sending this over. Please find the signed NDA attached${business ? ` for ${business}` : ""}. I look forward to reviewing the CIM and any additional information you can share.\n\nBest regards,\n${signature(p)}`;
}

export function pofReplyText(p: BuyerProfile, broker: string | null): string {
  return `${greeting(broker)}\n\nThanks for your note. Please find my proof of funds attached. Happy to answer any other questions.\n\nBest regards,\n${signature(p)}`;
}

/** Reply to any other broker email, staying strictly within the buyer's profile. */
export async function draftReply(m: ParsedMessage, p: BuyerProfile, broker: string | null): Promise<string> {
  const body = await askText({
    model: MODEL_SMART,
    maxTokens: 600,
    system:
      "You ARE the business buyer writing a short, professional email reply to a business broker. Write in the first person (I, my). " +
      "Do not write a greeting line; start directly with the first sentence (the greeting is added for you). " +
      "Use ONLY facts in the buyer profile, stated plainly: never invent or exaggerate (no adjectives like extensive or proven that the profile does not use). Never invent numbers, experience, or funding details. " +
      "Never agree to a price, terms, exclusivity, or any deadline; never share personal financial details beyond the profile; never send money. " +
      "If the broker asks something the profile can't answer, say you'll follow up with those details shortly. " +
      "If they ask to schedule a call, express interest and ask them to propose two or three times. " +
      "Plain text, under 140 words, no subject line, no placeholders like [Name]. End with the signature block given.",
    user:
      `BUYER PROFILE\nName: ${p.full_name || p.legal_name}\nTitle/Company: ${[p.title, p.company].filter(Boolean).join(", ") || "-"}\n` +
      `Bio: ${p.buyer_bio || "-"}\nFunding: ${p.funding || "-"}\nTimeline: ${p.timeline || "-"}\n\n` +
      `SIGNATURE BLOCK\n${signature(p)}\n\nBROKER${broker ? ` (${broker})` : ""} WROTE\nSubject: ${m.subject}\n\n${clip(m.text, 1200)}`,
  });
  // Drop any greeting line the model added anyway (e.g. "Hi Alex," or "Alex,"), then add ours.
  const clean = body.replace(/^\s*(?:(?:hi|hello|dear|hey)\s+)?[\w .'-]{0,40},\s*\n+/i, "").trim();
  return `${greeting(broker)}\n\n${clean}`;
}

export interface CimFacts {
  name: string | null;
  location: string | null;
  industry: string | null;
  asking: number | null;
  revenue: number | null;
  earnings: number | null;
  earnings_type: string | null;
  earnings_year: string | null;
  description: string | null;
  summary: string | null;
  red_flags: RedFlag[];
}

export const INDUSTRIES = [
  "Automotive", "Construction & Trades", "Dental", "Distribution & Wholesale", "Education",
  "Environmental & Industrial Services", "Financial & Insurance", "Food & Beverage", "Healthcare & Medical",
  "Home Services", "IT & Software", "Manufacturing", "Marketing & Agency", "Other", "Professional Services",
  "Real Estate & Hospitality", "Retail & E-commerce", "Transportation & Logistics",
];

/** Pull the key facts, a summary and red flags from CIM text (first ~5K tokens on the free tier). */
export async function extractCim(text: string, hint: string | null): Promise<CimFacts> {
  const r = await askJson<Partial<CimFacts>>({
    model: MODEL_SMART,
    maxTokens: 1500,
    system:
      "You read a CIM (confidential information memorandum) for a small business for sale. Return JSON with: " +
      'name (business or project name), location ("City, ST" if stated), industry (one of: ' + INDUSTRIES.join(", ") + "), " +
      "asking (number, USD, null if not stated), revenue (latest full year, number), earnings (latest full-year SDE or adjusted EBITDA, number), " +
      "earnings_type (\"SDE\" | \"Adj EBITDA\" | \"EBITDA\" | \"Cash Flow\"), earnings_year (e.g. \"2025\" or \"TTM\"), " +
      "description (2 plain sentences), summary (5 short bullet lines starting with '• ': what it does, customers, team, financial trend, reason for sale), " +
      "red_flags (array of {flag, detail, severity: low|medium|high}: customer concentration, owner dependence, aggressive add-backs, declining revenue/earnings, " +
      "key-person or licensing risk, lease/real-estate risk, missing financials). Use null for anything not stated; never guess numbers.",
    user: `${hint ? `Email subject/business: ${hint}\n\n` : ""}${clip(text, 5000)}`,
  });
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  return {
    name: r.name ?? hint,
    location: r.location ?? null,
    industry: r.industry && INDUSTRIES.includes(r.industry) ? r.industry : null,
    asking: num(r.asking),
    revenue: num(r.revenue),
    earnings: num(r.earnings),
    earnings_type: r.earnings_type ?? null,
    earnings_year: r.earnings_year ?? null,
    description: r.description ?? null,
    summary: Array.isArray(r.summary) ? (r.summary as string[]).join("\n") : (r.summary ?? null),
    red_flags: Array.isArray(r.red_flags) ? r.red_flags.slice(0, 8) : [],
  };
}

export interface AlertListing {
  title: string;
  url: string | null;
  location: string | null;
  asking: number | null;
  cash_flow: number | null;
  revenue: number | null;
  description: string | null;
}

/** Turn a marketplace alert email into listings. URLs must come from the email's own links. */
export async function parseAlert(m: ParsedMessage): Promise<AlertListing[]> {
  const r = await askJson<{ listings?: AlertListing[] }>({
    model: MODEL_FAST,
    maxTokens: 3000,
    system:
      "Extract every business-for-sale listing from this alert email. Return JSON {\"listings\":[{title, url, location, asking, cash_flow, revenue, description}]}. " +
      "Numbers in USD (e.g. 1.2M => 1200000), null if absent. url must be copied exactly from the LINKS list (the listing's own page), else null. Max 30.",
    user: `SUBJECT: ${m.subject}\n\nTEXT:\n${clip(m.text, 3500)}\n\nLINKS:\n${m.links.slice(0, 40).join("\n")}`,
  });
  return (r.listings ?? [])
    .filter((l) => l?.title)
    .map((l) => ({ ...l, url: l.url && m.links.includes(l.url) ? l.url : null }))
    .slice(0, 30);
}

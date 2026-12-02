import "server-only";
import { supabaseServer } from "./supabase/server";
import { parseState, DEAL_STATUSES, OUTREACH_STAGES, type Deal, type DealStatus, type Inquiry, type OutreachStage } from "./models";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const num = (v: unknown) => (v == null || v === "" ? null : Number(v));

export function rowToDeal(r: Row): Deal {
  const status = (DEAL_STATUSES as readonly string[]).includes(r.status) ? (r.status as DealStatus) : "New";
  return {
    id: r.id,
    notionUrl: "",
    name: r.name,
    location: r.location,
    state: r.state ?? parseState(r.location),
    region: r.region,
    industry: r.industry,
    status,
    asking: num(r.asking),
    earnings2025: num(r.earnings_2025),
    earnings2024: num(r.earnings_2024),
    ttmEarnings: num(r.ttm_earnings),
    earningsType: r.earnings_type,
    revenue2025: num(r.revenue_2025),
    multiple: (() => {
      const e = num(r.earnings_2025) ?? num(r.ttm_earnings) ?? num(r.earnings_2024);
      const a = num(r.asking);
      return a && e ? a / e : null;
    })(),
    margin: (() => {
      const e = num(r.earnings_2025) ?? num(r.ttm_earnings);
      const rev = num(r.revenue_2025);
      return e && rev ? e / rev : null;
    })(),
    realEstate: r.real_estate,
    dateReceived: r.date_received,
    nextDeadline: r.next_deadline,
    deadlineNote: r.deadline_note,
    notes: r.notes,
    description: r.description,
    driveUrl: null,
    broker: r.broker,
    brokerFirm: r.broker_firm,
    brokerPhone: r.broker_phone,
    brokerEmail: r.broker_email,
    lastEdited: r.updated_at ?? r.created_at,
    cimPath: r.cim_path,
    cimLink: r.cim_link,
    aiSummary: r.ai_summary,
    aiRedFlags: r.ai_red_flags,
    buyBoxScore: r.buy_box_score,
    buyBoxReason: r.buy_box_reason,
  };
}

export function rowToInquiry(r: Row): Inquiry {
  const stage = (OUTREACH_STAGES as readonly string[]).includes(r.stage) ? (r.stage as OutreachStage) : "Inquiry sent";
  return {
    id: r.id,
    notionUrl: "",
    name: r.name,
    location: r.location,
    state: r.state ?? parseState(r.location),
    region: r.region,
    industry: r.industry,
    stage,
    asking: num(r.asking),
    revenue: num(r.revenue),
    sde: num(r.sde),
    ebitda: num(r.ebitda),
    earningsType: r.earnings_type,
    multiple: (() => {
      const e = num(r.sde) ?? num(r.ebitda);
      const a = num(r.asking);
      return a && e ? a / e : null;
    })(),
    dateInquired: r.date_inquired,
    dateNdaSigned: r.date_nda_signed,
    dateCimReceived: r.date_cim_received,
    listingUrl: r.listing_url,
    broker: r.broker,
    brokerFirm: r.broker_firm,
    brokerEmail: r.broker_email,
    brokerPhone: r.broker_phone,
    outreachPath: r.outreach_path,
    reasonForSelling: null,
    franchise: false,
    homeBased: false,
    pipelineDealIds: r.deal_id ? [r.deal_id] : [],
    lastEdited: r.updated_at ?? r.created_at,
  };
}

/** The signed-in user's deals and inquiries (RLS limits rows to their own). */
export async function loadUserSnapshot(): Promise<{ deals: Deal[]; inquiries: Inquiry[] }> {
  const supabase = await supabaseServer();
  const [d, i] = await Promise.all([
    supabase.from("deals").select("*").order("date_received", { ascending: false }),
    supabase.from("inquiries").select("*").order("date_inquired", { ascending: false }),
  ]);
  if (d.error) throw new Error(`deals: ${d.error.message}`);
  if (i.error) throw new Error(`inquiries: ${i.error.message}`);
  return { deals: (d.data ?? []).map(rowToDeal), inquiries: (i.data ?? []).map(rowToInquiry) };
}

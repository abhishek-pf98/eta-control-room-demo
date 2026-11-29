import "server-only";
import { parseState, type Deal, type DealStatus, type Inquiry, type OutreachStage } from "./models";
import { addDays, todayISO } from "./format";

// Synthetic, made-up data for local development before a Notion token exists.
// Distributions loosely mirror the real search; no real deal data lives here.

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CITIES: [string, string, string][] = [
  ["San Diego", "CA", "California"], ["Sacramento", "CA", "California"], ["Fresno", "CA", "California"],
  ["Tampa", "FL", "Florida"], ["Orlando", "FL", "Florida"], ["Naples", "FL", "Florida"],
  ["Austin", "TX", "Texas"], ["Dallas", "TX", "Texas"], ["Houston", "TX", "Texas"],
  ["Charlotte", "NC", "Southeast"], ["Atlanta", "GA", "Southeast"], ["Nashville", "TN", "Southeast"],
  ["Columbus", "OH", "Midwest"], ["Indianapolis", "IN", "Midwest"], ["Milwaukee", "WI", "Midwest"],
  ["Denver", "CO", "Mountain West"], ["Boise", "ID", "Mountain West"], ["Phoenix", "AZ", "Southwest"],
  ["Portland", "OR", "Pacific NW"], ["Seattle", "WA", "Pacific NW"], ["Boston", "MA", "Northeast"],
  ["Hartford", "CT", "Northeast"], ["Baltimore", "MD", "Mid-Atlantic"], ["Richmond", "VA", "Mid-Atlantic"],
  ["Philadelphia", "PA", "Mid-Atlantic"],
];
const BUSINESSES: [string, string][] = [
  ["Commercial HVAC Services", "Home Services"], ["Pool Service & Repair", "Home Services"],
  ["Landscape Maintenance", "Home Services"], ["Pest Control Co.", "Home Services"],
  ["Precision Machining", "Manufacturing"], ["Custom Signage Fabricator", "Manufacturing"],
  ["Industrial Cleaning", "Environmental & Industrial Services"], ["Fire Protection Services", "Construction & Trades"],
  ["Electrical Contractor", "Construction & Trades"], ["Roofing Contractor", "Construction & Trades"],
  ["Managed IT Provider", "IT & Software"], ["Vertical SaaS for Clinics", "IT & Software"],
  ["Dental Lab", "Dental"], ["Home Health Agency", "Healthcare & Medical"], ["Physical Therapy Clinics", "Healthcare & Medical"],
  ["Specialty Food Distributor", "Distribution & Wholesale"], ["Janitorial Supply Distributor", "Distribution & Wholesale"],
  ["Last-Mile Courier", "Transportation & Logistics"], ["Freight Brokerage", "Transportation & Logistics"],
  ["Digital Marketing Agency", "Marketing & Agency"], ["Bookkeeping Firm", "Professional Services"],
  ["Insurance Agency Book", "Financial & Insurance"], ["Tutoring Centers", "Education"], ["Collision Repair", "Automotive"],
  ["Craft Brewery & Taproom", "Food & Beverage"], ["Elevator & Lift Service", "Construction & Trades"],
];
// Fictional brokerages (any resemblance to real firms is accidental).
const FIRMS = ["Harborline Business Brokers", "Northgate Advisors", "Summit Ridge M&A", "Bluewater Business Sales",
  "Cedar & Pine Brokerage", "Keystone Main Street Partners", "Lakeshore Transition Group", "Ironwood Capital Advisors"];
const BROKERS = ["Alex Rivera", "Sam Lindqvist", "Morgan Hale", "Casey Okafor", "Jordan Pike", "Taylor Brandt", "Riley Moss"];
const PATHS = [null, null, null, "A - value pick", "B - $1M+", "C - big ask", "User request", "User request", "Manual"];
const ETYPES = ["SDE", "SDE", "SDE", "Adj EBITDA", "EBITDA", "Cash Flow"];

function pick<T>(r: () => number, arr: T[]): T {
  return arr[Math.floor(r() * arr.length)];
}
const id = (r: () => number) => Array.from({ length: 32 }, () => Math.floor(r() * 16).toString(16)).join("");

export function demoSnapshot(): { deals: Deal[]; inquiries: Inquiry[] } {
  const r = rng(20261128);
  const today = todayISO();
  const deals: Deal[] = [];
  const statusPlan: DealStatus[] = [
    ...Array(6).fill("Reviewing"), ...Array(2).fill("Revisit later"), ...Array(2).fill("New"),
    ...Array(2).fill("IOI/LOI requested"), "IOI submitted", "LOI submitted",
    ...Array(5).fill("Passed after bid"), ...Array(4).fill("Dead"),
  ];
  for (let i = 0; i < 259; i++) {
    const [city, st, region] = pick(r, CITIES);
    const [biz, industry] = pick(r, BUSINESSES);
    const status: DealStatus = statusPlan[i] ?? "Passed";
    const earnings = Math.round((150_000 + r() ** 2 * 2_600_000) / 1000) * 1000;
    const mult = 2 + r() * 3.2;
    const revenue = Math.round(earnings / (0.1 + r() * 0.25) / 1000) * 1000;
    const daysAgo = Math.floor(r() ** 1.6 * 250);
    const hasAsk = r() > 0.28;
    const has25 = r() > 0.12;
    const asking = hasAsk ? Math.round((earnings * mult) / 10_000) * 10_000 : null;
    const e25 = has25 ? earnings : null;
    const ttm = !has25 && r() > 0.3 ? earnings : null;
    const e24 = r() > 0.35 ? Math.round(earnings * (0.8 + r() * 0.35)) : null;
    const headline = e25 ?? ttm ?? e24;
    const location = `${city}, ${st}`;
    const deadlineSoon = (status === "IOI/LOI requested" || status === "Reviewing") && r() > 0.4;
    deals.push({
      id: id(r),
      notionUrl: "",
      name: `${biz} (${city})`,
      location,
      state: parseState(location),
      region,
      industry,
      status,
      asking,
      earnings2025: e25,
      earnings2024: e24,
      ttmEarnings: ttm,
      earningsType: pick(r, ETYPES),
      revenue2025: r() > 0.12 ? revenue : null,
      multiple: asking && headline ? asking / headline : null,
      margin: headline && r() > 0.12 ? headline / revenue : null,
      realEstate: pick(r, ["Leased", "Leased", "Included", "Separate", "Available", "Unknown"]),
      dateReceived: addDays(today, -daysAgo),
      nextDeadline: deadlineSoon ? addDays(today, 2 + Math.floor(r() * 20)) : null,
      deadlineNote: deadlineSoon ? pick(r, ["IOI due", "LOI due", "Mgmt call", "Second-round bids"]) : null,
      notes: r() > 0.6 ? pick(r, ["Top customer is 28% of revenue.", "Owner is the lead estimator.", "Seller wants to stay 12 months.", "Add-backs look aggressive."]) : null,
      description:
        "Demo listing. Established operator with recurring service contracts, a tenured crew, and a well-reviewed local brand. Seller is retiring and open to a transition period.",
      driveUrl: null,
      broker: pick(r, BROKERS),
      brokerFirm: pick(r, FIRMS),
      brokerPhone: "(555) 010-" + String(1000 + Math.floor(r() * 8999)).slice(0, 4),
      brokerEmail: "broker@example.com",
      lastEdited: new Date(Date.now() - Math.floor(r() * 14) * 86_400_000).toISOString(),
    });
  }

  const inquiries: Inquiry[] = [];
  const cimDeals = deals.slice(0, 80);
  for (let i = 0; i < 308; i++) {
    const daysAgo = Math.floor(r() ** 1.3 * 50);
    const dateInquired = addDays(today, -daysAgo);
    let stage: OutreachStage;
    if (daysAgo >= 14) stage = r() < 0.5 ? "No response" : r() < 0.55 ? "CIM received" : r() < 0.7 ? "NDA signed" : "NDA received";
    else stage = r() < 0.55 ? "Inquiry sent" : r() < 0.4 ? "NDA received" : r() < 0.6 ? "NDA signed" : "CIM received";
    const [city, st, region] = pick(r, CITIES);
    const [biz, industry] = pick(r, BUSINESSES);
    const ndaLag = 1 + Math.floor(r() * 5);
    const cimLag = ndaLag + Math.floor(r() * 6);
    const linked = stage === "CIM received" && cimDeals.length ? [cimDeals.pop()!.id] : [];
    const location = `${city}, ${st}`;
    const sde = r() > 0.15 ? Math.round((120_000 + r() ** 2 * 1_800_000) / 1000) * 1000 : null;
    const asking = r() > 0.15 && sde ? Math.round((sde * (2 + r() * 2.5)) / 10_000) * 10_000 : null;
    inquiries.push({
      id: id(r),
      notionUrl: "",
      name: `${biz} — ${city}`,
      location,
      state: parseState(location),
      region,
      industry,
      stage,
      asking,
      revenue: sde ? Math.round(sde / (0.12 + r() * 0.2)) : null,
      sde,
      ebitda: null,
      earningsType: "SDE",
      multiple: asking && sde ? asking / sde : null,
      dateInquired,
      dateNdaSigned: ["NDA signed", "CIM received"].includes(stage) ? addDays(dateInquired, ndaLag) : null,
      dateCimReceived: stage === "CIM received" ? addDays(dateInquired, cimLag) : null,
      listingUrl: null,
      broker: pick(r, BROKERS),
      brokerFirm: pick(r, FIRMS),
      brokerEmail: "broker@example.com",
      brokerPhone: null,
      outreachPath: pick(r, PATHS),
      reasonForSelling: pick(r, ["Retirement", "Health", "Other ventures", null]),
      franchise: r() < 0.08,
      homeBased: r() < 0.1,
      pipelineDealIds: linked,
      lastEdited: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
    });
  }
  return { deals, inquiries };
}

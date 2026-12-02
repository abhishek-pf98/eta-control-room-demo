import { Suspense } from "react";
import type { Metadata } from "next";
import { requireViewer } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { demoSnapshot } from "@/lib/demo";
import { DEMO_BUY_BOX } from "@/lib/demo-profile";
import { scoreListing, type BuyBox } from "@/lib/match";
import { Card, PageHeader, Skeleton } from "@/components/ui";
import { AddListingForm, ListingPicker, type ListingRow } from "./picker";
import { todayISO } from "@/lib/format";

export const metadata: Metadata = { title: "Listings" };

export default function ListingsPage() {
  return (
    <Suspense fallback={<Skeleton rows={1} />}>
      <Listings />
    </Suspense>
  );
}

async function Listings() {
  const viewer = await requireViewer();
  let rows: ListingRow[];

  if (viewer.kind === "demo") {
    const { inquiries } = demoSnapshot();
    rows = inquiries.slice(0, 30).map((i, idx) => {
      const l = { title: i.name, industry: i.industry, state: i.state, asking: i.asking, cash_flow: i.sde, revenue: i.revenue };
      const s = scoreListing(l, DEMO_BUY_BOX);
      return {
        id: i.id,
        title: i.name,
        url: null,
        location: i.location,
        asking: i.asking,
        cash_flow: i.sde,
        score: s.score,
        reason: s.reason,
        status: idx < 18 ? "new" : "reached_out",
        found_on: todayISO(),
      };
    });
  } else {
    const supabase = await supabaseServer();
    const [{ data: listings }, { data: bb }] = await Promise.all([
      supabase.from("listings").select("*").order("found_on", { ascending: false }).limit(300),
      supabase.from("buy_boxes").select("*").single(),
    ]);
    const box = (bb ?? { industries: [], states: [], exclude_keywords: [] }) as BuyBox;
    rows = (listings ?? []).map((l) => {
      const s = l.score != null ? { score: l.score, reason: l.score_reason ?? "" } : scoreListing(l, box);
      return {
        id: l.id,
        title: l.title,
        url: l.url,
        location: l.location,
        asking: l.asking == null ? null : Number(l.asking),
        cash_flow: l.cash_flow == null ? null : Number(l.cash_flow),
        score: s.score,
        reason: s.reason,
        status: l.status,
        status_note: l.status_note,
        found_on: l.found_on,
      };
    });
  }
  rows.sort((a, b) => (a.status === "new" ? 0 : 1) - (b.status === "new" ? 0 : 1) || b.score - a.score);

  return (
    <>
      <PageHeader
        title="Listings"
        subtitle="New businesses for sale, scored against your buy box. Pick the ones worth a conversation."
      />
      <Card className="mb-4" eyebrow="Add a listing" title="Found one yourself?">
        <AddListingForm disabled={viewer.kind === "demo"} />
      </Card>
      <ListingPicker rows={rows} demo={viewer.kind === "demo"} />
    </>
  );
}

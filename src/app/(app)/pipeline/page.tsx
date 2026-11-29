import { Suspense } from "react";
import type { Metadata } from "next";
import { requireSession } from "@/lib/session";
import { getSnapshot } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { activeDeals } from "@/lib/analytics";
import { PageHeader, Skeleton } from "@/components/ui";
import { PipelineBoard } from "@/components/pipeline-board";

export const metadata: Metadata = { title: "Pipeline" };

export default function PipelinePage() {
  return (
    <Suspense fallback={<Skeleton rows={1} />}>
      <Pipeline />
    </Suspense>
  );
}

async function Pipeline() {
  await requireSession();
  const snap = await getSnapshot();
  const active = activeDeals(snap.deals).length;
  return (
    <>
      <PageHeader
        title="Pipeline"
        subtitle={`${snap.deals.length} CIMs received · ${active} active (outreach listings without a CIM aren't here)`}
        snapshot={snap}
      />
      <PipelineBoard deals={snap.deals} today={todayISO()} />
    </>
  );
}

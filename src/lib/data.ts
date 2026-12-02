import "server-only";
import type { Snapshot } from "./models";
import { demoSnapshot } from "./demo";
import { loadUserSnapshot } from "./db";
import type { Viewer } from "./session";

/** Everything the dashboard shows for this viewer. Demo visitors get synthetic data. */
export async function getSnapshot(viewer: Viewer): Promise<Snapshot> {
  if (viewer.kind === "demo") {
    const { deals, inquiries } = demoSnapshot();
    return { deals, inquiries, fetchedAt: new Date().toISOString(), source: "demo" };
  }
  const { deals, inquiries } = await loadUserSnapshot();
  return { deals, inquiries, fetchedAt: new Date().toISOString(), source: "db" };
}

import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Snapshot } from "./models";
import { fetchFromNotion } from "./notion";
import { demoSnapshot } from "./demo";
import { DEMO } from "./mode";

export const DATA_TAG = "notion-snapshot";

/**
 * The whole search in one object, shared by every page. Cached for an hour in
 * the remote (cross-instance) cache; the ↻ button expires the tag.
 * Callers must have passed requireSession() first.
 */
export async function getSnapshot(): Promise<Snapshot> {
  "use cache: remote";
  cacheTag(DATA_TAG);
  cacheLife({ stale: 300, revalidate: 3600, expire: 86_400 });

  const token = DEMO ? undefined : process.env.NOTION_TOKEN;
  if (token) {
    const { deals, inquiries } = await fetchFromNotion(token);
    return { deals, inquiries, fetchedAt: new Date().toISOString(), source: "notion" };
  }
  if (process.env.NODE_ENV === "production" && !DEMO) {
    throw new Error("NOTION_TOKEN is not set");
  }
  const { deals, inquiries } = demoSnapshot();
  return { deals, inquiries, fetchedAt: new Date().toISOString(), source: "demo" };
}

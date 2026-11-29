import { STATUS_GROUP, headlineEarnings, type Deal } from "./models";
import type { UniversePoint } from "@/components/charts/deal-universe";

export function universePoints(deals: Deal[]): { points: UniversePoint[]; missing: number } {
  const points: UniversePoint[] = [];
  let missing = 0;
  for (const d of deals) {
    const e = headlineEarnings(d).value;
    if (d.asking == null || e == null || e <= 0 || d.asking <= 0) {
      missing++;
      continue;
    }
    points.push({
      id: d.id,
      name: d.name,
      earnings: e,
      asking: d.asking,
      group: STATUS_GROUP[d.status],
      status: d.status,
      multiple: d.multiple ?? d.asking / e,
    });
  }
  return { points, missing };
}

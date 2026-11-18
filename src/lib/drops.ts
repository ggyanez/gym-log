import type { EtapaDropSet } from "./types";

// "12×32kg → 10×24kg → 8×16kg" — the full drop-set sequence, for anywhere
// that shows a set's detail line.
export function formatDrops(drops: EtapaDropSet[]): string {
  return drops
    .map((e) => (e.peso == null ? `${e.reps} reps` : `${e.reps}×${e.peso}kg`))
    .join(" → ");
}

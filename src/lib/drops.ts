import type { EtapaDropSet } from "./types";

// True when `drops` is worth showing/treating as a detailed sequence
// instead of the plain reps/peso headline — either multiple stages, or a
// single one carrying a band label instead of a weight number.
export function tieneDetalle(drops: EtapaDropSet[] | null | undefined): drops is EtapaDropSet[] {
  return !!drops && (drops.length > 1 || !!drops[0]?.etiqueta);
}

// "12×32kg → 10×24kg → 8×16kg", or with a band label instead of a number
// ("8 reps · Sin asistencia → 10 reps · Banda 35-85") — the full drop-set
// sequence, for anywhere that shows a set's detail line.
export function formatDrops(drops: EtapaDropSet[]): string {
  return drops
    .map((e) => {
      if (e.etiqueta) return `${e.reps} reps · ${e.etiqueta}`;
      if (e.peso != null) return `${e.reps}×${e.peso}kg`;
      return `${e.reps} reps`;
    })
    .join(" → ");
}

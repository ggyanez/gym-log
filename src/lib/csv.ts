import type { RegistroHistorial } from "./types";

// CSV of every set, one row per set, for spreadsheets. Dates and times are
// in the phone's local time, like the rest of the app. Comma-separated with
// a UTF-8 BOM so Excel and Google Sheets both read accents correctly.

const COLUMNS = [
  "Fecha",
  "Hora",
  "Sesión",
  "Grupo",
  "Ejercicio",
  "Reps",
  "Peso (kg)",
  "Notas",
  "Bajadas",
];

function bajadasTexto(s: RegistroHistorial): string {
  if (!s.drops || s.drops.length < 2) return "";
  return s.drops.map((e) => (e.peso == null ? `${e.reps}` : `${e.reps}×${e.peso}kg`)).join(" → ");
}

function escape(value: string | number): string {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function localTime(d: Date): string {
  return d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function seriesToCsv(series: RegistroHistorial[]): string {
  const lines = series.map((s) => {
    const d = new Date(s.fecha);
    return [
      localDate(d),
      localTime(d),
      s.sessionId,
      s.grupo,
      s.ejercicio,
      s.reps,
      s.peso === "-" ? "" : s.peso,
      s.notas,
      bajadasTexto(s),
    ]
      .map(escape)
      .join(",");
  });
  return "﻿" + [COLUMNS.join(","), ...lines].join("\r\n") + "\r\n";
}

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function todayStamp(): string {
  return localDate(new Date());
}

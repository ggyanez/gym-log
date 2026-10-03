"use client";

import { useEffect, useMemo, useState } from "react";
import { useCatalog } from "@/lib/CatalogContext";
import { useAuth } from "@/lib/AuthContext";
import { call, UnauthorizedError } from "@/lib/api";
import { useScrollRestore } from "@/lib/useScrollRestore";
import { downloadCsv, seriesToCsv, todayStamp } from "@/lib/csv";
import HistorialSesion, { type EdicionSerie } from "@/components/HistorialSesion";
import type { Historial, RegistroHistorial } from "@/lib/types";

function formatFecha(iso: string) {
  return new Date(iso).toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function HistorialPage() {
  const { catalogo } = useCatalog();
  const { logout } = useAuth();

  const [fecha, setFecha] = useState("");
  const [ejercicio, setEjercicio] = useState("");
  const [grupo, setGrupo] = useState("");

  const [series, setSeries] = useState<RegistroHistorial[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useScrollRestore("historial", loadedOnce);

  function load(offset: number, append: boolean) {
    setLoading(true);
    setErrorMsg(null);
    call<Historial>("getHistorial", {
      fecha: fecha || undefined,
      ejercicio: ejercicio || undefined,
      grupo: grupo || undefined,
      offset,
    })
      .then((data) => {
        setSeries((prev) => (append ? [...prev, ...data.series] : data.series));
        setTotal(data.total);
      })
      .catch((err) => {
        if (err instanceof UnauthorizedError) logout();
        else setErrorMsg(err instanceof Error ? err.message : "Error al cargar");
      })
      .finally(() => {
        setLoading(false);
        setLoadedOnce(true);
      });
  }

  useEffect(() => {
    // Fetch-on-filter-change; load() sets loading state synchronously
    // before its internal await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(0, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fecha, ejercicio, grupo]);

  const hayFiltros = !!(fecha || ejercicio || grupo);

  // Consecutive sets of the same session, in display order (newest first).
  const sesiones = useMemo(() => {
    const grupos: { sessionId: number; series: RegistroHistorial[] }[] = [];
    for (const r of series) {
      const last = grupos.at(-1);
      if (last && last.sessionId === r.sessionId) last.series.push(r);
      else grupos.push({ sessionId: r.sessionId, series: [r] });
    }
    return grupos;
  }, [series]);

  function handleError(err: unknown, fallback: string) {
    if (err instanceof UnauthorizedError) logout();
    else setErrorMsg(err instanceof Error ? err.message : fallback);
  }

  async function reordenar(rows: number[]) {
    const previas = series;
    // Optimistic: the moved sets swap their timestamps, so reorder locally
    // the same way the server will.
    const porRow = new Map(series.map((r) => [r.row, r]));
    const fechas = rows.map((row) => porRow.get(row)!.fecha).sort().reverse();
    const reordenadas = rows.map((row, i) => ({ ...porRow.get(row)!, fecha: fechas[i] }));
    const posiciones = series.map((r, i) => (rows.includes(r.row) ? i : -1)).filter((i) => i >= 0);
    const nuevas = [...series];
    posiciones.forEach((pos, i) => (nuevas[pos] = reordenadas[i]));
    setSeries(nuevas);
    try {
      await call("reordenarSesion", { rows });
    } catch (err) {
      setSeries(previas);
      handleError(err, "No se pudo reordenar");
    }
  }

  async function editar(row: number, cambios: EdicionSerie) {
    try {
      await call("editRegistro", { row, ...cambios });
    } catch (err) {
      if (err instanceof UnauthorizedError) logout();
      throw err;
    }
    setSeries((prev) =>
      prev.map((r) =>
        r.row === row ? { ...r, reps: cambios.reps, peso: cambios.peso ?? "-", notas: cambios.notas } : r,
      ),
    );
  }

  async function eliminar(row: number) {
    try {
      await call("deleteRegistro", { row });
    } catch (err) {
      if (err instanceof UnauthorizedError) logout();
      throw err;
    }
    setSeries((prev) => prev.filter((r) => r.row !== row));
    setTotal((t) => t - 1);
  }

  const [exportando, setExportando] = useState(false);
  async function exportar() {
    setExportando(true);
    setErrorMsg(null);
    try {
      const todas = await call<RegistroHistorial[]>("exportarSeries");
      downloadCsv(`gym-log-series-${todayStamp()}.csv`, seriesToCsv(todas));
    } catch (err) {
      handleError(err, "No se pudo exportar");
    } finally {
      setExportando(false);
    }
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-2xl px-4 pb-24 pt-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-slate-100">Historial</h1>
        <button
          onClick={exportar}
          disabled={exportando}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 disabled:opacity-50"
        >
          {exportando ? "Exportando..." : "Exportar CSV"}
        </button>
      </div>

      <div className="mb-4 space-y-2 rounded-xl border border-slate-800 bg-slate-900 p-3">
        <div className="flex gap-2">
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-slate-100"
          />
          {hayFiltros && (
            <button
              onClick={() => {
                setFecha("");
                setEjercicio("");
                setGrupo("");
              }}
              className="shrink-0 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-400"
            >
              Limpiar
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <select
            value={grupo}
            onChange={(e) => {
              setGrupo(e.target.value);
              setEjercicio("");
            }}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-slate-100"
          >
            <option value="">Todos los grupos</option>
            {catalogo.grupos.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select
            value={ejercicio}
            onChange={(e) => setEjercicio(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-slate-100"
          >
            <option value="">Todos los ejercicios</option>
            {catalogo.ejercicios
              .filter((ej) => !grupo || ej.grupo === grupo)
              .map((ej) => (
                <option key={ej.nombre} value={ej.nombre}>
                  {ej.nombre}
                </option>
              ))}
          </select>
        </div>
      </div>

      {errorMsg && (
        <p className="mb-4 rounded-lg bg-red-950 px-3 py-2 text-sm text-red-300">{errorMsg}</p>
      )}

      {!loading && series.length === 0 && !errorMsg && (
        <p className="text-sm text-slate-500">No hay series que coincidan con el filtro.</p>
      )}

      {series.length > 0 && (
        <p className="mb-3 text-xs text-slate-600">
          Tocá una serie para editarla. Mantenela apretada y arrastrala para cambiar el orden.
        </p>
      )}
      <div>
        {sesiones.map((g) => (
          <HistorialSesion
            // Sets whose session was deleted have sessionId 0; key those by their newest set.
            key={g.sessionId || `sin-sesion-${g.series[0].row}`}
            titulo={formatFecha(g.series[0].fecha)}
            series={g.series}
            onReorder={reordenar}
            onEdit={editar}
            onDelete={eliminar}
          />
        ))}
      </div>

      {series.length < total && (
        <button
          onClick={() => load(series.length, true)}
          disabled={loading}
          className="mt-4 w-full rounded-lg border border-slate-800 py-2.5 text-sm text-slate-300 disabled:opacity-50"
        >
          {loading ? "Cargando..." : `Cargar más (${series.length}/${total})`}
        </button>
      )}
    </div>
  );
}

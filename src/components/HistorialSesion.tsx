"use client";

import { useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import NumberStepper from "@/components/NumberStepper";
import { formatDrops } from "@/lib/drops";
import type { RegistroHistorial } from "@/lib/types";

// One session's sets in Historial. Press and hold a set to drag it to a new
// position within the session (a short delay so normal scrolling still
// works); tap it to edit or delete it.

export type EdicionSerie = { reps: number; peso: number | null; notas: string };

type Props = {
  titulo: string;
  series: RegistroHistorial[];
  onReorder: (rowsEnNuevoOrden: number[]) => void;
  onEdit: (row: number, cambios: EdicionSerie) => Promise<void>;
  onDelete: (row: number) => Promise<void>;
};

export default function HistorialSesion({ titulo, series, onReorder, onEdit, onDelete }: Props) {
  const [editando, setEditando] = useState<number | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const ids = series.map((s) => s.row);
    const nuevo = arrayMove(ids, ids.indexOf(Number(active.id)), ids.indexOf(Number(over.id)));
    onReorder(nuevo);
  }

  return (
    <section className="mt-4 first:mt-0">
      <h2 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 capitalize">
        {titulo}
      </h2>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={series.map((s) => s.row)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-1.5">
            {series.map((r) => (
              <SerieItem
                key={r.row}
                serie={r}
                editando={editando === r.row}
                onAbrir={() => setEditando(r.row)}
                onCerrar={() => setEditando(null)}
                onEdit={(cambios) => onEdit(r.row, cambios)}
                onDelete={() => onDelete(r.row)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </section>
  );
}

function SerieItem({
  serie,
  editando,
  onAbrir,
  onCerrar,
  onEdit,
  onDelete,
}: {
  serie: RegistroHistorial;
  editando: boolean;
  onAbrir: () => void;
  onCerrar: () => void;
  onEdit: (cambios: EdicionSerie) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: serie.row,
    disabled: editando,
  });
  // Vertical only: the list never scrolls sideways.
  const style = {
    transform: CSS.Translate.toString(transform ? { ...transform, x: 0 } : null),
    transition,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`touch-manipulation rounded-lg bg-slate-900 text-sm ${
        isDragging ? "relative z-10 shadow-xl ring-1 ring-emerald-500" : ""
      }`}
    >
      {editando ? (
        <EditorSerie serie={serie} onCerrar={onCerrar} onEdit={onEdit} onDelete={onDelete} />
      ) : (
        <button
          type="button"
          {...attributes}
          {...listeners}
          onClick={onAbrir}
          aria-label={`${serie.ejercicio}: editar, o mantener apretado para mover`}
          className="block w-full select-none px-3 py-2 text-left [-webkit-touch-callout:none]"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="font-medium text-slate-200">{serie.ejercicio}</p>
            <span className="shrink-0 text-xs text-slate-500">{serie.grupo}</span>
          </div>
          <p className="text-xs text-slate-500">
            {serie.drops && serie.drops.length > 1
              ? formatDrops(serie.drops)
              : `${serie.reps} reps${serie.peso !== "-" ? ` · ${serie.peso}kg` : ""}`}
            {serie.notas ? ` · ${serie.notas}` : ""}
          </p>
        </button>
      )}
    </li>
  );
}

function EditorSerie({
  serie,
  onCerrar,
  onEdit,
  onDelete,
}: {
  serie: RegistroHistorial;
  onCerrar: () => void;
  onEdit: (cambios: EdicionSerie) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const conPeso = serie.peso !== "-";
  // A drop set's reps/peso columns are only its first stage — editing them
  // here would desync the headline from the stage list in `drops`, which
  // this editor can't also update. So a drop set only gets notes + delete;
  // to change the actual drops, delete it and log it again.
  const esDropSet = !!serie.drops && serie.drops.length > 1;
  const [reps, setReps] = useState(String(serie.reps));
  const [peso, setPeso] = useState(conPeso ? String(serie.peso) : "");
  const [notas, setNotas] = useState(serie.notas);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    if (!esDropSet) {
      if (!reps) return setError("Ingresá las repeticiones");
      if (conPeso && !peso) return setError("Ingresá el peso");
    }
    setGuardando(true);
    setError(null);
    try {
      await onEdit({
        reps: esDropSet ? Number(serie.reps) : Number(reps),
        peso: esDropSet ? (conPeso ? Number(serie.peso) : null) : conPeso ? Number(peso) : null,
        notas: notas.trim(),
      });
      onCerrar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar");
      setGuardando(false);
    }
  }

  async function eliminar() {
    if (!confirm(`¿Eliminar esta serie de ${serie.ejercicio}?`)) return;
    setGuardando(true);
    try {
      await onDelete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al eliminar");
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-3 px-3 py-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium text-slate-200">{serie.ejercicio}</p>
        <button onClick={onCerrar} aria-label="Cancelar" className="px-1 text-lg text-slate-500">
          ✕
        </button>
      </div>
      {esDropSet ? (
        <p className="rounded-lg bg-slate-800 px-3 py-2 text-sm text-slate-300">
          {formatDrops(serie.drops!)}
          <span className="mt-1 block text-xs text-slate-500">
            Para cambiar las bajadas, eliminá esta serie y volvé a cargarla.
          </span>
        </p>
      ) : (
        <div className={`grid gap-3 ${conPeso ? "grid-cols-2" : "grid-cols-1"}`}>
          <NumberStepper label="Reps" value={reps} onChange={setReps} step={1} />
          {conPeso && (
            <NumberStepper label="Peso (kg)" value={peso} onChange={setPeso} step={1} decimal />
          )}
        </div>
      )}
      <textarea
        value={notas}
        onChange={(e) => setNotas(e.target.value)}
        placeholder="Nota (opcional)"
        rows={2}
        className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500"
      />
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={eliminar}
          disabled={guardando}
          className="rounded-xl border border-red-900 px-4 py-2.5 text-sm text-red-400 disabled:opacity-50"
        >
          Eliminar
        </button>
        <button
          onClick={guardar}
          disabled={guardando}
          className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {guardando ? "Guardando..." : "Guardar"}
        </button>
      </div>
    </div>
  );
}

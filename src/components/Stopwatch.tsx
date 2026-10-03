"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

// A plain stopwatch for the Registrar header (start / pause / reset). Its
// state lives in localStorage as "running since" + accumulated time, not as
// a ticking counter, so it keeps counting across tab switches, navigation
// and the PWA being closed — and survives the phone sleeping between sets.

type State = { runningSince: number | null; elapsedMs: number };

const KEY = "gymlog_stopwatch";
const STOPPED: State = { runningSince: null, elapsedMs: 0 };

let cachedRaw: string | null = null;
let cachedState: State = STOPPED;
const listeners = new Set<() => void>();

function read(): State {
  const raw = window.localStorage.getItem(KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedState = raw ? (JSON.parse(raw) as State) : STOPPED;
    } catch {
      cachedState = STOPPED;
    }
  }
  return cachedState;
}

function write(state: State) {
  window.localStorage.setItem(KEY, JSON.stringify(state));
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function format(ms: number) {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export default function Stopwatch() {
  const state = useSyncExternalStore(subscribe, read, () => STOPPED);
  const running = state.runningSince !== null;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [running]);

  const elapsed = state.elapsedMs + (running ? Math.max(0, now - state.runningSince!) : 0);

  function toggle() {
    const t = Date.now();
    setNow(t);
    write(
      running
        ? { runningSince: null, elapsedMs: state.elapsedMs + (t - state.runningSince!) }
        : { runningSince: t, elapsedMs: state.elapsedMs },
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <span
        className={`min-w-[4.5rem] text-right font-mono text-xl font-semibold tabular-nums ${
          running ? "text-emerald-400" : "text-slate-300"
        }`}
        aria-label="Cronómetro"
      >
        {format(elapsed)}
      </span>
      <button
        onClick={toggle}
        aria-label={running ? "Pausar cronómetro" : "Iniciar cronómetro"}
        className={`h-10 w-10 rounded-full text-base active:scale-95 ${
          running ? "bg-slate-800 text-slate-200" : "bg-emerald-600 text-white"
        }`}
      >
        {running ? "❚❚" : "▶"}
      </button>
      <button
        onClick={() => write(STOPPED)}
        disabled={elapsed === 0}
        aria-label="Reiniciar cronómetro"
        className="h-10 w-10 rounded-full bg-slate-800 text-lg text-slate-300 active:scale-95 disabled:opacity-30"
      >
        ↺
      </button>
    </div>
  );
}

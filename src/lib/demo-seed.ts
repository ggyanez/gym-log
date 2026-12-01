import type { InStatement } from "@libsql/client";

// Sample data for the demo deployment: the exercise catalog, a two-day
// upper-body routine and eight weeks of sessions with gradual progression.
// Dates are relative to the moment of the reset, so the history always
// reaches up to this week, and a fixed PRNG seed keeps every reset identical.

const GROUPS = ["Espalda", "Pecho", "Hombros", "Biceps", "Triceps", "Antebrazos", "Abdominales", "Piernas", "Glúteos"];

/** [name, group, bodyweight] */
const EXERCISES: [string, string, boolean][] = [
  ["Dominadas asistidas", "Espalda", true],
  ["Remo inclinado", "Espalda", false],
  ["Press banco inclinado", "Pecho", false],
  ["Press banco plano", "Pecho", false],
  ["Vuelos Laterales", "Hombros", false],
  ["Pájaros", "Hombros", false],
  ["Curl Supinado", "Biceps", false],
  ["Extensión trasnuca a 1 mancuerna", "Triceps", false],
  ["Curl Inverso", "Antebrazos", false],
  ["Crunches (C-Shape)", "Abdominales", true],
  ["Sentadilla goblet", "Piernas", false],
  ["Hip thrust", "Glúteos", false],
];

const ROUTINE = [
  {
    sesion: "💪 Día A · Espalda + Pecho",
    ejercicios:
      "**Superserie 1**\nDominadas asistidas 3 series\nPress banco inclinado 3 series\n\n**Superserie 2**\nRemo inclinado 3 series\nPress banco plano 3 series",
    descansos: "90 seg entre superseries",
    notas: "Subir de peso cuando las 3 series pasen de 12 reps.",
  },
  {
    sesion: "🦾 Día B · Brazos + Hombros + Abs",
    ejercicios:
      "**Superserie 1**\nCurl Supinado 3 series\nExtensión trasnuca a 1 mancuerna 3 series\n\n**Superserie 2**\nVuelos Laterales 3 series\nPájaros 3 series\n\n**Final**\nCurl Inverso 2 series\nCrunches (C-Shape) 2 series",
    descansos: "60 seg entre superseries",
    notas: "",
  },
];

type Plan = { name: string; startKg: number | null; stepKg: number; reps: [number, number] };

const DAY_A: Plan[][] = [
  [
    { name: "Dominadas asistidas", startKg: null, stepKg: 0, reps: [4, 8] },
    { name: "Press banco inclinado", startKg: 20, stepKg: 2, reps: [8, 13] },
  ],
  [
    { name: "Remo inclinado", startKg: 28, stepKg: 2, reps: [9, 13] },
    { name: "Press banco plano", startKg: 28, stepKg: 2, reps: [6, 11] },
  ],
];
const DAY_B: Plan[][] = [
  [
    { name: "Curl Supinado", startKg: 10, stepKg: 1, reps: [9, 15] },
    { name: "Extensión trasnuca a 1 mancuerna", startKg: 10, stepKg: 1, reps: [8, 12] },
  ],
  [
    { name: "Vuelos Laterales", startKg: 4, stepKg: 0.5, reps: [10, 14] },
    { name: "Pájaros", startKg: 4, stepKg: 0.5, reps: [8, 12] },
  ],
  [
    { name: "Curl Inverso", startKg: 6, stepKg: 1, reps: [12, 18] },
    { name: "Crunches (C-Shape)", startKg: null, stepKg: 0, reps: [12, 20] },
  ],
];
const BANDS = ["Banda 55-125 lbs", "Banda 35-85 lbs", "Banda 25-65 lbs"];
const NOTES: Record<string, string> = {
  "Press banco inclinado": "Subir peso la próxima",
  "Press banco plano": "Fallo muscular",
  "Curl Supinado": "Fallo por aire",
  "Vuelos Laterales": "Buen control, bajar más lento",
};
const WEEKS = 8;

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Buenos Aires calendar day of a moment (Argentina has no DST: UTC-3).
function localDayKey(date: Date): string {
  return new Date(date.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
}
function addDays(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Statements that wipe the database and load the sample data. Run as one write batch. */
export function demoResetStatements(now = new Date()): InStatement[] {
  const random = mulberry32(20260901);
  const between = ([min, max]: [number, number]) => min + Math.floor(random() * (max - min + 1));
  const exerciseId = new Map(EXERCISES.map(([name], i) => [name, i + 1]));
  const groupOf = new Map(EXERCISES.map(([name, group]) => [name, group]));

  const statements: InStatement[] = [
    "DELETE FROM sets",
    "DELETE FROM sessions",
    "DELETE FROM exercises",
    "DELETE FROM muscle_groups",
    "DELETE FROM routine",
    ...GROUPS.map((name, i) => ({
      sql: "INSERT INTO muscle_groups (id, name) VALUES (?, ?)",
      args: [i + 1, name],
    })),
    ...EXERCISES.map(([name, group, bodyweight], i) => ({
      sql: "INSERT INTO exercises (id, name, muscle_group_id, bodyweight) VALUES (?, ?, ?, ?)",
      args: [i + 1, name, GROUPS.indexOf(group) + 1, bodyweight ? 1 : 0],
    })),
    ...ROUTINE.map((r, i) => ({
      sql: "INSERT INTO routine (orden, sesion, ejercicios, descansos, notas) VALUES (?, ?, ?, ?, ?)",
      args: [i + 1, r.sesion, r.ejercicios, r.descansos, r.notas],
    })),
  ];

  // Monday, Wednesday and Friday, alternating A/B, for the last WEEKS weeks.
  const today = localDayKey(now);
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = Monday
  const firstMonday = addDays(today, -weekday - (WEEKS - 1) * 7);
  let sessionId = 0;

  for (let week = 0; week < WEEKS; week++) {
    for (const [slot, offset] of [0, 2, 4].entries()) {
      // One skipped session, so the frequency isn't perfectly regular.
      if (week === 3 && slot === 2) continue;
      const key = addDays(firstMonday, week * 7 + offset);
      const start = new Date(`${key}T19:${String(Math.floor(random() * 4) * 10).padStart(2, "0")}:00-03:00`);
      if (start > now) continue;

      const blocks = (week * 3 + slot) % 2 === 0 ? DAY_A : DAY_B;
      const sets: InStatement[] = [];
      let t = start.getTime();

      for (const block of blocks) {
        for (let round = 0; round < (block[0].name === "Curl Inverso" ? 2 : 3); round++) {
          for (const plan of block) {
            t += (2 + random() * 2) * 60_000;
            const at = new Date(t).toISOString();
            const reps = Math.max(between(plan.reps) - round, 3);
            let weight: number | null = null;
            let drops: string | null = null;
            let notes = "";

            if (plan.name === "Dominadas asistidas") {
              // Less band assistance as the weeks go by.
              const band = BANDS[Math.min(BANDS.length - 1, Math.floor(week / 3))];
              drops = JSON.stringify([{ reps, peso: null, etiqueta: band }]);
            } else if (plan.startKg !== null) {
              // Progression: one step up every two weeks.
              weight = plan.startKg + plan.stepKg * Math.floor(week / 2);
              if (plan.name === "Curl Supinado" && round === 2 && week >= 4) {
                const stages = [
                  { reps, peso: weight },
                  { reps: reps - 2, peso: weight - 2 * plan.stepKg },
                ];
                drops = JSON.stringify(stages);
              }
            }
            if (round === 2 && NOTES[plan.name] && random() < 0.3) notes = NOTES[plan.name];

            sets.push({
              sql: `INSERT INTO sets (session_id, exercise_id, exercise_name, muscle_group_name,
                                      reps, weight, notes, logged_at, drops)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              args: [sessionId + 1, exerciseId.get(plan.name)!, plan.name, groupOf.get(plan.name)!,
                reps, weight, notes, at, drops],
            });
          }
        }
      }

      if (new Date(t) > now) continue;
      sessionId++;
      statements.push(
        {
          sql: "INSERT INTO sessions (id, started_at, ended_at) VALUES (?, ?, ?)",
          args: [sessionId, start.toISOString(), new Date(t).toISOString()],
        },
        ...sets,
      );
    }
  }

  return statements;
}

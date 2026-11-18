export type Ejercicio = {
  nombre: string;
  grupo: string;
  sinPeso: boolean;
};

export type Catalogo = {
  grupos: string[];
  ejercicios: Ejercicio[];
};

export type Ultimo = {
  reps: number | null;
  peso: number | null;
  notas: string;
  fecha: string;
} | null;

export type EtapaDropSet = { reps: number; peso: number | null };

export type RegistroHoy = {
  row: number;
  grupo: string;
  ejercicio: string;
  reps: number | string;
  peso: number | string;
  notas: string;
  drops: EtapaDropSet[] | null;
};

export type RegistroHistorial = RegistroHoy & {
  sessionId: number;
  fecha: string;
};

export type Historial = {
  total: number;
  series: RegistroHistorial[];
};

export type Periodo = "semana" | "mes" | "anio" | "todo";

export type Estadisticas = {
  porGrupo: { grupo: string; cantidad: number }[];
  totales: { series: number; sesiones: number };
  records: { ejercicio: string; pesoMax: number; reps: number; fecha: string }[];
};

export type ProgresionPunto = { fecha: string; pesoMax: number };

export type RutinaSesion = {
  id: number;
  sesion: string;
  ejercicios: string;
  descansos: string;
  notas: string;
};

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

// Cálculos de progreso del gimnasio
import { list, get } from '../store.js';

export const exercises = () => list('exercise').sort((a, b) => a.name.localeCompare(b.name, 'es'));
export const exerciseName = (id) => get(id)?.name || 'Ejercicio borrado';

/** Entrenos terminados, del más reciente al más antiguo */
export const finishedWorkouts = () => list('workout').filter((w) => w.endedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
export const activeWorkout = () => list('workout').find((w) => !w.endedAt) || null;

/** 1RM estimado (fórmula de Epley) */
export function e1rm(weight, reps) {
  if (!weight || !reps) return 0;
  if (reps === 1) return weight;
  return weight * (1 + Math.min(reps, 15) / 30);
}

export const doneSets = (entry) => (entry.sets || []).filter((s) => s.done && (s.reps > 0 || s.secs > 0));

/** Historial de un ejercicio, del más antiguo al más reciente */
export function exerciseHistory(exId, excludeWorkoutId) {
  const out = [];
  for (const w of finishedWorkouts()) {
    if (w.id === excludeWorkoutId) continue;
    for (const entry of w.entries || []) {
      if (entry.exerciseId !== exId) continue;
      const sets = doneSets(entry);
      if (!sets.length) continue;
      const topWeight = Math.max(...sets.map((s) => s.weight || 0));
      const bestE1rm = Math.max(...sets.map((s) => e1rm(s.weight || 0, s.reps || 0)));
      const volume = sets.reduce((a, s) => a + (s.weight || 0) * (s.reps || 0), 0);
      const maxReps = Math.max(...sets.map((s) => s.reps || 0));
      const maxSecs = Math.max(...sets.map((s) => s.secs || 0));
      out.push({ date: w.startedAt, workoutId: w.id, sets, topWeight, bestE1rm, volume, maxReps, maxSecs, target: entry.targetReps });
    }
  }
  return out.reverse();
}

export function records(exId) {
  const h = exerciseHistory(exId);
  if (!h.length) return null;
  const best = (key) => h.reduce((a, b) => (b[key] > a[key] ? b : a));
  return {
    sessions: h.length,
    topWeight: best('topWeight'),
    bestE1rm: best('bestE1rm'),
    volume: best('volume'),
    maxReps: best('maxReps'),
    maxSecs: best('maxSecs')
  };
}

export const lastPerformance = (exId, excludeWorkoutId) => exerciseHistory(exId, excludeWorkoutId).at(-1) || null;

export function setsSummary(sets, type = 'reps') {
  if (type === 'time') return sets.map((s) => `${s.secs || 0}s`).join(' · ');
  return sets.map((s) => (s.weight ? `${fmt(s.weight)}×${s.reps}` : `${s.reps} reps`)).join(' · ');
}
const fmt = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 2 });

/** Incremento de peso razonable según el ejercicio */
function increment(exId) {
  const ex = get(exId);
  if (!ex) return 2.5;
  if (['Pierna', 'Glúteo'].includes(ex.group) || /peso muerto|sentadilla|prensa/i.test(ex.name)) return 5;
  if (/mancuerna|lateral|curl|francés|polea|face/i.test(ex.name)) return 1;
  return 2.5;
}

/**
 * Sugerencia para hoy (progresión doble):
 * si completaste todas las series con las reps objetivo → sube peso;
 * si no → repite el peso e intenta sumar repeticiones.
 */
export function suggestion(exId, targetReps, excludeWorkoutId) {
  const ex = get(exId);
  const h = exerciseHistory(exId, excludeWorkoutId);
  const last = h.at(-1);
  if (!last) return null;
  if (ex?.type === 'time') return { text: `Última vez: ${last.maxSecs}s. Intenta ${last.maxSecs + 5}s.`, weight: null };
  const target = targetReps || last.target;
  const top = last.topWeight;
  const topSets = last.sets.filter((s) => (s.weight || 0) === top);
  const allHit = target ? topSets.every((s) => s.reps >= target) : false;

  // Estancamiento: mismas cargas en las últimas 4 sesiones sin mejorar el 1RM estimado
  const recent = h.slice(-4);
  const stalled = recent.length === 4 && recent.every((r) => r.topWeight === top) && recent.at(-1).bestE1rm <= recent[0].bestE1rm;

  if (!top) {
    return { text: `Última vez: ${last.maxReps} reps. Intenta ${last.maxReps + 1}.`, weight: null };
  }
  if (allHit) {
    const nw = top + increment(exId);
    return { text: `Completaste ${target} reps en todas las series: sube a ${fmt(nw)} kg`, weight: nw, up: true };
  }
  if (stalled) {
    return { text: `Estancado en ${fmt(top)} kg: prueba a bajar un 10% (${fmt(Math.round(top * 0.9 / 2.5) * 2.5)} kg) y volver a subir`, weight: top, stalled: true };
  }
  return { text: `Repite ${fmt(top)} kg e intenta sumar repeticiones`, weight: top };
}

/** Lunes de la semana de una fecha */
export function weekStart(d) {
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day);
  return x;
}

export function weeklySummary(weeks = 12) {
  const now = weekStart(new Date());
  const buckets = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i * 7);
    buckets.push({ start: d, sessions: 0, volume: 0, sets: 0 });
  }
  for (const w of finishedWorkouts()) {
    const ws = weekStart(w.startedAt).getTime();
    const b = buckets.find((x) => x.start.getTime() === ws);
    if (!b) continue;
    b.sessions++;
    for (const e of w.entries || []) for (const s of doneSets(e)) { b.sets++; b.volume += (s.weight || 0) * (s.reps || 0); }
  }
  return buckets;
}

export function workoutVolume(w) {
  let v = 0, sets = 0;
  for (const e of w.entries || []) for (const s of doneSets(e)) { sets++; v += (s.weight || 0) * (s.reps || 0); }
  return { volume: v, sets };
}

/** Series por grupo muscular en los últimos N días */
export function setsByGroup(days = 14) {
  const since = Date.now() - days * 86400000;
  const res = {};
  for (const w of finishedWorkouts()) {
    if (new Date(w.startedAt).getTime() < since) break;
    for (const e of w.entries || []) {
      const g = get(e.exerciseId)?.group || 'Otro';
      res[g] = (res[g] || 0) + doneSets(e).length;
    }
  }
  return res;
}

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
export function increment(exId) {
  const ex = get(exId);
  if (!ex) return 2.5;
  if (['Pierna', 'Glúteo'].includes(ex.group) || /peso muerto|sentadilla|prensa/i.test(ex.name)) return 5;
  if (/mancuerna/i.test(ex.name)) return 2;
  if (/lateral|curl|francés|polea|face/i.test(ex.name)) return 1;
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

/**
 * Recomendación completa para un ejercicio:
 * kind: 'new' | 'up' | 'keep' | 'stalled' | 'down'
 */
export function recommend(exId, targetReps, excludeWorkoutId) {
  const ex = get(exId);
  const h = exerciseHistory(exId, excludeWorkoutId);
  const last = h.at(-1);
  if (!last) {
    if (ex?.currentWeight) return { kind: 'new', icon: '🆕', title: `Empieza con ${Number(ex.currentWeight).toLocaleString('es-ES')} kg`, detail: 'Es tu peso actual. A partir de este entreno te iré guiando con tus datos.', weight: ex.currentWeight, reps: targetReps || null };
    return { kind: 'new', icon: '🆕', title: 'Primera vez', detail: 'Empieza con un peso cómodo y apunta bien: a partir de aquí te iré guiando.', weight: null, reps: targetReps || null };
  }
  if (ex?.type === 'time') {
    const best = Math.max(...h.map((x) => x.maxSecs));
    return { kind: 'up', icon: '⬆️', title: `Intenta ${last.maxSecs + 5} s`, detail: `Última vez ${last.maxSecs} s · récord ${best} s`, weight: null, reps: last.maxSecs + 5 };
  }
  const target = targetReps || last.target || null;
  const top = last.topWeight;
  const topSets = last.sets.filter((s) => (s.weight || 0) === top);
  const allHit = target ? topSets.every((s) => s.reps >= target) : false;
  const recent = h.slice(-4);
  const stalled = recent.length === 4 && recent.every((r) => r.topWeight === top) && recent.at(-1).bestE1rm <= recent[0].bestE1rm;
  const prev = h.at(-2);
  const dropped = prev && last.bestE1rm < prev.bestE1rm * 0.92;
  const f = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 2 });

  if (!top) {
    return { kind: 'up', icon: '⬆️', title: `Intenta ${last.maxReps + 1} repeticiones`, detail: `Última vez: ${last.maxReps} reps`, weight: null, reps: last.maxReps + 1 };
  }
  if (stalled) {
    const alt = alternative(exId);
    return { kind: 'stalled', icon: '⚠️', title: 'Estancado: toca cambiar algo',
      detail: `4 sesiones en ${f(top)} kg sin mejorar. Opciones: baja a ${f(Math.round(top * 0.9 / 2.5) * 2.5)} kg y haz más reps para volver a subir${alt ? `, o cámbialo unas semanas por ${alt.name}` : ''}.`,
      weight: Math.round(top * 0.9 / 2.5) * 2.5, reps: target ? target + 2 : null, alt };
  }
  if (allHit) {
    const nw = top + increment(exId);
    return { kind: 'up', icon: '⬆️', title: `Sube a ${f(nw)} kg`, detail: `La última vez completaste ${target} reps en todas las series con ${f(top)} kg.`, weight: nw, reps: target };
  }
  if (dropped) {
    return { kind: 'down', icon: '😮‍💨', title: `Mantén ${f(top)} kg`, detail: 'La última sesión rindió menos de lo normal. Sin prisa: repite y céntrate en la técnica.', weight: top, reps: target };
  }
  const missing = target ? topSets.reduce((a, s) => a + Math.max(0, target - s.reps), 0) : 0;
  return { kind: 'keep', icon: '➡️', title: `Mantén ${f(top)} kg`, detail: target ? `Te ${missing === 1 ? 'faltó 1 repetición' : `faltaron ${missing} repeticiones`} para completar ${topSets.length}×${target}. Cuando lo consigas, subimos peso.` : 'Intenta sumar alguna repetición más que la última vez.', weight: top, reps: target };
}

/** Ejercicio alternativo del mismo grupo muscular (el menos usado últimamente) */
export function alternative(exId) {
  const ex = get(exId);
  if (!ex) return null;
  const since = Date.now() - 28 * 86400000;
  const used = {};
  for (const w of finishedWorkouts()) {
    if (new Date(w.startedAt).getTime() < since) break;
    for (const e of w.entries || []) used[e.exerciseId] = (used[e.exerciseId] || 0) + 1;
  }
  const cands = exercises().filter((e) => e.group === ex.group && e.id !== exId && e.type === ex.type);
  if (!cands.length) return null;
  return cands.sort((a, b) => (used[a.id] || 0) - (used[b.id] || 0))[0];
}

/**
 * Situación actual de un ejercicio: peso con el que trabajas ahora.
 * Usa tu último entreno, salvo que hayas escrito un peso a mano más reciente.
 */
export function currentStatus(exId) {
  const ex = get(exId);
  const h = exerciseHistory(exId);
  const last = h.at(-1) || null;
  const manualNewer = ex?.currentWeight != null && (!last || (ex.currentWeightAt && ex.currentWeightAt > last.date));
  const current = manualNewer ? ex.currentWeight : last ? last.topWeight : ex?.currentWeight ?? null;
  const r = h.length ? records(exId) : null;
  return {
    current, manual: manualNewer || (!last && ex?.currentWeight != null),
    last, record: r ? r.topWeight.topWeight : null, e1rm: r ? r.bestE1rm.bestE1rm : null,
    recordSecs: r ? r.maxSecs.maxSecs : null, sessions: h.length
  };
}

/** Tendencia de un ejercicio para la pantalla de progreso */
export function exerciseTrend(exId) {
  const ex = get(exId);
  const isTime = ex?.type === 'time';
  const h = exerciseHistory(exId);
  if (!h.length) return null;
  const val = (x) => (isTime ? x.maxSecs : x.topWeight || x.maxReps);
  const last = h.at(-1);
  const cur = val(last);
  // Referencia: la sesión más reciente de hace ≥ 25 días; si no hay, la primera
  const ref = [...h].reverse().find((x) => new Date(last.date) - new Date(x.date) >= 25 * 86400000) || h[0];
  const delta = h.length > 1 ? cur - val(ref) : 0;
  const weeks = Math.max(1, Math.round((new Date(last.date) - new Date(ref.date)) / (7 * 86400000)));
  const best = Math.max(...h.map(val));
  const prevBest = h.length > 1 ? Math.max(...h.slice(0, -1).map(val)) : null;
  const recentPR = h.filter((x, i) => i > 0 && val(x) > Math.max(...h.slice(0, i).map(val)) && Date.now() - new Date(x.date) < 30 * 86400000).at(-1) || null;
  const rec = recommend(exId);
  let status = 'flat';
  if (h.length === 1) status = 'new';
  else if (rec?.kind === 'stalled') status = 'stalled';
  else if (delta > 0) status = 'up';
  else if (delta < 0) status = 'down';
  return { ex, isTime, h, last, cur, delta, weeks, best, prevBest, recentPR, status, series: h.slice(-12).map(val), unit: isTime ? 's' : (last.topWeight ? 'kg' : 'reps'), daysAgo: Math.floor((Date.now() - new Date(last.date)) / 86400000) };
}

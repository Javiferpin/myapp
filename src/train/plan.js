// Plan semanal y actividades por día (gimnasio + correr)
import { get, put, scopedId } from '../store.js';
import { finishedWorkouts, activeWorkout } from '../gym/stats.js';
import { runs } from '../run/stats.js';

const PLAN_ID_LEGACY = '00000000-0000-4000-8000-000000000001';
const PLAN_ID_FN = () => scopedId(1, PLAN_ID_LEGACY);
export const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const WD_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/** Día de la semana con lunes = 0 */
export const wd = (d) => (new Date(d).getDay() + 6) % 7;

/** Clave AAAA-MM-DD en hora local */
export function dayKey(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
export function fromKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
export const todayKey = () => dayKey(new Date());

/** Plan: days[0..6] = [{ type: 'gym', routineId } | { type: 'run' }] (vacío = descanso) */
export function getPlan() {
  const p = get(PLAN_ID_FN());
  const days = p?.days && p.days.length === 7 ? p.days : [[], [], [], [], [], [], []];
  return { days: days.map((d) => (d || []).filter((it) => it.type !== 'gym' || get(it.routineId))) };
}
export function savePlan(plan) { put('weekplan', { id: PLAN_ID_FN(), days: plan.days }); }

export const plannedFor = (date) => getPlan().days[wd(date)];

/** Actividades de un día concreto */
export function activitiesOn(key) {
  const gym = finishedWorkouts().filter((w) => dayKey(w.startedAt) === key);
  const act = activeWorkout();
  const run = runs().filter((r) => dayKey(r.date) === key);
  return { gym, run, active: act && dayKey(act.startedAt) === key ? act : null };
}

/** Mapa dayKey → { gym: n, run: n } para pintar el calendario */
export function activityMap() {
  const m = {};
  for (const w of finishedWorkouts()) { const k = dayKey(w.startedAt); (m[k] ||= { gym: 0, run: 0 }).gym++; }
  for (const r of runs()) { const k = dayKey(r.date); (m[k] ||= { gym: 0, run: 0 }).run++; }
  return m;
}

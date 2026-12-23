// Cálculos del módulo de correr
import { list, get } from '../store.js';
import { weekStart } from '../gym/stats.js';

export const RUN_TYPES = [
  ['rodaje', 'Rodaje', '🟢'],
  ['series', 'Series', '⚡'],
  ['tempo', 'Tempo', '🔥'],
  ['tirada', 'Tirada larga', '🛣️'],
  ['competicion', 'Competición', '🏅'],
  ['otro', 'Otro', '🏃']
];
export const typeInfo = (t) => RUN_TYPES.find((x) => x[0] === t) || RUN_TYPES.at(-1);

export const runs = () => list('run').sort((a, b) => b.date.localeCompare(a.date));
export const shoes = () => list('shoe').sort((a, b) => (a.retired ? 1 : 0) - (b.retired ? 1 : 0) || a.name.localeCompare(b.name, 'es'));

export const pace = (r) => (r.distanceKm > 0 && r.durationSec > 0 ? r.durationSec / r.distanceKm : null);

export function fmtPace(secPerKm) {
  if (!secPerKm || !isFinite(secPerKm)) return '–';
  const s = Math.round(secPerKm);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} /km`;
}
export function fmtDur(sec) {
  if (!sec) return '–';
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
export const fmtKm = (km, d = 2) => (km == null ? '–' : `${Number(km).toLocaleString('es-ES', { maximumFractionDigits: d })} km`);

export function shoeKm(shoeId) {
  const s = get(shoeId);
  return (s?.startKm || 0) + runs().filter((r) => r.shoeId === shoeId).reduce((a, r) => a + (r.distanceKm || 0), 0);
}

export function weeklyKm(weeks = 12) {
  const now = weekStart(new Date());
  const buckets = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i * 7);
    buckets.push({ start: d, km: 0, runs: 0, sec: 0 });
  }
  for (const r of runs()) {
    const ws = weekStart(r.date).getTime();
    const b = buckets.find((x) => x.start.getTime() === ws);
    if (b) { b.km += r.distanceKm || 0; b.runs++; b.sec += r.durationSec || 0; }
  }
  return buckets;
}

export function monthlyKm(months = 12) {
  const out = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString('es-ES', { month: 'short' }), km: 0, runs: 0 });
  }
  for (const r of runs()) {
    const d = new Date(r.date);
    const b = out.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (b) { b.km += r.distanceKm || 0; b.runs++; }
  }
  return out;
}

export const DISTANCES = [
  [1, '1 km'], [5, '5K'], [10, '10K'], [21.0975, 'Media maratón'], [42.195, 'Maratón']
];

/**
 * Mejores marcas: para cada distancia, mejor tiempo entre las salidas
 * de esa distancia o algo más largas (hasta +15%), proporcional al ritmo.
 */
/** Marcas personales apuntadas a mano (p. ej. de antes de usar la app) */
export const manualPRs = () => list('runpr');
export const manualPRFor = (d) => manualPRs().find((x) => Math.abs(x.distance - d) < 0.01) || null;

/**
 * Mejores marcas: para cada distancia, lo mejor entre tus salidas
 * (de esa distancia o algo más largas, hasta +15 %, proporcional al ritmo) y tus marcas a mano.
 */
export function bestMarks(excludeId) {
  const all = runs().filter((r) => r.id !== excludeId && pace(r));
  return DISTANCES.map(([d, label]) => {
    const cand = all.filter((r) => r.distanceKm >= d * 0.99 && r.distanceKm <= d * 1.15);
    const fromRun = cand.length ? cand.reduce((a, b) => (pace(b) < pace(a) ? b : a)) : null;
    const runTime = fromRun ? pace(fromRun) * d : null;
    const man = manualPRFor(d);
    const manual = man ? { d, label, best: man, time: man.timeSec, exact: true, manual: true, date: man.date || null } : null;
    const run = fromRun ? { d, label, best: fromRun, time: runTime, exact: fromRun.distanceKm <= d * 1.02, manual: false, date: fromRun.date } : null;
    if (manual && (!run || manual.time <= run.time)) return manual;
    if (run) return run;
    return { d, label, best: null };
  });
}

export const longestRun = (excludeId) => runs().filter((r) => r.id !== excludeId).reduce((a, r) => (!a || r.distanceKm > a.distanceKm ? r : a), null);

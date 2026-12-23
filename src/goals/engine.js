// Motor de Objetivos: progreso de retos, propuestas, XP/niveles y logros
import { list, get, put, scopedId } from '../store.js';
import { finishedWorkouts, exerciseHistory, doneSets, increment, recommend, weeklySummary } from '../gym/stats.js';
import { runs, pace, fmtDur, DISTANCES, manualPRs } from '../run/stats.js';
import { latestWeight } from '../body/views.js';

const DAY = 86400000;
const fmt = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 1 });
const roundTo = (v, step) => Math.round(v / step) * step;
export { roundTo };

export const goals = () => list('goal').sort((a, b) => (a.deadline || '9').localeCompare(b.deadline || '9'));
export const races = () => list('race').filter((r) => r.date >= new Date(Date.now() - DAY).toISOString()).sort((a, b) => a.date.localeCompare(b.date));

export const GOAL_XP = { strength: 300, reps: 300, consistency: 250, run_time: 400, run_volume: 250, body: 300, first: 100 };

// ---------- Valores actuales ----------
function bestWeightSince(exId, since) {
  const h = exerciseHistory(exId).filter((x) => !since || x.date >= since);
  return h.length ? Math.max(...h.map((x) => x.topWeight)) : null;
}
function bestRepsSince(exId, since) {
  const h = exerciseHistory(exId).filter((x) => !since || x.date >= since);
  return h.length ? Math.max(...h.map((x) => x.maxReps)) : null;
}
/** Mejor tiempo (s) para una distancia entre salidas de esa distancia o algo más largas */
export function bestTimeFor(d, since) {
  const cand = runs().filter((r) => (!since || r.date >= since) && pace(r) && r.distanceKm >= d * 0.99 && r.distanceKm <= d * 1.15);
  const times = cand.map((r) => pace(r) * d);
  const man = manualPRs().find((x) => Math.abs(x.distance - d) < 0.01 && (!since || (x.date || x.createdAt || '') >= since));
  if (man) times.push(man.timeSec);
  return times.length ? Math.min(...times) : null;
}
/** Predicción de tiempo para una distancia a partir de tu mejor marca (fórmula de Riegel) */
export function predictTime(d) {
  let best = null;
  for (const [dist] of DISTANCES) {
    const t = bestTimeFor(dist);
    if (!t || dist < 3) continue;
    const pred = t * Math.pow(d / dist, 1.06);
    if (!best || Math.abs(Math.log(dist / d)) < best.diff) best = { pred, diff: Math.abs(Math.log(dist / d)) };
  }
  if (!best) {
    const longest = runs().filter((r) => pace(r)).sort((a, b) => b.distanceKm - a.distanceKm)[0];
    if (longest && longest.distanceKm >= 3) return pace(longest) * longest.distanceKm * Math.pow(d / longest.distanceKm, 1.06);
    return null;
  }
  return best.pred;
}
const workoutsBetween = (a, b) => finishedWorkouts().filter((w) => w.startedAt >= a && (!b || w.startedAt <= b)).length;
const kmBetween = (a, b) => runs().filter((r) => r.date >= a && (!b || r.date <= b)).reduce((s, r) => s + (r.distanceKm || 0), 0);

/** Estado de un objetivo: { cur, pct, done, label, pace: 'good'|'tight'|'late'|null } */
export function goalProgress(g) {
  let cur = null, pct = 0, label = '';
  const end = g.deadline ? g.deadline + 'T23:59:59' : null;
  if (g.key === 'first-gym' || g.key === 'first-run') {
    cur = g.key === 'first-gym' ? finishedWorkouts().length : runs().length;
    return { cur, pct: Math.min(1, cur), done: cur >= 1, label: cur >= 1 ? '¡Hecho!' : 'Pendiente', pace: null, daysLeft: null };
  }
  switch (g.type) {
    case 'strength': {
      cur = bestWeightSince(g.exerciseId, null);
      const start = g.start ?? 0;
      pct = cur == null ? 0 : g.target > start ? (cur - start) / (g.target - start) : cur >= g.target ? 1 : 0;
      label = `${cur != null ? fmt(cur) : '–'} / ${fmt(g.target)} kg`;
      break;
    }
    case 'reps': {
      cur = bestRepsSince(g.exerciseId, null);
      const start = g.start ?? 0;
      pct = cur == null ? 0 : (cur - start) / Math.max(1, g.target - start);
      label = `${cur ?? '–'} / ${g.target} reps`;
      break;
    }
    case 'consistency': {
      cur = workoutsBetween(g.createdAt, end);
      pct = cur / g.target;
      label = `${cur} / ${g.target} entrenos`;
      break;
    }
    case 'run_volume': {
      cur = kmBetween(g.createdAt, end);
      pct = cur / g.target;
      label = `${fmt(cur)} / ${fmt(g.target)} km`;
      break;
    }
    case 'body': {
      cur = latestWeight()?.kg ?? null;
      const start = g.start ?? cur;
      const span = Math.abs(g.target - start);
      pct = cur == null ? 0 : span ? (g.target < start ? (start - cur) / span : (cur - start) / span) : 1;
      label = `${cur != null ? fmt(cur) : '–'} → ${fmt(g.target)} kg`;
      break;
    }
    case 'run_time': {
      cur = bestTimeFor(g.distance, null);
      const start = g.start ?? (cur ? cur * 1.05 : null);
      pct = cur == null ? 0 : cur <= g.target ? 1 : start && start > g.target ? Math.max(0, (start - cur) / (start - g.target)) : 0;
      label = `${cur ? fmtDur(cur) : '–'} → ${fmtDur(g.target)}`;
      break;
    }
  }
  const done = g.type === 'run_time' ? cur != null && cur <= g.target : pct >= 1;
  pct = Math.max(0, Math.min(1, pct || 0));
  let paceState = null, daysLeft = null;
  if (g.deadline && !done) {
    const total = new Date(end) - new Date(g.createdAt);
    const elapsed = Date.now() - new Date(g.createdAt);
    daysLeft = Math.ceil((new Date(end) - Date.now()) / DAY);
    if (new Date(end) < Date.now()) { paceState = 'late'; daysLeft = -1; }
    else { const exp = Math.min(1, elapsed / total); paceState = pct + 0.05 >= exp ? 'good' : 'tight'; }
  }
  return { cur, pct, done, label, pace: paceState, daysLeft };
}

/** Marca como cumplidos los objetivos alcanzados. Devuelve los recién cumplidos. */
export function checkCompletions() {
  const newly = [];
  for (const g of goals()) {
    if (g.completedAt) continue;
    if (goalProgress(g).done) { put('goal', { ...g, completedAt: new Date().toISOString() }); newly.push(g); }
  }
  return newly;
}

// ---------- Propuestas ----------
const inWeeks = (w) => { const d = new Date(Date.now() + w * 7 * DAY); return d.toISOString().slice(0, 10); };

// Preferencias de retos (sincronizadas entre dispositivos)
const PREFS_ID_LEGACY = '00000000-0000-4000-8000-000000000002';
const PREFS_ID_FN = () => scopedId(2, PREFS_ID_LEGACY);
export const goalPrefs = () => ({ dismissed: {}, weekly: null, ...(get(PREFS_ID_FN()) || {}) });
const savePrefs = (p) => { const { id, ...rest } = p; put('goalprefs', { id: PREFS_ID_FN(), ...rest }); };

export function proposals() {
  const active = goals().filter((g) => !g.completedAt);
  const prefs = goalPrefs();
  const dismissed = new Set(Object.entries(prefs.dismissed).filter(([, ts]) => Date.now() - new Date(ts) < 14 * DAY).map(([k]) => k));
  const has = (key) => active.some((g) => g.key === key) || dismissed.has(key);
  const out = [];
  const ws = finishedWorkouts();
  const rs = runs();

  // Arranque
  if (!ws.length) out.push({ key: 'first-gym', type: 'consistency', title: 'Completa tu primer entreno', target: 1, deadline: inWeeks(1), xp: GOAL_XP.first, icon: '🏋️', why: 'El primer paso. Empieza un entreno desde Hoy o desde el calendario.' });
  if (!rs.length) out.push({ key: 'first-run', type: 'run_volume', title: 'Registra tu primera carrera', target: 1, deadline: inWeeks(2), xp: GOAL_XP.first, icon: '🏃', why: 'Apunta una salida (o tu último 10K) para que pueda proponerte retos de correr a tu nivel.' });

  // Fuerza: ejercicios más trabajados
  const count = {};
  ws.slice(0, 30).forEach((w) => w.entries.forEach((e) => { count[e.exerciseId] = (count[e.exerciseId] || 0) + 1; }));
  const top = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 5);
  for (const exId of top) {
    const ex = get(exId); if (!ex || ex.type === 'time') continue;
    const h = exerciseHistory(exId); if (!h.length) continue;
    const cur = Math.max(...h.map((x) => x.topWeight));
    const rec = recommend(exId);
    if (cur > 0) {
      const inc = increment(exId);
      const target = Math.max(cur + inc, roundTo(cur * 1.07, inc));
      const key = `str-${exId}-${target}`;
      if (!has(key) && !active.some((g) => g.type === 'strength' && g.exerciseId === exId))
        out.push({ key, type: 'strength', exerciseId: exId, start: cur, target, deadline: inWeeks(6), xp: GOAL_XP.strength, icon: rec?.kind === 'stalled' ? '🔨' : '💪',
          title: `${ex.name} a ${fmt(target)} kg`, why: rec?.kind === 'stalled' ? `Rompe el estancamiento: ahora estás en ${fmt(cur)} kg.` : `Ahora estás en ${fmt(cur)} kg. +${fmt(target - cur)} kg en 6 semanas es exigente pero realista.` });
    } else {
      const curR = Math.max(...h.map((x) => x.maxReps));
      const target = curR + 3; const key = `reps-${exId}-${target}`;
      if (!has(key) && !active.some((g) => g.type === 'reps' && g.exerciseId === exId))
        out.push({ key, type: 'reps', exerciseId: exId, start: curR, target, deadline: inWeeks(6), xp: GOAL_XP.reps, icon: '💪', title: `${target} ${ex.name.toLowerCase()} seguidas`, why: `Tu récord son ${curR}. Tres más en 6 semanas.` });
    }
  }

  // Constancia
  if (ws.length) {
    const wk = weeklySummary(4); const avg = wk.reduce((s, w) => s + w.sessions, 0) / 4;
    const perWeek = Math.min(5, Math.max(2, Math.round(avg) + (avg < 3 ? 1 : 0)));
    const target = perWeek * 4; const key = `cons-${target}`;
    if (!has(key) && !active.some((g) => g.type === 'consistency'))
      out.push({ key, type: 'consistency', target, deadline: inWeeks(4), xp: GOAL_XP.consistency, icon: '🔥', title: `${target} entrenos en 4 semanas`, why: `${perWeek} por semana. ${avg ? `Tu media reciente es ${fmt(avg)}.` : ''} La constancia es lo que más te hace progresar.` });
  }

  // Correr
  if (rs.length) {
    for (const d of [5, 10, 21.0975]) {
      const best = bestTimeFor(d);
      const pred = best || (d <= 10 ? predictTime(d) : null);
      if (!pred) continue;
      const longest = Math.max(...rs.map((r) => r.distanceKm));
      if (d > 10 && longest < 15) continue;
      const target = Math.round((pred * (best ? 0.96 : 0.99)) / 30) * 30;
      const name = d === 5 ? '5K' : d === 10 ? '10K' : 'Media maratón';
      const key = `run-${d}-${target}`;
      if (!has(key) && !active.some((g) => g.type === 'run_time' && g.distance === d))
        out.push({ key, type: 'run_time', distance: d, start: best || pred, target, deadline: inWeeks(8), xp: GOAL_XP.run_time, icon: '⏱️',
          title: `${name} en menos de ${fmtDur(target)}`, why: best ? `Tu mejor ${name}: ${fmtDur(best)}. Bajar un 4% en 8 semanas es un gran reto.` : `Según tus carreras, ahora harías unos ${fmtDur(pred)}.` });
    }
    const last30 = kmBetween(new Date(Date.now() - 30 * DAY).toISOString());
    const target = Math.max(30, Math.ceil((last30 * 1.15) / 10) * 10);
    const key = `vol-${target}`;
    if (!has(key) && !active.some((g) => g.type === 'run_volume'))
      out.push({ key, type: 'run_volume', target, deadline: inWeeks(4), xp: GOAL_XP.run_volume, icon: '🛣️', title: `${target} km en 4 semanas`, why: last30 ? `En los últimos 30 días hiciste ${fmt(last30)} km.` : 'Un buen volumen para coger fondo.' });
  }
  // Si acabas de cumplir un reto del mismo tipo, el siguiente es "subir de nivel"
  const recentDone = goals().filter((g) => g.completedAt && Date.now() - new Date(g.completedAt) < 21 * DAY);
  for (const p of out) {
    const prev = recentDone.find((g) => g.type === p.type && (g.exerciseId || null) === (p.exerciseId || null) && (g.distance || null) === (p.distance || null));
    if (prev) { p.levelUp = true; p.xp = Math.round(p.xp * 1.2); p.why = `Cumpliste "${prev.title}". ¡Siguiente nivel! ` + p.why; }
  }
  return out;
}

/** Lunes de la semana actual (AAAA-MM-DD) */
function weekKey() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); }

/** Reto de la semana: se elige una vez por semana entre las propuestas, con +50% de XP */
export function weeklyChallenge() {
  const wk = weekKey();
  const prefs = goalPrefs();
  if (prefs.weekly?.week === wk) {
    const accepted = goals().find((g) => g.key === prefs.weekly.proposal.key);
    return { ...prefs.weekly.proposal, accepted: !!accepted, goal: accepted || null };
  }
  const props = proposals().filter((p) => !p.key.startsWith('first-'));
  const pool = props.length ? props : proposals();
  if (!pool.length) return null;
  // Rotar el tipo de reto cada semana para variar
  const types = ['strength', 'consistency', 'run_time', 'reps', 'run_volume'];
  const n = Math.floor(new Date(wk).getTime() / (7 * DAY));
  const wanted = types[n % types.length];
  const pick = pool.find((p) => p.type === wanted) || pool[n % pool.length];
  const proposal = { ...pick, weekly: true, xp: Math.round(pick.xp * 1.5), deadline: pick.deadline };
  savePrefs({ ...prefs, weekly: { week: wk, proposal } });
  return { ...proposal, accepted: false };
}

export function acceptProposal(p) {
  const { why, accepted, goal, levelUp, ...g } = p;
  put('goal', { ...g, createdAt: new Date().toISOString() });
}
export function dismissProposal(key) {
  const prefs = goalPrefs();
  savePrefs({ ...prefs, dismissed: { ...prefs.dismissed, [key]: new Date().toISOString() } });
}

/** Ajustes de un reto activo */
export function extendGoal(g, days = 14) {
  const base = g.deadline && new Date(g.deadline) > new Date() ? new Date(g.deadline) : new Date();
  put('goal', { ...g, deadline: new Date(base.getTime() + days * DAY).toISOString().slice(0, 10) });
}
export function retargetGoal(g, target) {
  const title = g.type === 'body' ? `Llegar a ${fmt(target)} kg` : g.type === 'strength' ? g.title.replace(/a [\d.,]+ kg$/, `a ${fmt(target)} kg`)
    : g.type === 'run_time' ? g.title.replace(/menos de [\d:]+$/, `menos de ${fmtDur(target)}`)
    : g.title.replace(/^[\d.,]+/, fmt(target));
  put('goal', { ...g, target, title });
}

// ---------- XP y niveles ----------
export const LEVELS = ['Novato', 'Aprendiz', 'Constante', 'Atleta', 'Guerrero', 'Máquina', 'Bestia', 'Titán', 'Leyenda', 'Inmortal'];

function countPRs() {
  let n = 0;
  const seen = new Set();
  finishedWorkouts().forEach((w) => w.entries.forEach((e) => seen.add(e.exerciseId)));
  for (const id of seen) {
    const h = exerciseHistory(id);
    let best = -1;
    h.forEach((x, i) => { const v = x.topWeight || x.maxReps || x.maxSecs; if (i > 0 && v > best) n++; best = Math.max(best, v); });
  }
  return n;
}

export function xpInfo() {
  const ws = finishedWorkouts();
  const sets = ws.reduce((s, w) => s + w.entries.reduce((a, e) => a + doneSets(e).length, 0), 0);
  const km = runs().reduce((s, r) => s + (r.distanceKm || 0), 0);
  const prs = countPRs();
  const done = goals().filter((g) => g.completedAt);
  const goalXp = done.reduce((s, g) => s + (g.xp || 250), 0);
  const parts = [
    ['Entrenos', ws.length * 50], ['Series', sets * 2], ['Kilómetros', Math.round(km * 10)], ['Récords', prs * 100], ['Retos cumplidos', goalXp]
  ];
  const xp = parts.reduce((s, p) => s + p[1], 0);
  // Nivel n requiere 150·n·(n+1)/2 XP acumulados
  let lvl = 0;
  while (150 * ((lvl + 1) * (lvl + 2)) / 2 <= xp) lvl++;
  const base = 150 * (lvl * (lvl + 1)) / 2, next = 150 * ((lvl + 1) * (lvl + 2)) / 2;
  return { xp, level: lvl + 1, name: LEVELS[Math.min(lvl, LEVELS.length - 1)], base, next, pct: (xp - base) / (next - base), parts, prs };
}

// ---------- Logros ----------
export function achievements() {
  const ws = finishedWorkouts();
  const rs = runs();
  const km = rs.reduce((s, r) => s + (r.distanceKm || 0), 0);
  const longest = rs.length ? Math.max(...rs.map((r) => r.distanceKm)) : 0;
  const prs = countPRs();
  const weeks = weeklySummary(26);
  let streak = 0, best = 0;
  weeks.forEach((w) => { streak = w.sessions ? streak + 1 : 0; best = Math.max(best, streak); });
  const goalsDone = goals().filter((g) => g.completedAt).length;
  const early = ws.some((w) => new Date(w.startedAt).getHours() < 8 && !w.past);
  const L = (icon, name, desc, cur, target) => ({ icon, name, desc, cur: Math.min(cur, target), target, done: cur >= target });
  return [
    L('🏋️', 'Primer paso', 'Termina tu primer entreno', ws.length, 1),
    L('💯', 'Habitual', '10 entrenos', ws.length, 10),
    L('🎖️', 'Veterano', '50 entrenos', ws.length, 50),
    L('👑', 'Centenario', '100 entrenos', ws.length, 100),
    L('🔥', 'En racha', '4 semanas seguidas entrenando', best, 4),
    L('🌋', 'Imparable', '12 semanas seguidas entrenando', best, 12),
    L('🏆', 'Rompe récords', '10 récords personales', prs, 10),
    L('🥇', 'Coleccionista', '50 récords personales', prs, 50),
    L('🏃', 'A correr', 'Primera carrera registrada', rs.length, 1),
    L('5️⃣', '5K', 'Corre 5 km de una vez', longest >= 5 ? 1 : 0, 1),
    L('🔟', '10K', 'Corre 10 km de una vez', longest >= 10 ? 1 : 0, 1),
    L('🌉', 'Media maratón', 'Corre 21,1 km de una vez', longest >= 21.0975 ? 1 : 0, 1),
    L('🛣️', '100 km', '100 km corridos en total', Math.floor(km), 100),
    L('🌍', '500 km', '500 km corridos en total', Math.floor(km), 500),
    L('🎯', 'Cumplidor', 'Cumple 3 retos', goalsDone, 3),
    L('🌅', 'Madrugador', 'Entrena antes de las 8:00', early ? 1 : 0, 1)
  ];
}

/** Resumen para pedir retos a Claude */
export function claudeGoalsPrompt() {
  const L = [];
  const x = xpInfo();
  L.push('Eres mi entrenador personal. Con estos datos de mi app, propónme 3-5 retos concretos y realistas (con número y plazo) para las próximas semanas: de fuerza, constancia y/o carrera. Explica brevemente por qué cada uno y cómo conseguirlo.');
  L.push('', `Nivel ${x.level} (${x.name}) · ${x.xp} XP`);
  const ws = finishedWorkouts();
  const wk = weeklySummary(8);
  L.push('', '## Gimnasio', `Entrenos totales: ${ws.length} · por semana (últimas 8): ${wk.map((w) => w.sessions).join(', ')}`);
  const seen = new Set();
  ws.slice(0, 40).forEach((w) => w.entries.forEach((e) => seen.add(e.exerciseId)));
  for (const id of seen) {
    const ex = get(id); const h = exerciseHistory(id); if (!ex || !h.length) continue;
    const last = h.at(-1); const first = h.find((x) => new Date(last.date) - new Date(x.date) <= 42 * DAY) || h[0];
    const v = (y) => (ex.type === 'time' ? `${y.maxSecs}s` : y.topWeight ? `${fmt(y.topWeight)} kg` : `${y.maxReps} reps`);
    L.push(`- ${ex.name}: ahora ${v(last)} (hace ~6 sem: ${v(first)}), ${h.length} sesiones`);
  }
  const rs = runs();
  L.push('', '## Correr', `Salidas: ${rs.length} · km últimos 30 días: ${fmt(kmBetween(new Date(Date.now() - 30 * DAY).toISOString()))}`);
  for (const [d, label] of DISTANCES) { const t = bestTimeFor(d); if (t) L.push(`- Mejor ${label}: ${fmtDur(t)}`); }
  const p10 = predictTime(10); if (p10) L.push(`- 10K estimado hoy: ${fmtDur(p10)}`);
  const act = goals().filter((g) => !g.completedAt);
  if (act.length) { L.push('', '## Retos activos'); act.forEach((g) => { const p = goalProgress(g); L.push(`- ${g.title}: ${p.label}${g.deadline ? ` (plazo ${g.deadline})` : ''}`); }); }
  const done = goals().filter((g) => g.completedAt);
  if (done.length) { L.push('', '## Retos cumplidos'); done.slice(-5).forEach((g) => L.push(`- ${g.title}`)); }
  return L.join('\n');
}

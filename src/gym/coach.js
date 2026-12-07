// Entrenador automático: reglas que analizan tus datos y generan avisos
import { get } from '../store.js';
import { finishedWorkouts, exerciseHistory, exerciseName, weeklySummary, setsByGroup, setsSummary, doneSets, records, workoutVolume } from './stats.js';
import { fmtDate } from '../ui.js';

const fmt = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 1 });

/** Devuelve [{ icon, tone: 'good'|'warn'|'info'|'pr', text }] ordenados por importancia */
export function insights() {
  const out = [];
  const ws = finishedWorkouts();
  if (!ws.length) {
    return [{ icon: '👋', tone: 'info', text: 'Cuando registres tus primeros entrenos, aquí te diré cómo vas: progresos, estancamientos, récords y constancia.' }];
  }

  // --- Constancia ---
  const daysSince = Math.floor((Date.now() - new Date(ws[0].startedAt)) / 86400000);
  if (daysSince >= 7) out.push({ icon: '📉', tone: 'warn', text: `Llevas ${daysSince} días sin entrenar en el gimnasio. ¡Hoy es buen día para volver!` });
  else if (daysSince >= 4) out.push({ icon: '⏰', tone: 'info', text: `Último entreno hace ${daysSince} días.` });

  const weeks = weeklySummary(8);
  const thisWeek = weeks.at(-1).sessions;
  const prev = weeks.slice(0, -1).filter((w) => w.sessions > 0);
  const avg = prev.length ? prev.reduce((a, w) => a + w.sessions, 0) / prev.length : 0;
  let streak = 0;
  for (let i = weeks.length - 2; i >= 0 && weeks[i].sessions > 0; i--) streak++;
  if (thisWeek > 0) streak++;
  if (streak >= 3) out.push({ icon: '🔥', tone: 'good', text: `Racha de ${streak} semanas seguidas entrenando. ¡Constancia de campeón!` });
  if (thisWeek > 0) out.push({ icon: '📅', tone: 'info', text: `Esta semana: ${thisWeek} ${thisWeek === 1 ? 'sesión' : 'sesiones'}${avg ? ` (tu media: ${fmt(avg)})` : ''}.` });

  // --- Por ejercicio ---
  const lastW = ws[0];
  const exIds = new Set();
  ws.filter((w) => Date.now() - new Date(w.startedAt) < 60 * 86400000).forEach((w) => (w.entries || []).forEach((e) => exIds.add(e.exerciseId)));

  for (const exId of exIds) {
    const h = exerciseHistory(exId);
    if (!h.length) continue;
    const name = exerciseName(exId);
    const last = h.at(-1);
    const before = h.slice(0, -1);

    // Récord en el último entreno
    if (last.workoutId === lastW.id && before.length) {
      const prevBestW = Math.max(...before.map((x) => x.topWeight));
      const prevBestE = Math.max(...before.map((x) => x.bestE1rm));
      if (last.topWeight > prevBestW && last.topWeight > 0) out.push({ icon: '🏆', tone: 'pr', text: `¡Nuevo récord de peso en ${name}: ${fmt(last.topWeight)} kg!` });
      else if (last.bestE1rm > prevBestE * 1.005 && last.bestE1rm > 0) out.push({ icon: '🏆', tone: 'pr', text: `Mejor marca estimada en ${name} (1RM ≈ ${fmt(last.bestE1rm)} kg).` });
    }

    // Progreso en ~4 semanas
    const ref = [...h].reverse().find((x) => Date.now() - new Date(x.date) >= 25 * 86400000);
    if (ref && last.topWeight > ref.topWeight && Date.now() - new Date(last.date) < 14 * 86400000) {
      const weeksDiff = Math.max(1, Math.round((new Date(last.date) - new Date(ref.date)) / (7 * 86400000)));
      out.push({ icon: '✅', tone: 'good', text: `${name}: +${fmt(last.topWeight - ref.topWeight)} kg en ${weeksDiff} semanas. ¡Vas genial!` });
    }

    // Estancamiento
    const r4 = h.slice(-4);
    if (r4.length === 4 && r4.every((x) => x.topWeight === last.topWeight) && last.topWeight > 0 && last.bestE1rm <= r4[0].bestE1rm) {
      out.push({ icon: '⚠️', tone: 'warn', text: `${name} estancado: 4 sesiones con ${fmt(last.topWeight)} kg sin mejorar. Prueba bajar un 10% y volver a subir, o cambia el rango de repeticiones.` });
    }

    // Retroceso fuerte
    if (before.length >= 2) {
      const prevAvg = before.slice(-3).reduce((a, x) => a + x.bestE1rm, 0) / Math.min(3, before.length);
      if (prevAvg > 0 && last.bestE1rm < prevAvg * 0.9 && last.workoutId === lastW.id) {
        out.push({ icon: '😮‍💨', tone: 'warn', text: `${name} rindió menos de lo habitual hoy. Normal si dormiste poco o vienes cansado; vigila el descanso.` });
      }
    }
  }

  // --- Equilibrio muscular (14 días) ---
  if (ws.length >= 3) {
    const byGroup = setsByGroup(14);
    const main = ['Pecho', 'Espalda', 'Pierna', 'Hombro'];
    const missing = main.filter((g) => !byGroup[g]);
    if (missing.length && missing.length < main.length) out.push({ icon: '⚖️', tone: 'info', text: `En 14 días no has trabajado: ${missing.join(', ')}.` });
    if (byGroup.Pecho && byGroup.Espalda && byGroup.Pecho > byGroup.Espalda * 1.6) out.push({ icon: '⚖️', tone: 'info', text: `Haces bastante más pecho (${byGroup.Pecho} series) que espalda (${byGroup.Espalda}). Equilibrarlo protege tus hombros.` });
  }

  const order = { pr: 0, warn: 1, good: 2, info: 3 };
  return out.sort((a, b) => order[a.tone] - order[b.tone]);
}

/** Resumen en texto para pegar en Claude y pedir un análisis */
export function claudeSummary(days = 28) {
  const since = Date.now() - days * 86400000;
  const ws = finishedWorkouts().filter((w) => new Date(w.startedAt).getTime() >= since).reverse();
  const lines = [];
  lines.push(`Eres mi entrenador personal. Analiza mis entrenamientos de gimnasio de los últimos ${days} días y dime qué voy bien, qué voy mal y qué debería mejorar o cambiar (cargas, volumen, frecuencia, equilibrio muscular, descanso). Sé concreto.`);
  lines.push('');
  lines.push(`## Entrenos (${ws.length})`);
  for (const w of ws) {
    const { volume } = workoutVolume(w);
    const dur = w.endedAt ? Math.round((new Date(w.endedAt) - new Date(w.startedAt)) / 60000) : null;
    lines.push(`### ${fmtDate(w.startedAt, { weekday: 'short', day: 'numeric', month: 'short' })} — ${w.name || 'Entreno libre'}${dur ? ` (${dur} min)` : ''}${w.feeling ? ` · sensaciones ${w.feeling}/5` : ''} · volumen ${Math.round(volume)} kg`);
    for (const e of w.entries || []) {
      const sets = doneSets(e);
      if (!sets.length) continue;
      const ex = get(e.exerciseId);
      lines.push(`- ${ex?.name || 'Ejercicio'}: ${setsSummary(sets, ex?.type)}${e.note ? ` (nota: ${e.note})` : ''}`);
    }
    if (w.notes) lines.push(`  Notas: ${w.notes}`);
  }
  lines.push('');
  lines.push('## Récords actuales');
  const seen = new Set();
  for (const w of finishedWorkouts()) for (const e of w.entries || []) seen.add(e.exerciseId);
  for (const id of seen) {
    const r = records(id);
    if (!r) continue;
    const ex = get(id);
    if (ex?.type === 'time') lines.push(`- ${ex.name}: ${r.maxSecs.maxSecs}s`);
    else lines.push(`- ${ex?.name || 'Ejercicio'}: máx ${fmt(r.topWeight.topWeight)} kg · 1RM estimado ${fmt(r.bestE1rm.bestE1rm)} kg (${r.sessions} sesiones)`);
  }
  const auto = insights().map((i) => `- ${i.text}`);
  if (auto.length) { lines.push(''); lines.push('## Avisos de mi app'); lines.push(...auto); }
  return lines.join('\n');
}

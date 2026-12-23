// Entrenador automático de carrera
import { get } from '../store.js';
import { runs, weeklyKm, pace, fmtPace, fmtDur, fmtKm, bestMarks, shoes, shoeKm, typeInfo } from './stats.js';
import { fmtDate } from '../ui.js';

const f1 = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 1 });

export function runInsights() {
  const rs = runs();
  if (!rs.length) return [{ icon: '👋', tone: 'info', text: 'Registra tus salidas y aquí te diré cómo vas: kilómetros, ritmos, récords y si estás subiendo la carga demasiado rápido.' }];
  const out = [];
  const last = rs[0];

  // Constancia
  const days = Math.floor((Date.now() - new Date(last.date)) / 86400000);
  if (days >= 7) out.push({ icon: '📉', tone: 'warn', text: `Llevas ${days} días sin salir a correr.` });

  const w = weeklyKm(9);
  const cur = w.at(-1), prev = w.at(-2);
  if (cur.km > 0) out.push({ icon: '📅', tone: 'info', text: `Esta semana: ${fmtKm(cur.km, 1)} en ${cur.runs} ${cur.runs === 1 ? 'salida' : 'salidas'}${prev.km ? ` (la anterior: ${fmtKm(prev.km, 1)})` : ''}.` });

  // Regla del 10%
  if (prev.km >= 5 && cur.km > prev.km * 1.1) {
    const pct = Math.round((cur.km / prev.km - 1) * 100);
    out.push({ icon: '⚠️', tone: 'warn', text: `Has subido un ${pct}% los km respecto a la semana pasada. Lo recomendable es no pasar del 10% para evitar lesiones.` });
  }
  // Tendencia 4 semanas vs 4 anteriores
  const a = w.slice(-5, -1).reduce((s, x) => s + x.km, 0), b = w.slice(0, 4).reduce((s, x) => s + x.km, 0);
  if (b > 0 && a > b * 1.15) out.push({ icon: '📈', tone: 'good', text: `Últimas 4 semanas: ${fmtKm(a, 0)}, frente a ${fmtKm(b, 0)} de las 4 anteriores. ¡Estás cogiendo fondo!` });

  let streak = 0;
  for (let i = w.length - 2; i >= 0 && w[i].runs > 0; i--) streak++;
  if (cur.runs > 0) streak++;
  if (streak >= 3) out.push({ icon: '🔥', tone: 'good', text: `${streak} semanas seguidas saliendo a correr. ¡Sigue así!` });

  // Récords con la última salida
  const before = rs.slice(1);
  if (before.length) {
    const prevLongest = Math.max(...before.map((r) => r.distanceKm || 0));
    if (last.distanceKm > prevLongest) out.push({ icon: '🏆', tone: 'pr', text: `¡Tu salida más larga! ${fmtKm(last.distanceKm)} el ${fmtDate(last.date, { day: 'numeric', month: 'short' })}.` });
    const marksBefore = bestMarks(last.id);
    for (const m of bestMarks()) {
      const old = marksBefore.find((x) => x.d === m.d);
      if (m.best?.id === last.id && old?.best) out.push({ icon: '🏆', tone: 'pr', text: `¡Nuevo récord en ${m.label}: ${fmtDur(m.time)} (antes ${fmtDur(old.time)})!` });
    }
    // Ritmo en rodajes
    const easy = rs.filter((r) => r.type === 'rodaje' && pace(r));
    if (easy.length >= 6) {
      const recent = easy.slice(0, 3).reduce((s, r) => s + pace(r), 0) / 3;
      const older = easy.slice(3, 6).reduce((s, r) => s + pace(r), 0) / 3;
      if (recent < older - 5) out.push({ icon: '✅', tone: 'good', text: `Tus rodajes van más rápidos: ${fmtPace(recent)} de media, frente a ${fmtPace(older)} antes.` });
    }
    // Todo rápido
    const last5 = rs.slice(0, 5);
    if (last5.length === 5 && last5.every((r) => ['series', 'tempo', 'competicion'].includes(r.type))) {
      out.push({ icon: '🐢', tone: 'warn', text: 'Tus últimas 5 salidas han sido intensas. Mete rodajes suaves: la mayoría de los km deberían ser cómodos.' });
    }
  }
  if (last.feeling && last.feeling <= 2) out.push({ icon: '😮‍💨', tone: 'info', text: 'La última salida te costó. Prioriza dormir bien y haz la siguiente suave.' });

  // Zapatillas
  for (const s of shoes().filter((x) => !x.retired)) {
    const km = shoeKm(s.id), lim = s.limitKm || 700;
    if (km >= lim) out.push({ icon: '👟', tone: 'warn', text: `Las ${s.name} llevan ${f1(km)} km (límite ${lim}). Toca cambiarlas.` });
    else if (km >= lim * 0.85) out.push({ icon: '👟', tone: 'info', text: `Las ${s.name} van por ${f1(km)} de ${lim} km. Ve pensando en unas nuevas.` });
  }

  const order = { pr: 0, warn: 1, good: 2, info: 3 };
  return out.sort((x, y) => order[x.tone] - order[y.tone]);
}

export function runClaudeSummary(days = 28) {
  const since = Date.now() - days * 86400000;
  const rs = runs().filter((r) => new Date(r.date).getTime() >= since).reverse();
  const L = [];
  L.push(`Eres mi entrenador de running. Analiza mis salidas de los últimos ${days} días y dime qué hago bien, qué hago mal y cómo debería planificar las próximas semanas (volumen, intensidades, descanso). Sé concreto.`);
  L.push('', `## Salidas (${rs.length})`);
  for (const r of rs) {
    const sh = r.shoeId ? get(r.shoeId)?.name : null;
    L.push(`- ${fmtDate(r.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${typeInfo(r.type)[1]} · ${fmtKm(r.distanceKm)} en ${fmtDur(r.durationSec)} (${fmtPace(pace(r))})${r.elevation ? ` · +${r.elevation} m` : ''}${r.avgHr ? ` · ${r.avgHr} ppm` : ''}${r.feeling ? ` · sensaciones ${r.feeling}/5` : ''}${sh ? ` · ${sh}` : ''}${r.notes ? ` · "${r.notes}"` : ''}`);
  }
  L.push('', '## Km por semana (últimas 8)');
  weeklyKm(8).forEach((w) => L.push(`- Semana del ${w.start.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}: ${fmtKm(w.km, 1)} (${w.runs} salidas)`));
  const marks = bestMarks().filter((m) => m.best);
  if (marks.length) { L.push('', '## Mejores marcas'); marks.forEach((m) => L.push(`- ${m.label}: ${fmtDur(m.time)} (${fmtPace(m.time / m.d)})${m.manual ? ' (marca anterior a la app)' : ''}`)); }
  const tips = runInsights().map((i) => `- ${i.text}`);
  if (tips.length) L.push('', '## Avisos de mi app', ...tips);
  return L.join('\n');
}

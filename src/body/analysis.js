// Análisis combinado: peso + medidas + fuerza (reglas, sin coste)
import { get } from '../store.js';
import { finishedWorkouts, exerciseHistory, weeklySummary } from '../gym/stats.js';
import { fmtDate } from '../ui.js';
import { bodyProfile } from './views.js';

const DAY = 86400000;
const f1 = (n, d = 1) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: d });
const sg = (n, d = 1) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${f1(Math.abs(n), d)}`;

/** Tendencia de peso (media de los 3 registros más cercanos) en una fecha */
function trendAt(ws, ts) {
  const before = ws.filter((x) => new Date(x.date).getTime() <= ts).slice(-3);
  return before.length ? before.reduce((a, x) => a + x.kg, 0) / before.length : null;
}

/** Cambio medio de fuerza (%) en tus ejercicios principales entre ~hace N semanas y ahora */
export function strengthChange(weeks = 8) {
  const count = {};
  finishedWorkouts().slice(0, 50).forEach((w) => w.entries.forEach((e) => { count[e.exerciseId] = (count[e.exerciseId] || 0) + 1; }));
  const rows = [];
  for (const id of Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 6)) {
    const ex = get(id); if (!ex || ex.type === 'time') continue;
    const h = exerciseHistory(id).filter((x) => x.bestE1rm > 0);
    if (h.length < 2) continue;
    const last = h.at(-1);
    const ref = [...h].reverse().find((x) => new Date(last.date) - new Date(x.date) >= (weeks - 2) * 7 * DAY) || h[0];
    if (ref === last) continue;
    const now = Math.max(...h.slice(-2).map((x) => x.bestE1rm));
    rows.push({ name: ex.name, pct: (now / ref.bestE1rm - 1) * 100, from: ref.bestE1rm, to: now });
  }
  if (!rows.length) return null;
  return { pct: rows.reduce((a, r) => a + r.pct, 0) / rows.length, rows };
}

/** Devuelve { items: [{icon, tone, title, text}], ctx } */
export function bodyAnalysis(ws) {
  const items = [];
  if (ws.length < 2) {
    items.push({ icon: '⏳', tone: 'info', title: 'Faltan datos', text: 'Con 2-3 semanas de pesajes (y entrenos terminados) podré decirte si estás ganando músculo, grasa o fuerza.' });
    return { items };
  }
  const last = ws.at(-1);
  const now = new Date(last.date).getTime();
  const span = Math.min(56, Math.round((now - new Date(ws[0].date)) / DAY));
  if (span < 10) {
    items.push({ icon: '⏳', tone: 'info', title: 'Aún es pronto', text: `Tienes ${span} días de datos. A partir de unas 2 semanas el análisis es más fiable (el peso varía 1-2 kg de un día a otro por agua).` });
  }
  const wNow = trendAt(ws, now), wRef = trendAt(ws, now - span * DAY) ?? ws[0].kg;
  const dW = wNow - wRef;
  const weeks = Math.max(1, span / 7);
  const perWeek = dW / weeks;
  const pctWeek = (perWeek / wNow) * 100;
  const st = strengthChange(Math.max(4, Math.round(weeks)));
  const waists = ws.filter((x) => x.waist);
  const dWaist = waists.length >= 2 && new Date(waists.at(-1).date) - new Date(waists[0].date) > 10 * DAY ? waists.at(-1).waist - waists[0].waist : null;
  const sessions = weeklySummary(Math.max(1, Math.round(weeks))).reduce((a, w) => a + w.sessions, 0) / Math.max(1, Math.round(weeks));

  const up = dW > 0.5, down = dW < -0.5, flat = !up && !down;
  const sUp = st && st.pct > 2, sDown = st && st.pct < -3;
  const waistUp = dWaist != null && dWaist > 1, waistDown = dWaist != null && dWaist < -1;

  // Resumen del periodo
  items.push({ icon: '📅', tone: 'info', title: `Últimas ${Math.round(weeks)} semanas`,
    text: `Peso ${sg(dW)} kg (${sg(perWeek, 2)} kg/sem)${dWaist != null ? ` · cintura ${sg(dWaist)} cm` : ''}${st ? ` · fuerza ${sg(st.pct, 0)} %` : ''}${sessions ? ` · ${f1(sessions)} entrenos/sem` : ''}.` });

  // Lectura combinada
  if (up && sUp && !waistUp) items.push({ icon: '💪', tone: 'good', title: 'Todo apunta a ganancia muscular', text: `Subes de peso, tu fuerza sube un ${f1(st.pct, 0)} %${dWaist != null ? ' y la cintura apenas cambia' : ''}. Es lo que suele verse cuando ganas músculo sin acumular mucha grasa.` });
  else if (up && sUp && waistUp) items.push({ icon: '⚖️', tone: 'info', title: 'Ganas fuerza… y algo de cintura', text: `Tu fuerza sube (${sg(st.pct, 0)} %), pero la cintura también (${sg(dWaist)} cm). Probablemente estás ganando músculo y algo de grasa. Si quieres que sea más "limpio", sube de peso más despacio.` });
  else if (up && !sUp && waistUp) items.push({ icon: '⚠️', tone: 'warn', title: 'Sube el peso, sobre todo en cintura', text: 'El peso y la cintura suben pero la fuerza no acompaña. Suele indicar más grasa que músculo. Revisa constancia en el gimnasio y cuánto comes.' });
  else if (up && st && !sUp) items.push({ icon: '🤔', tone: 'info', title: 'Subes de peso pero no de fuerza', text: 'Si buscas ganar músculo, la fuerza debería ir subiendo. Revisa que estés progresando en cargas y entrenando con constancia.' });
  else if (down && st && !sDown) items.push({ icon: '🔥', tone: 'good', title: 'Bajas de peso sin perder fuerza', text: `Pierdes ${f1(Math.abs(dW))} kg manteniendo${sUp ? ' e incluso subiendo' : ''} tu fuerza${waistDown ? ' y bajando cintura' : ''}. Señal de que pierdes sobre todo grasa y conservas músculo.` });
  else if (down && sDown) items.push({ icon: '⚠️', tone: 'warn', title: 'Bajas de peso y pierdes fuerza', text: `Tu fuerza baja un ${f1(Math.abs(st.pct), 0)} %. Puede que estés bajando demasiado rápido o comiendo poca proteína; perder fuerza suele significar perder algo de músculo.` });
  else if (flat && sUp) items.push({ icon: '✅', tone: 'good', title: 'Más fuerte con el mismo peso', text: `Tu peso se mantiene y tu fuerza sube un ${f1(st.pct, 0)} %${waistDown ? ', y además baja la cintura (posible recomposición: menos grasa, más músculo)' : ''}. Muy buena señal.` });
  else if (flat && sDown) items.push({ icon: '📉', tone: 'warn', title: 'Peso estable pero fuerza bajando', text: 'Revisa descanso, sueño y constancia: con el mismo peso, la fuerza debería mantenerse o subir.' });
  else if (flat && st) items.push({ icon: '➡️', tone: 'info', title: 'Todo estable', text: 'Peso y fuerza se mantienen. Si buscas progresar, toca subir cargas poco a poco.' });
  else if (!st) items.push({ icon: '🏋️', tone: 'info', title: 'Falta la parte de fuerza', text: 'Termina algunos entrenos con pesos apuntados y podré decirte si los cambios de peso son músculo o grasa.' });

  // Cintura / altura
  const pr = bodyProfile();
  const lastWaist = waists.at(-1)?.waist;
  if (pr.height && lastWaist) {
    const r = lastWaist / pr.height;
    if (r >= 0.5) items.push({ icon: '📏', tone: 'warn', title: `Cintura/altura ${f1(r, 2)}`, text: 'Está por encima de 0,5, el umbral que se suele usar como referencia de grasa abdominal saludable. Merece la pena vigilar que la cintura no siga subiendo.' });
    else items.push({ icon: '📏', tone: 'good', title: `Cintura/altura ${f1(r, 2)}`, text: 'Por debajo de 0,5: dentro de lo que se considera saludable.' });
  }

  // Ritmo
  if (pctWeek < -1) items.push({ icon: '🐢', tone: 'warn', title: 'Ritmo de bajada rápido', text: `Bajas un ${f1(Math.abs(pctWeek))} % de tu peso por semana. Se suele recomendar no pasar del 0,5-1 % semanal para no perder músculo.` });
  if (pctWeek > 0.5) items.push({ icon: '🐢', tone: 'warn', title: 'Ritmo de subida rápido', text: `Subes un ${f1(pctWeek)} % de tu peso por semana. Para ganar músculo sin mucha grasa se suele recomendar en torno al 0,25-0,5 % semanal.` });
  if (st) {
    const best = [...st.rows].sort((a, b) => b.pct - a.pct)[0], worst = [...st.rows].sort((a, b) => a.pct - b.pct)[0];
    if (best.pct > 3) items.push({ icon: '🏆', tone: 'good', title: `Lo que más mejora: ${best.name}`, text: `1RM estimado de ${f1(best.from, 0)} a ${f1(best.to, 0)} kg (${sg(best.pct, 0)} %).` });
    if (worst !== best && worst.pct < -3) items.push({ icon: '🔎', tone: 'warn', title: `Revisa: ${worst.name}`, text: `Baja de ${f1(worst.from, 0)} a ${f1(worst.to, 0)} kg (${sg(worst.pct, 0)} %).` });
  }
  return { items, ctx: { dW, perWeek, dWaist, st, weeks, sessions } };
}

/** Resumen para pegar en Claude */
export function bodyClaudePrompt(ws) {
  const L = [];
  L.push('Eres mi entrenador personal y nutricionista deportivo. Analiza mi evolución de peso corporal, medidas y fuerza en el gimnasio. Dime si estoy ganando músculo, grasa o perdiendo, si el ritmo es adecuado y qué debería ajustar (entreno, cargas, descanso, alimentación en líneas generales).');
  const pr = bodyProfile();
  if (pr.height || pr.birthYear) L.push('', `Perfil: ${pr.height ? `${pr.height} cm` : ''}${pr.birthYear ? ` · ${new Date().getFullYear() - pr.birthYear} años` : ''} · entreno fuerza en gimnasio y salgo a correr`);
  L.push('', '## Pesajes');
  ws.slice(-20).forEach((x) => L.push(`- ${fmtDate(x.date, { day: 'numeric', month: 'short', year: 'numeric' })}: ${f1(x.kg)} kg${['waist', 'chest', 'arm', 'thigh'].some((k) => x[k]) ? ` · medidas (cm): ${[['waist', 'cintura'], ['chest', 'pecho'], ['arm', 'brazo'], ['thigh', 'muslo']].filter(([k]) => x[k]).map(([k, l]) => `${l} ${f1(x[k])}`).join(', ')}` : ''}`));
  const st = strengthChange(8);
  if (st) { L.push('', '## Fuerza (1RM estimado, últimas ~8 semanas)'); st.rows.forEach((r) => L.push(`- ${r.name}: ${f1(r.from, 0)} → ${f1(r.to, 0)} kg (${sg(r.pct, 0)} %)`)); }
  const wk = weeklySummary(8);
  L.push('', `## Entrenos por semana (últimas 8): ${wk.map((w) => w.sessions).join(', ')}`);
  const a = bodyAnalysis(ws).items.map((i) => `- ${i.title}: ${i.text}`);
  if (a.length) L.push('', '## Lectura automática de mi app', ...a);
  return L.join('\n');
}

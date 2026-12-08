// Peso corporal y medidas
import { get, put, remove, list, scopedId } from '../store.js';
import { esc, header, num, toast, confirmDialog, fmtDate, modal, copyText } from '../ui.js';
import { bodyAnalysis, bodyClaudePrompt } from './analysis.js';
import { lineChart, destroyCharts } from '../charts.js';
import { finishedWorkouts, exerciseHistory } from '../gym/stats.js';

const DAY = 86400000;
const MEAS = [['waist', 'Cintura'], ['chest', 'Pecho'], ['arm', 'Brazo'], ['thigh', 'Muslo']];
const f1 = (n, d = 1) => (n == null ? '–' : Number(n).toLocaleString('es-ES', { maximumFractionDigits: d }));
const sgn = (n, d = 1) => (n == null ? '–' : `${n > 0 ? '+' : n < 0 ? '−' : '±'}${f1(Math.abs(n), d)}`);
const inVal = (n) => (n == null ? '' : String(n).replace('.', ','));
let range = 90;

// Perfil (altura y edad), uno por usuario
const PROFILE_FN = () => scopedId(4);
export const bodyProfile = () => ({ height: null, birthYear: null, ...(get(PROFILE_FN()) || {}) });
const saveProfile = (p) => { const { id, ...rest } = p; put('bodyprofile', { id: PROFILE_FN(), ...rest }); };

export const weighIns = () => list('bodyweight').sort((a, b) => a.date.localeCompare(b.date));
export const latestWeight = () => weighIns().at(-1) || null;

/** Peso más cercano a una fecha (anterior o igual) */
function weightAt(ts) {
  const w = weighIns().filter((x) => new Date(x.date).getTime() <= ts);
  return w.at(-1) || null;
}
/** Media móvil de 7 registros para la línea de tendencia */
function trend(ws) { return ws.map((_, i) => { const s = ws.slice(Math.max(0, i - 6), i + 1); return Math.round((s.reduce((a, x) => a + x.kg, 0) / s.length) * 10) / 10; }); }

export function bodySummary() {
  const ws = weighIns();
  if (!ws.length) return null;
  const last = ws.at(-1);
  const now = new Date(last.date).getTime();
  const w7 = weightAt(now - 7 * DAY), w30 = weightAt(now - 30 * DAY);
  // Ritmo: pendiente de la tendencia en las últimas 4 semanas
  const recent = ws.filter((x) => now - new Date(x.date) <= 28 * DAY);
  let perWeek = null;
  if (recent.length >= 3) {
    const xs = recent.map((x) => (new Date(x.date) - new Date(recent[0].date)) / (7 * DAY)), ys = recent.map((x) => x.kg);
    const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
    const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
    if (den > 0) perWeek = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den;
  }
  return {
    last, count: ws.length,
    d7: w7 && w7.id !== last.id ? last.kg - w7.kg : null,
    d30: w30 && w30.id !== last.id ? last.kg - w30.kg : null,
    perWeek, min: Math.min(...ws.map((x) => x.kg)), max: Math.max(...ws.map((x) => x.kg)),
    daysSince: Math.floor((Date.now() - new Date(last.date)) / DAY)
  };
}

/** Fuerza relativa: mejor 1RM estimado / peso corporal, en tus ejercicios más hechos */
function relativeStrength(kg) {
  const count = {};
  finishedWorkouts().slice(0, 40).forEach((w) => w.entries.forEach((e) => { count[e.exerciseId] = (count[e.exerciseId] || 0) + 1; }));
  return Object.keys(count).sort((a, b) => count[b] - count[a]).map((id) => {
    const ex = get(id); const h = exerciseHistory(id);
    if (!ex || ex.type === 'time' || !h.length) return null;
    const best = Math.max(...h.map((x) => x.bestE1rm));
    return best > 0 ? { name: ex.name, best, ratio: best / kg } : null;
  }).filter(Boolean).slice(0, 5);
}

export function bodyView(root) {
  destroyCharts();
  const S = bodySummary();
  const ws = weighIns();
  const since = range ? Date.now() - range * DAY : 0;
  const shown = ws.filter((x) => new Date(x.date).getTime() >= since);
  const rel = S ? relativeStrength(S.last.kg) : [];
  const lastMeas = [...ws].reverse().find((x) => MEAS.some(([k]) => x[k]));
  root.innerHTML = `
    ${header('Peso corporal', { back: '#/train' })}
    <main class="page">
      ${S ? `
      <section class="card bw-card">
        <div class="row between"><div><div class="muted small">Peso actual · ${S.daysSince === 0 ? 'hoy' : S.daysSince === 1 ? 'ayer' : `hace ${S.daysSince} días`}</div><div class="big-v">${f1(S.last.kg)} kg</div></div>
          <div class="right small"><div>7 días: <b>${sgn(S.d7)} kg</b></div><div>30 días: <b>${sgn(S.d30)} kg</b></div>${S.perWeek != null ? `<div class="muted">Ritmo ${sgn(S.perWeek, 2)} kg/sem</div>` : ''}</div></div>
      </section>` : ''}
      ${profileCard(S)}
      <a class="btn primary full big" href="#/body/new">＋ Apuntar peso</a>
      ${S && S.daysSince >= 7 ? '<p class="muted small center">Hace más de una semana que no te pesas. Pesarte siempre en las mismas condiciones (por ejemplo, al levantarte) hace la gráfica más fiable.</p>' : ''}

      ${ws.length > 1 ? `
      <div class="seg">${[[30, '1 mes'], [90, '3 meses'], [365, '1 año'], [0, 'Todo']].map(([d, l]) => `<button class="${range === d ? 'on' : ''}" data-range="${d}">${l}</button>`).join('')}</div>
      <div class="card chart-card"><canvas data-c></canvas></div>
      <p class="muted small">La línea fina son tus pesajes; la gruesa, la tendencia (media de 7 registros), que filtra los vaivenes de agua y comidas.</p>
      <div class="stats-row">
        <div class="stat"><div class="stat-v">${f1(S.min)}</div><div class="stat-l">mínimo (kg)</div></div>
        <div class="stat"><div class="stat-v">${f1(S.max)}</div><div class="stat-l">máximo (kg)</div></div>
        <div class="stat"><div class="stat-v">${S.count}</div><div class="stat-l">registros</div></div>
      </div>` : !ws.length ? '<div class="empty">⚖️<p>Apunta tu peso para empezar a ver su evolución. Con una vez por semana es suficiente.</p></div>' : ''}

      ${ws.length ? `<h2 class="section">🧠 Análisis: peso + medidas + fuerza</h2>
      <div class="card">${bodyAnalysis(ws).items.map((t) => `<div class="tip ${t.tone}"><span class="tip-i">${t.icon}</span><span><b>${esc(t.title)}</b><br>${esc(t.text)}</span></div>`).join('')}</div>
      <button class="btn ghost full" data-claude>🤖 Pedir análisis completo a Claude</button>` : ''}

      ${rel.length ? `<h2 class="section">💪 Fuerza relativa</h2>
      <div class="card quick">${rel.map((r) => `<div class="quick-row"><span>${esc(r.name)} <span class="muted small">1RM ≈ ${f1(r.best, 0)} kg</span></span><b>${f1(r.ratio, 2)}× tu peso</b></div>`).join('')}</div>
      <p class="muted small">Cuántas veces tu peso corporal podrías levantar a una repetición (estimado). Sirve para comparar tu fuerza aunque cambie tu peso.</p>` : ''}

      ${lastMeas ? `<h2 class="section">📏 Últimas medidas (${fmtDate(lastMeas.date, { day: 'numeric', month: 'short' })})</h2>
      <div class="card quick">${MEAS.filter(([k]) => lastMeas[k]).map(([k, l]) => {
        const prev = [...ws].reverse().find((x) => x.id !== lastMeas.id && x[k] && x.date < lastMeas.date);
        return `<div class="quick-row"><span>${l}</span><span><b>${f1(lastMeas[k])} cm</b>${prev ? ` <span class="muted small">${sgn(lastMeas[k] - prev[k])}</span>` : ''}</span></div>`; }).join('')}</div>` : ''}

      ${ws.length ? `<h2 class="section">Registros</h2>
      ${[...ws].reverse().map((x, i, arr) => { const prev = arr[i + 1]; return `
        <a class="card tap list-card ${i >= 8 ? 'more-bw' : ''}" ${i >= 8 ? 'hidden' : ''} href="#/body/edit/${x.id}"><div class="grow"><b>${f1(x.kg)} kg</b> ${prev ? `<span class="muted small">${sgn(x.kg - prev.kg)}</span>` : ''}
          <div class="muted small">${fmtDate(x.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}${MEAS.some(([k]) => x[k]) ? ' · con medidas' : ''}${x.note ? ' · ' + esc(x.note) : ''}</div></div><span class="chev">›</span></a>`; }).join('')}` : ''}
      ${ws.length > 8 ? `<button class="btn ghost full" data-all>Ver todos (${ws.length})</button>` : ''}
      <a class="btn ghost full" href="#/goals">🎯 Ponerme un objetivo de peso</a>
    </main>`;
  root.querySelectorAll('[data-range]').forEach((b) => (b.onclick = () => { range = Number(b.dataset.range); bodyView(root); }));
  root.querySelector('[data-profile]')?.addEventListener('click', () => profileForm(() => bodyView(root)));
  root.querySelector('[data-claude]')?.addEventListener('click', () => {
    const text = bodyClaudePrompt(ws);
    modal(`<h2>Análisis con Claude</h2>
      <p class="muted small">Copia este resumen de tu peso, medidas y fuerza y pégalo en una conversación con Claude.</p>
      <textarea class="input mono" rows="10" readonly>${esc(text)}</textarea>
      <div class="row gap end"><button class="btn ghost" data-close>Cerrar</button><button class="btn primary" data-copy>Copiar resumen</button></div>`,
    (el, close) => {
      el.querySelector('[data-close]').onclick = close;
      el.querySelector('[data-copy]').onclick = async () => { const ok = await copyText(text); if (!ok) el.querySelector('textarea').select(); toast(ok ? 'Copiado. Pégalo en Claude 👍' : 'Selecciona el texto y cópialo'); };
    });
  });
  root.querySelector('[data-all]')?.addEventListener('click', (e) => { root.querySelectorAll('.more-bw').forEach((n) => (n.hidden = false)); e.currentTarget.remove(); });
  if (ws.length > 1 && shown.length) {
    const labels = shown.map((x) => fmtDate(x.date, { day: 'numeric', month: 'short' }));
    const tr = trend(ws).slice(ws.length - shown.length);
    const c = lineChart(root.querySelector('[data-c]'), labels, shown.map((x) => x.kg), { color: '#94a3b8', unit: ' kg', fill: false });
    c.data.datasets[0].borderWidth = 1; c.data.datasets[0].pointRadius = 2;
    c.data.datasets.push({ data: tr, borderColor: '#4ade80', borderWidth: 3, pointRadius: 0, tension: 0.35, fill: false });
    c.update();
  }
  return destroyCharts;
}

export function bodyForm(root, { id }) {
  const x = id ? get(id) : null;
  if (id && !x) { location.hash = '#/body'; return; }
  const last = latestWeight();
  const d = new Date(x?.date || Date.now()); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  root.innerHTML = `
    ${header(x ? 'Editar registro' : 'Apuntar peso', { back: '#/body' })}
    <main class="page">
      <label class="label">Fecha<input class="input" type="date" data-date value="${d.toISOString().slice(0, 10)}" /></label>
      <div class="stepper big-step">
        <button data-st="-0.1">−</button>
        <label><input inputmode="decimal" data-kg value="${inVal(x?.kg ?? last?.kg ?? '')}" placeholder="0,0" /><small>kg</small></label>
        <button data-st="0.1">+</button>
      </div>
      ${last && !x ? `<p class="muted small center">Último: ${f1(last.kg)} kg (${fmtDate(last.date, { day: 'numeric', month: 'short' })})</p>` : ''}
      <details class="card" ${x && MEAS.some(([k]) => x[k]) ? 'open' : ''}><summary>Medidas (opcional, en cm)</summary>
        <div class="row gap mt">${MEAS.slice(0, 2).map(([k, l]) => `<label class="mini">${l}<input class="input" inputmode="decimal" data-m="${k}" value="${inVal(x?.[k])}" /></label>`).join('')}</div>
        <div class="row gap">${MEAS.slice(2).map(([k, l]) => `<label class="mini">${l}<input class="input" inputmode="decimal" data-m="${k}" value="${inVal(x?.[k])}" /></label>`).join('')}</div>
      </details>
      <label class="label">Nota (opcional)<input class="input" data-note value="${esc(x?.note || '')}" placeholder="Ej: tras vacaciones" /></label>
      <div class="row gap mt">${x ? '<button class="btn danger" data-del>Borrar</button>' : ''}<button class="btn primary grow" data-save>Guardar</button></div>
    </main>`;
  const q = (s) => root.querySelector(s);
  root.querySelectorAll('[data-st]').forEach((b) => (b.onclick = () => { const v = (num(q('[data-kg]').value) || 0) + Number(b.dataset.st); q('[data-kg]').value = inVal(Math.round(v * 10) / 10); }));
  q('[data-save]').onclick = () => {
    const kg = num(q('[data-kg]').value);
    if (!kg || kg < 25 || kg > 300) return toast('Pon un peso válido');
    const date = q('[data-date]').value ? new Date(q('[data-date]').value + 'T08:00').toISOString() : new Date().toISOString();
    const data = { ...(x || {}), date, kg: Math.round(kg * 10) / 10, note: q('[data-note]').value.trim() };
    root.querySelectorAll('[data-m]').forEach((i) => { data[i.dataset.m] = num(i.value); });
    put('bodyweight', data);
    toast('Peso guardado ✅'); location.hash = '#/body';
  };
  q('[data-del]')?.addEventListener('click', async () => { if (await confirmDialog('¿Borrar este registro?')) { remove(x.id); location.hash = '#/body'; } });
}

function profileCard(S) {
  const p = bodyProfile();
  if (!p.height) return `<button class="card tap list-card" data-profile><span class="ind-i">📐</span><div class="grow"><b>Añade tu altura</b><div class="muted small">Para calcular cintura/altura e IMC</div></div><span class="chev">›</span></button>`;
  const h = p.height / 100;
  const kg = S?.last.kg;
  const bmi = kg ? kg / (h * h) : null;
  const waist = [...weighIns()].reverse().find((x) => x.waist)?.waist;
  const whtr = waist ? waist / p.height : null;
  const age = p.birthYear ? new Date().getFullYear() - p.birthYear : null;
  const whtrTxt = whtr == null ? '' : whtr < 0.4 ? 'muy bajo' : whtr < 0.5 ? 'saludable' : whtr < 0.6 ? 'algo elevado' : 'elevado';
  return `<button class="card tap prof" data-profile>
    <div class="row between"><span class="muted small">📐 ${String(p.height).replace('.', ',')} cm${age ? ` · ${age} años` : ''}</span><span class="muted small">editar ›</span></div>
    <div class="prof-grid">
      <div><div class="muted small">Cintura / altura</div><b class="${whtr != null && whtr >= 0.5 ? 'warn-c' : 'up-c'}">${whtr != null ? f1(whtr, 2) : '–'}</b><div class="muted small">${whtr != null ? whtrTxt + ' (ideal < 0,5)' : 'apunta tu cintura'}</div></div>
      <div><div class="muted small">IMC</div><b>${bmi ? f1(bmi) : '–'}</b><div class="muted small">orientativo*</div></div>
    </div>
    <div class="muted small">*El IMC no distingue músculo de grasa: si entrenas fuerza puede salir alto sin tener exceso de grasa. La relación cintura/altura es más fiable para ti.</div>
  </button>`;
}

function profileForm(done) {
  const p = bodyProfile();
  modal(`<h2>Tu perfil</h2>
    <div class="row gap">
      <label class="mini">Altura (cm)<input class="input" inputmode="decimal" data-h value="${inVal(p.height)}" placeholder="Ej: 178" /></label>
      <label class="mini">Año de nacimiento (opcional)<input class="input" inputmode="numeric" data-y value="${p.birthYear ?? ''}" placeholder="Ej: 2001" /></label>
    </div>
    <div class="row gap end"><button class="btn ghost" data-c>Cancelar</button><button class="btn primary" data-s>Guardar</button></div>`,
  (el, close) => {
    el.querySelector('[data-c]').onclick = close;
    el.querySelector('[data-s]').onclick = () => {
      const h = num(el.querySelector('[data-h]').value), y = num(el.querySelector('[data-y]').value);
      if (!h || h < 100 || h > 250) return toast('Pon tu altura en cm');
      saveProfile({ ...p, height: h, birthYear: y && y > 1900 && y < 2030 ? Math.round(y) : null });
      close(); done();
    };
  });
}

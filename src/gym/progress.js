// Historial y progreso con gráficas
import { get } from '../store.js';
import { esc, header, fmtDate, fmtDuration, fmtKg, sparkline } from '../ui.js';
import { activeWorkout, finishedWorkouts, workoutVolume, exerciseHistory, records, exercises, setsSummary, exerciseTrend, currentStatus, recommend } from './stats.js';
import { gymTabs, routines } from './home.js';
import { exerciseForm } from './picker.js';
import { lineChart, barChart, destroyCharts } from '../charts.js';
import { insights } from './coach.js';

export function historyView(root) {
  const ws = finishedWorkouts();
  const byMonth = {};
  ws.forEach((w) => { const k = fmtDate(w.startedAt, { month: 'long', year: 'numeric' }); (byMonth[k] ||= []).push(w); });
  root.innerHTML = `
    ${header('Historial', { back: '#/gym' })}
    <main class="page">
      ${ws.length ? Object.entries(byMonth).map(([m, list]) => `
        <h2 class="section cap">${esc(m)} · ${list.length} entrenos</h2>
        ${list.map((w) => { const { volume, sets } = workoutVolume(w); return `
          <a class="card tap list-card" href="#/gym/session/${w.id}">
            <div class="date-badge"><b>${new Date(w.startedAt).getDate()}</b><span>${fmtDate(w.startedAt, { weekday: 'short' })}</span></div>
            <div class="grow"><b>${esc(w.name || 'Entreno')}</b>
              <div class="muted small">${w.entries.length} ejercicios · ${sets} series · ${Math.round(volume).toLocaleString('es-ES')} kg${w.endedAt ? ' · ' + fmtDuration(new Date(w.endedAt) - new Date(w.startedAt)) : ''}</div></div>
            <span class="chev">›</span></a>`; }).join('')}`).join('')
      : `<div class="empty">🗓️<p>Aquí aparecerán tus entrenos terminados.</p></div>`}
    </main>
    ${gymTabs('history')}`;
}

export function progressView(root) {
  destroyCharts();
  const trained = new Set();
  finishedWorkouts().forEach((w) => w.entries.forEach((e) => trained.add(e.exerciseId)));
  const trends = {};
  trained.forEach((id) => { const t = exerciseTrend(id); if (t) trends[id] = t; });
  const all = Object.values(trends);
  const up = all.filter((t) => t.status === 'up' && t.daysAgo < 45).length;
  const stalled = all.filter((t) => t.status === 'stalled').length;
  const prs = all.filter((t) => t.recentPR).sort((a, b) => b.recentPR.date.localeCompare(a.recentPR.date));

  // Agrupar por tus grupos (también ejercicios sin entrenos); lo demás va a "Otros"
  const placed = new Set();
  const sections = routines().map((r) => {
    const items = (r.items || []).filter((it) => get(it.exerciseId) && !placed.has(it.exerciseId)).map((it) => { placed.add(it.exerciseId); return trends[it.exerciseId] || { empty: true, ex: get(it.exerciseId) }; });
    return { name: r.name, items };
  }).filter((sct) => sct.items.length);
  const others = all.filter((t) => !placed.has(t.ex.id));
  if (others.length) sections.push({ name: 'Otros ejercicios', items: others });
  const active = activeWorkout();

  root.innerHTML = `
    ${header('Progreso', { back: '#/gym' })}
    <main class="page">
      ${active ? `<a class="card banner" href="#/gym/workout/${active.id}"><div><b>Tienes un entreno sin terminar</b><div class="muted small">${esc(active.name)} · cuenta para el progreso cuando pulses "Terminar entreno"</div></div><span class="chev">Abrir ›</span></a>` : ''}
      ${all.length || sections.length ? `
      ${all.length ? `<div class="stats-row">
        <div class="stat"><div class="stat-v up-c">${up}</div><div class="stat-l">ejercicios mejorando</div></div>
        <div class="stat"><div class="stat-v warn-c">${stalled}</div><div class="stat-l">estancados</div></div>
        <div class="stat"><div class="stat-v pr-c">${prs.length}</div><div class="stat-l">récords en 30 días</div></div>
      </div>` : '<p class="muted small">Todavía no hay entrenos terminados. Aquí tienes tus ejercicios: en cuanto termines un entreno empezarás a ver su evolución.</p>'}
      ${prs.length ? `<h2 class="section">🏆 Récords recientes</h2><div class="card">
        ${prs.slice(0, 6).map((t) => `<a class="pr-row" href="#/gym/exercise/${t.ex.id}"><span>${esc(t.ex.name)}</span><b>${fmtVal(t, t.isTime ? t.recentPR.maxSecs : t.recentPR.topWeight || t.recentPR.maxReps)}</b><span class="muted small">${fmtDate(t.recentPR.date, { day: 'numeric', month: 'short' })}</span></a>`).join('')}
      </div>` : ''}
      ${sections.map((sct) => `
        <h2 class="section">${esc(sct.name)}</h2>
        <div class="card prog-list">${sct.items.map((t) => (t.empty ? emptyRow(t.ex) : progRow(t))).join('')}</div>`).join('')}
      <p class="muted small">La flecha compara tu peso de ahora con el de hace unas 4 semanas. Toca un ejercicio para ver su evolución completa.</p>
      ` : '<div class="empty">📈<p>Crea tus grupos de ejercicios en "Mi semana" y registra tus entrenos: aquí verás cómo evoluciona cada ejercicio, si subes, si estás estancado y tus récords.</p></div>'}
    </main>
    ${gymTabs('progress')}`;
}

const fmtVal = (t, v) => (v == null ? '–' : t.unit === 'kg' ? fmtKg(v) : t.unit === 's' ? `${v} s` : `${v} reps`);

function trendBadge(t) {
  const sign = t.delta > 0 ? '+' : '';
  return {
    up: `<span class="tr up">▲ ${sign}${fmtVal(t, Math.round(t.delta * 100) / 100)} <small>en ${t.weeks} sem</small></span>`,
    down: `<span class="tr down">▼ ${fmtVal(t, Math.round(t.delta * 100) / 100)} <small>en ${t.weeks} sem</small></span>`,
    stalled: '<span class="tr warn">⚠ Estancado</span>',
    flat: '<span class="tr flat">= Sin cambios</span>',
    new: '<span class="tr flat">1ª sesión</span>'
  }[t.status];
}

function emptyRow(ex) {
  const st = currentStatus(ex.id);
  return `<a class="prog-row" href="#/gym/exercise/${ex.id}">
    <div class="grow"><b>${esc(ex.name)}</b><div class="muted small">Sin entrenos todavía</div></div>
    <div class="prog-right"><div class="prog-cur">${ex.type !== 'time' && st.current != null ? fmtKg(st.current) : '–'}</div>${st.current != null ? '<span class="muted small">peso actual</span>' : ''}</div>
  </a>`;
}

function progRow(t) {
  const badge = trendBadge(t);
  const color = t.status === 'up' ? '#4ade80' : t.status === 'down' ? '#f87171' : t.status === 'stalled' ? '#fbbf24' : '#8b95a5';
  return `<a class="prog-row" href="#/gym/exercise/${t.ex.id}">
    <div class="grow"><b>${esc(t.ex.name)}</b>
      <div class="small">${badge}</div>
      <div class="muted small">Récord ${fmtVal(t, t.best)} · hace ${t.daysAgo === 0 ? 'hoy' : t.daysAgo + ' d'}</div></div>
    <div class="prog-right"><div class="prog-cur">${fmtVal(t, t.cur)}</div>${sparkline(t.series, { color })}</div>
  </a>`;
}

export function exerciseView(root, { id }) {
  destroyCharts();
  const ex = get(id);
  if (!ex) { location.hash = '#/gym/exercises'; return; }
  const h = exerciseHistory(id);
  const t = exerciseTrend(id);
  const isTime = ex.type === 'time';
  const rec = h.length ? recommend(id) : null;
  const st = currentStatus(id);
  const labels = h.map((x) => fmtDate(x.date, { day: 'numeric', month: 'short' }));
  const usesWeight = h.some((x) => x.topWeight > 0);
  root.innerHTML = `
    ${header(ex.name, { back: '#/gym/progress', right: '<button class="icon-btn" data-edit aria-label="Editar">✎</button>' })}
    <main class="page">
      <p class="muted">${esc(ex.group)}${ex.notes ? ' · 📝 ' + esc(ex.notes) : ''}</p>
      ${t ? `
        <div class="card ex-status">
          <div class="row between"><div><div class="muted small">Ahora mismo</div><div class="big-v">${fmtVal(t, t.cur)}</div></div>
            <div class="right">${trendBadge(t)}<div class="muted small">Récord ${fmtVal(t, t.best)}</div></div></div>
          <div class="small muted">Último entreno (${fmtDate(t.last.date, { day: 'numeric', month: 'short' })}): ${esc(setsSummary(t.last.sets, ex.type))}</div>
        </div>
        ${rec ? `<div class="rec ${rec.kind}"><div class="rec-t">${rec.icon} Próximo entreno: ${esc(rec.title)}</div><div class="small">${esc(rec.detail)}</div></div>` : ''}
        ${h.length > 1 ? `
          <h2 class="section">${isTime ? 'Tiempo por sesión (s)' : usesWeight ? 'Peso por sesión (kg)' : 'Repeticiones por sesión'}</h2>
          <div class="card chart-card"><canvas data-c1></canvas></div>
          ${!isTime && usesWeight ? `<h2 class="section">Fuerza estimada (1RM, kg)</h2><div class="card chart-card"><canvas data-c2></canvas></div>
          <p class="muted small">Tiene en cuenta peso y repeticiones a la vez: si haces más reps con el mismo peso, también sube. Es el peso que podrías levantar a 1 repetición (fórmula de Epley).</p>` : ''}` : '<p class="muted">Con una sesión más verás aquí la gráfica de tu evolución.</p>'}
        <h2 class="section">Todas las sesiones</h2>
        ${[...h].reverse().map((x) => `<a class="card tap list-card" href="#/gym/session/${x.workoutId}"><div><b>${fmtDate(x.date)}</b><div class="small">${esc(setsSummary(x.sets, ex.type))}</div></div><span class="chev">›</span></a>`).join('')}
      ` : `<div class="empty">📈<p>Aún no has registrado este ejercicio.${st.current != null ? `<br>Peso actual apuntado: ${fmtKg(st.current)}` : ''}</p></div>`}
    </main>`;
  root.querySelector('[data-edit]').onclick = async () => { if (await exerciseForm(ex)) exerciseView(root, { id }); };
  if (h.length > 1) {
    if (isTime) lineChart(root.querySelector('[data-c1]'), labels, h.map((x) => x.maxSecs), { unit: ' s' });
    else if (!usesWeight) lineChart(root.querySelector('[data-c1]'), labels, h.map((x) => x.maxReps), { unit: ' reps' });
    else {
      lineChart(root.querySelector('[data-c1]'), labels, h.map((x) => x.topWeight), { unit: ' kg' });
      lineChart(root.querySelector('[data-c2]'), labels, h.map((x) => Math.round(x.bestE1rm * 10) / 10), { color: '#fbbf24', unit: ' kg' });
    }
  }
  return destroyCharts;
}

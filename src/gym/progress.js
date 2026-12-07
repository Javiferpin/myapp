// Historial y progreso con gráficas
import { get } from '../store.js';
import { esc, header, fmtDate, fmtDuration, fmtKg } from '../ui.js';
import { finishedWorkouts, workoutVolume, exerciseHistory, records, weeklySummary, setsByGroup, exercises, setsSummary } from './stats.js';
import { gymTabs } from './home.js';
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
  const weeks = weeklySummary(12);
  const labels = weeks.map((w) => w.start.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }));
  const groups = setsByGroup(28);
  const trained = new Set();
  finishedWorkouts().forEach((w) => w.entries.forEach((e) => trained.add(e.exerciseId)));
  const exList = exercises().filter((e) => trained.has(e.id));
  const tips = insights();
  root.innerHTML = `
    ${header('Progreso', { back: '#/gym' })}
    <main class="page">
      <h2 class="section">Entrenos por semana</h2>
      <div class="card chart-card"><canvas data-c1></canvas></div>
      <h2 class="section">Volumen semanal (kg)</h2>
      <div class="card chart-card"><canvas data-c2></canvas></div>
      <h2 class="section">Series por grupo (últimos 28 días)</h2>
      <div class="card">
        ${Object.keys(groups).length ? Object.entries(groups).sort((a, b) => b[1] - a[1]).map(([g, n]) => {
          const max = Math.max(...Object.values(groups));
          return `<div class="hbar"><span>${esc(g)}</span><div class="hbar-track"><div class="hbar-fill" style="width:${(n / max) * 100}%"></div></div><b>${n}</b></div>`; }).join('')
        : '<p class="muted">Sin datos todavía.</p>'}
      </div>
      <h2 class="section">Ejercicios</h2>
      ${exList.length ? exList.map((e) => { const r = records(e.id); return `
        <a class="card tap list-card" href="#/gym/exercise/${e.id}">
          <div><b>${esc(e.name)}</b><div class="muted small">${e.type === 'time' ? `Récord ${r.maxSecs.maxSecs}s` : `Récord ${fmtKg(r.topWeight.topWeight)} · 1RM ≈ ${fmtKg(Math.round(r.bestE1rm.bestE1rm))}`}</div></div>
          <span class="chev">›</span></a>`; }).join('') : '<p class="muted">Registra entrenos para ver tu progreso por ejercicio.</p>'}
      <h2 class="section">Todos los avisos del entrenador</h2>
      <div class="card">${tips.map((t) => `<div class="tip ${t.tone}"><span class="tip-i">${t.icon}</span><span>${esc(t.text)}</span></div>`).join('')}</div>
    </main>
    ${gymTabs('progress')}`;
  lineChart(root.querySelector('[data-c1]'), labels, weeks.map((w) => w.sessions), { color: '#4ade80', unit: ' sesiones' });
  barChart(root.querySelector('[data-c2]'), labels, weeks.map((w) => Math.round(w.volume)), { color: '#60a5fa', unit: ' kg' });
  return destroyCharts;
}

export function exerciseView(root, { id }) {
  destroyCharts();
  const ex = get(id);
  if (!ex) { location.hash = '#/gym/exercises'; return; }
  const h = exerciseHistory(id);
  const r = records(id);
  const isTime = ex.type === 'time';
  const labels = h.map((x) => fmtDate(x.date, { day: 'numeric', month: 'short' }));
  root.innerHTML = `
    ${header(ex.name, { back: '#/gym/progress', right: '<button class="icon-btn" data-edit aria-label="Editar">✎</button>' })}
    <main class="page">
      <p class="muted">${esc(ex.group)}${ex.notes ? ' · 📝 ' + esc(ex.notes) : ''}</p>
      ${r ? `
        <div class="stats-row">
          ${isTime ? `<div class="stat"><div class="stat-v">${r.maxSecs.maxSecs}s</div><div class="stat-l">mejor tiempo</div></div>` : `
          <div class="stat"><div class="stat-v">${fmtKg(r.topWeight.topWeight)}</div><div class="stat-l">peso máximo</div></div>
          <div class="stat"><div class="stat-v">${fmtKg(Math.round(r.bestE1rm.bestE1rm * 10) / 10)}</div><div class="stat-l">1RM estimado</div></div>`}
          <div class="stat"><div class="stat-v">${r.sessions}</div><div class="stat-l">sesiones</div></div>
        </div>
        ${h.length > 1 ? `
          <h2 class="section">${isTime ? 'Tiempo máximo (s)' : 'Fuerza estimada (1RM, kg)'}</h2>
          <div class="card chart-card"><canvas data-c1></canvas></div>
          ${!isTime ? `<h2 class="section">Peso máximo por sesión (kg)</h2><div class="card chart-card"><canvas data-c2></canvas></div>
          <h2 class="section">Volumen por sesión (kg)</h2><div class="card chart-card"><canvas data-c3></canvas></div>` : ''}` : '<p class="muted">Con una sesión más verás aquí tus gráficas de progreso.</p>'}
        <h2 class="section">Historial</h2>
        ${[...h].reverse().map((x) => `<a class="card tap list-card" href="#/gym/session/${x.workoutId}"><div><b>${fmtDate(x.date)}</b><div class="small">${esc(setsSummary(x.sets, ex.type))}</div></div><span class="chev">›</span></a>`).join('')}
      ` : '<div class="empty">📈<p>Aún no has registrado este ejercicio.</p></div>'}
      <p class="muted small mt">El 1RM estimado es el peso que podrías levantar a 1 repetición, calculado a partir de tus series (fórmula de Epley). Sirve para comparar sesiones con distintas repeticiones.</p>
    </main>`;
  root.querySelector('[data-edit]').onclick = async () => { if (await exerciseForm(ex)) exerciseView(root, { id }); };
  if (h.length > 1) {
    if (isTime) lineChart(root.querySelector('[data-c1]'), labels, h.map((x) => x.maxSecs), { unit: ' s' });
    else {
      lineChart(root.querySelector('[data-c1]'), labels, h.map((x) => Math.round(x.bestE1rm * 10) / 10), { unit: ' kg' });
      lineChart(root.querySelector('[data-c2]'), labels, h.map((x) => x.topWeight), { color: '#fbbf24', unit: ' kg' });
      barChart(root.querySelector('[data-c3]'), labels, h.map((x) => Math.round(x.volume)), { unit: ' kg' });
    }
  }
  return destroyCharts;
}

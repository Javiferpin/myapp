// Pantallas principales del gimnasio: inicio, rutinas, ejercicios
import { list, get, put, remove } from '../store.js';
import { esc, header, fmtDate, fmtDuration, confirmDialog, toast, num, copyText, modal } from '../ui.js';
import { activeWorkout, finishedWorkouts, exercises, exerciseName, suggestion, lastPerformance, weeklySummary, records } from './stats.js';
import { insights, claudeSummary } from './coach.js';
import { pickExercise, exerciseForm } from './picker.js';
import { GROUPS } from './seed.js';

export const gymTabs = (active) => `
  <nav class="tabbar">
    ${[['#/gym', '🏋️', 'Entrenar', 'train'], ['#/gym/routines', '📋', 'Rutinas', 'routines'], ['#/gym/history', '🗓️', 'Historial', 'history'], ['#/gym/progress', '📈', 'Progreso', 'progress'], ['#/gym/exercises', '💪', 'Ejercicios', 'exercises']]
      .map(([href, ic, label, key]) => `<a href="${href}" class="${active === key ? 'active' : ''}"><span>${ic}</span>${label}</a>`).join('')}
  </nav>`;

export const routines = () => list('routine').sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, 'es'));

export function startWorkout(routineId) {
  const current = activeWorkout();
  if (current) { location.hash = `#/gym/workout/${current.id}`; return; }
  const r = routineId ? get(routineId) : null;
  const entries = (r?.items || []).filter((it) => get(it.exerciseId)).map((it) => buildEntry(it.exerciseId, it));
  const id = put('workout', { name: r?.name || 'Entreno libre', routineId: r?.id || null, startedAt: new Date().toISOString(), endedAt: null, entries, notes: '' });
  location.hash = `#/gym/workout/${id}`;
}

export function buildEntry(exerciseId, it = {}) {
  const sets = Math.max(1, it.sets || 3);
  const sug = suggestion(exerciseId, it.reps);
  const last = lastPerformance(exerciseId);
  const w = sug?.weight ?? last?.topWeight ?? null;
  return {
    exerciseId, targetReps: it.reps || null, rest: it.rest || 90, note: '',
    sets: Array.from({ length: sets }, (_, i) => ({ weight: w || null, reps: null, secs: null, done: false, prevReps: last?.sets[i]?.reps ?? null }))
  };
}

// ---------- INICIO GIMNASIO ----------
export function gymHome(root) {
  const act = activeWorkout();
  const rs = routines();
  const ws = finishedWorkouts();
  const week = weeklySummary(1)[0];
  const tips = insights();
  root.innerHTML = `
    ${header('Entrenador', { back: '#/' })}
    <main class="page">
      ${act ? `<a class="card banner" href="#/gym/workout/${act.id}"><div><b>Entreno en curso</b><div class="muted">${esc(act.name)} · empezado ${fmtDate(act.startedAt, { hour: '2-digit', minute: '2-digit' })}</div></div><span class="chev">Continuar ›</span></a>` : ''}

      <div class="stats-row">
        <div class="stat"><div class="stat-v">${week.sessions}</div><div class="stat-l">sesiones esta semana</div></div>
        <div class="stat"><div class="stat-v">${ws[0] ? Math.floor((Date.now() - new Date(ws[0].startedAt)) / 86400000) : '–'}</div><div class="stat-l">días desde el último</div></div>
        <div class="stat"><div class="stat-v">${ws.length}</div><div class="stat-l">entrenos totales</div></div>
      </div>

      <h2 class="section">Empezar entreno</h2>
      <div class="grid2">
        ${rs.map((r) => `<button class="card tap routine-card" data-start="${r.id}"><b>${esc(r.name)}</b><span class="muted">${(r.items || []).length} ejercicios</span></button>`).join('')}
        <button class="card tap routine-card free" data-start=""><b>＋ Entreno libre</b><span class="muted">sin rutina</span></button>
      </div>
      ${!rs.length ? `<p class="muted small">Consejo: crea tus rutinas en la pestaña <a href="#/gym/routines">Rutinas</a> para empezar con un toque.</p>` : ''}

      <h2 class="section">Tu entrenador dice</h2>
      <div class="card">
        ${tips.slice(0, 6).map((t) => `<div class="tip ${t.tone}"><span class="tip-i">${t.icon}</span><span>${esc(t.text)}</span></div>`).join('')}
      </div>
      <button class="btn ghost full" data-claude>🤖 Pedir análisis a Claude</button>
    </main>
    ${gymTabs('train')}`;

  root.querySelectorAll('[data-start]').forEach((b) => (b.onclick = () => startWorkout(b.dataset.start || null)));
  root.querySelector('[data-claude]').onclick = () => claudeModal();
}

export function claudeModal() {
  const text = claudeSummary(28);
  modal(`
    <h2>Análisis con Claude</h2>
    <p class="muted small">He preparado un resumen de tus últimas 4 semanas. Cópialo y pégalo en una conversación con Claude para que lo analice como entrenador (gratis con tu suscripción).</p>
    <textarea class="input mono" rows="10" readonly>${esc(text)}</textarea>
    <div class="row gap end"><button class="btn ghost" data-close>Cerrar</button><button class="btn primary" data-copy>Copiar resumen</button></div>`,
  (el, close) => {
    el.querySelector('[data-close]').onclick = close;
    el.querySelector('[data-copy]').onclick = async () => {
      const ok = await copyText(text);
      if (!ok) { el.querySelector('textarea').select(); }
      toast(ok ? 'Copiado. Pégalo en Claude 👍' : 'Selecciona el texto y cópialo');
    };
  });
}

// ---------- RUTINAS ----------
export function routinesView(root) {
  const rs = routines();
  root.innerHTML = `
    ${header('Rutinas', { back: '#/gym', right: '<button class="icon-btn" data-new aria-label="Nueva">＋</button>' })}
    <main class="page">
      ${rs.length ? rs.map((r) => `
        <a class="card tap list-card" href="#/gym/routine/${r.id}">
          <div><b>${esc(r.name)}</b>
          <div class="muted small">${(r.items || []).map((it) => esc(exerciseName(it.exerciseId))).join(' · ') || 'Sin ejercicios'}</div></div>
          <span class="chev">›</span>
        </a>`).join('') : `<div class="empty">📋<p>Aún no tienes rutinas.<br>Crea una con tus ejercicios, series y repeticiones.</p></div>`}
      <button class="btn primary full" data-new>＋ Nueva rutina</button>
    </main>
    ${gymTabs('routines')}`;
  root.querySelectorAll('[data-new]').forEach((b) => (b.onclick = () => {
    const id = put('routine', { name: 'Nueva rutina', items: [], order: rs.length });
    location.hash = `#/gym/routine/${id}`;
  }));
}

export function routineEdit(root, { id }) {
  const r = get(id);
  if (!r) { location.hash = '#/gym/routines'; return; }
  const draw = () => {
    root.innerHTML = `
      ${header('Editar rutina', { back: '#/gym/routines' })}
      <main class="page">
        <label class="label">Nombre<input class="input" data-name value="${esc(r.name)}" /></label>
        <h2 class="section">Ejercicios</h2>
        ${(r.items || []).map((it, i) => `
          <div class="card routine-item">
            <div class="row between"><b>${i + 1}. ${esc(exerciseName(it.exerciseId))}</b>
              <div class="row">
                <button class="icon-btn sm" data-up="${i}" ${i === 0 ? 'disabled' : ''}>↑</button>
                <button class="icon-btn sm" data-down="${i}" ${i === r.items.length - 1 ? 'disabled' : ''}>↓</button>
                <button class="icon-btn sm danger" data-del="${i}">✕</button>
              </div></div>
            <div class="row gap">
              <label class="mini">Series<input class="input" inputmode="numeric" data-f="sets" data-i="${i}" value="${it.sets ?? 3}" /></label>
              <label class="mini">${get(it.exerciseId)?.type === 'time' ? 'Segundos' : 'Reps'}<input class="input" inputmode="numeric" data-f="reps" data-i="${i}" value="${it.reps ?? ''}" placeholder="10" /></label>
              <label class="mini">Descanso (s)<input class="input" inputmode="numeric" data-f="rest" data-i="${i}" value="${it.rest ?? 90}" /></label>
            </div>
          </div>`).join('') || '<p class="muted">Añade los ejercicios de esta rutina.</p>'}
        <button class="btn ghost full" data-add>＋ Añadir ejercicio</button>
        <div class="row gap mt">
          <button class="btn danger" data-remove>Borrar rutina</button>
          <button class="btn primary grow" data-start>▶ Empezar ahora</button>
        </div>
      </main>`;
    root.querySelector('[data-name]').onchange = (e) => { r.name = e.target.value.trim() || 'Rutina'; save(); };
    root.querySelectorAll('[data-f]').forEach((inp) => (inp.onchange = () => {
      const v = num(inp.value); r.items[inp.dataset.i][inp.dataset.f] = v == null ? null : Math.round(v); save();
    }));
    root.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => { r.items.splice(+b.dataset.del, 1); save(); draw(); }));
    root.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => { const i = +b.dataset.up; [r.items[i - 1], r.items[i]] = [r.items[i], r.items[i - 1]]; save(); draw(); }));
    root.querySelectorAll('[data-down]').forEach((b) => (b.onclick = () => { const i = +b.dataset.down; [r.items[i + 1], r.items[i]] = [r.items[i], r.items[i + 1]]; save(); draw(); }));
    root.querySelector('[data-add]').onclick = async () => {
      const exId = await pickExercise();
      if (exId) { r.items = [...(r.items || []), { exerciseId: exId, sets: 3, reps: 10, rest: 90 }]; save(); draw(); }
    };
    root.querySelector('[data-remove]').onclick = async () => {
      if (await confirmDialog(`¿Borrar la rutina "${r.name}"? Tus entrenos guardados no se borran.`)) { remove(r.id); location.hash = '#/gym/routines'; }
    };
    root.querySelector('[data-start]').onclick = () => { save(); startWorkout(r.id); };
  };
  const save = () => put('routine', r);
  draw();
}

// ---------- EJERCICIOS ----------
export function exercisesView(root) {
  const all = exercises();
  const byG = {};
  all.forEach((e) => (byG[e.group] ||= []).push(e));
  root.innerHTML = `
    ${header('Ejercicios', { back: '#/gym', right: '<button class="icon-btn" data-new aria-label="Nuevo">＋</button>' })}
    <main class="page">
      <input class="input" type="search" placeholder="Buscar ejercicio…" data-q />
      <div data-list>
      ${Object.keys(byG).sort((a, b) => GROUPS.indexOf(a) - GROUPS.indexOf(b)).map((g) => `
        <h2 class="section">${esc(g)}</h2>
        ${byG[g].map((e) => { const rec = records(e.id); return `
          <a class="card tap list-card ex-row" href="#/gym/exercise/${e.id}" data-name="${esc(e.name.toLowerCase())}">
            <div><b>${esc(e.name)}</b><div class="muted small">${rec ? (e.type === 'time' ? `Récord ${rec.maxSecs.maxSecs}s` : `Récord ${rec.topWeight.topWeight} kg · ${rec.sessions} sesiones`) : 'Sin registros'}</div></div>
            <span class="chev">›</span></a>`; }).join('')}`).join('')}
      </div>
    </main>
    ${gymTabs('exercises')}`;
  root.querySelectorAll('[data-new]').forEach((b) => (b.onclick = () => exerciseForm()));
  root.querySelector('[data-q]').oninput = (e) => {
    const t = e.target.value.trim().toLowerCase();
    root.querySelectorAll('.ex-row').forEach((r) => (r.style.display = !t || r.dataset.name.includes(t) ? '' : 'none'));
    root.querySelectorAll('[data-list] h2').forEach((h) => (h.style.display = t ? 'none' : ''));
  };
}

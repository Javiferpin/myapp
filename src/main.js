import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import { supabase } from './supabase.js';
import { subscribe, startAutoSync, sync, syncState, pendingCount, clearLocal, seed, allRaw, setUser, seedId, hasAny } from './store.js';
import { esc, header, toast, download, fmtDate, confirmDialog } from './ui.js';
import { SEED_EXERCISES } from './gym/seed.js';
import { gymHome, routineEdit, exercisesView } from './gym/home.js';
import { trainHub, dayView } from './train/hub.js';
import { importView } from './gym/share.js';
import { bodyView, bodyForm } from './body/views.js';
import { goalsView } from './goals/views.js';
import { xpInfo } from './goals/engine.js';
import { moneyHome, moneySettings, updateView, moneyTileText, applyPrivacy } from './money/views.js';
import { calcView } from './money/calc.js';
import { SECTIONS, isOn, setSection } from './sections.js';
import { langTileText, langRoutes } from './lang/views.js';
import { workoutView, sessionView, runRest } from './gym/workout.js';
import { historyView, progressView, exerciseView } from './gym/progress.js';
import { finishedWorkouts, activeWorkout, doneSets } from './gym/stats.js';
import { get } from './store.js';
import { runHome, runForm, runHistory, runProgress, shoesView } from './run/views.js';
import { runs, pace, typeInfo } from './run/stats.js';

registerSW({ immediate: true });

const app = document.getElementById('app');
let cleanup = null;
let currentLive = false;

// ---------- Rutas ----------
const routes = [
  [/^#?\/?$/, homeView, true],
  [/^#\/settings$/, settingsView, true],
  [/^#\/gym$/, gymHome, true],
  [/^#\/gym\/routines$/, () => { location.hash = '#/gym'; }, false],
  [/^#\/train$/, trainHub, true],
  ...langRoutes,
  [/^#\/gym\/import(?:\/(?<code>[\w-]+))?$/, importView, false],
  [/^#\/goals$/, goalsView, true],
  [/^#\/body$/, bodyView, true],
  [/^#\/body\/new$/, bodyForm, false],
  [/^#\/body\/edit\/(?<id>[\w-]+)$/, bodyForm, false],
  [/^#\/money$/, moneyHome, true],
  [/^#\/money\/settings$/, moneySettings, false],
  [/^#\/money\/calc$/, calcView, false],
  [/^#\/money\/update(?:\/(?<month>\d{4}-\d{2}))?$/, updateView, false],
  [/^#\/train\/day\/(?<key>\d{4}-\d{2}-\d{2})$/, dayView, true],
  [/^#\/gym\/routine\/(?<id>[\w-]+)$/, routineEdit, false],
  [/^#\/gym\/exercises$/, exercisesView, true],
  [/^#\/gym\/exercise\/(?<id>[\w-]+)$/, exerciseView, true],
  [/^#\/gym\/workout\/(?<id>[\w-]+)(?:\/(?<ei>\d+))?$/, workoutView, false],
  [/^#\/gym\/session\/(?<id>[\w-]+)$/, sessionView, true],
  [/^#\/gym\/history$/, historyView, true],
  [/^#\/gym\/progress$/, progressView, true],
  [/^#\/run$/, runHome, true],
  [/^#\/run\/new(?:\/(?<date>\d{4}-\d{2}-\d{2}))?$/, runForm, false],
  [/^#\/run\/edit\/(?<id>[\w-]+)$/, runForm, false],
  [/^#\/run\/history$/, runHistory, true],
  [/^#\/run\/progress$/, runProgress, true],
  [/^#\/run\/shoes$/, shoesView, true]
];

function render() {
  if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
  cleanup = null;
  document.querySelectorAll('.modal-wrap').forEach((m) => m.remove());
  const hash = location.hash || '#/';
  for (const [re, view, live] of routes) {
    const m = hash.match(re);
    if (m) {
      currentLive = live;
      const prevHash = render._last; render._last = hash;
      if (prevHash !== hash) window.scrollTo(0, 0);
      cleanup = view(app, m.groups || {});
      return;
    }
  }
  location.hash = '#/';
}

// Re-pintar cuando lleguen datos nuevos (solo en pantallas de consulta y sin estar escribiendo)
let rerenderT = null;
subscribe(() => {
  updateSyncDot();
  if (!currentLive) return;
  clearTimeout(rerenderT);
  rerenderT = setTimeout(() => {
    const a = document.activeElement;
    if (document.querySelector('.modal-wrap') || (a && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName))) return;
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }, 300);
});

function updateSyncDot() {
  const d = document.querySelector('[data-syncdot]');
  if (!d) return;
  const s = syncState.status;
  d.className = `sync-dot ${s === 'error' ? 'err' : s === 'offline' ? 'off' : pendingCount() ? 'pend' : 'ok'}`;
  d.title = s === 'offline' ? 'Sin conexión (se guardará al volver)' : s === 'error' ? 'Error al sincronizar' : pendingCount() ? 'Pendiente de sincronizar' : 'Sincronizado';
}

// ---------- Inicio (lanzador de módulos) ----------
function homeView(root) {
  applyPrivacy();
  const h = new Date().getHours();
  const saludo = h < 7 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  const act = activeWorkout();
  const last = finishedWorkouts()[0];
  const lastRun = runs()[0];
  root.innerHTML = `
    ${header('MyApp', { right: '<span class="sync-dot" data-syncdot></span><a class="icon-btn" href="#/settings" aria-label="Ajustes">⚙︎</a>' })}
    <main class="page">
      <p class="hello">${saludo} 👋</p>
      <p class="muted">${fmtDate(new Date().toISOString(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <div class="modules">
        ${isOn('train') ? `<a class="module wide" href="#/train" style="--c:#4ade80">
          <span class="module-i">🏋️</span><b>Entrenamiento</b>
          <span class="muted small">${trainSubtitle(act)}</span>
          <span class="module-sub">Gimnasio · Correr · Peso · Objetivos · Nivel ${xpInfo().level} ${xpInfo().name}</span>
        </a>` : ''}
        ${isOn('money') ? `<a class="module" href="#/money" style="--c:#fbbf24"><span class="module-i">💰</span><b>Finanzas</b><span class="muted small">${moneyTileText()}</span></a>` : ''}
        ${isOn('lang') ? `<a class="module" href="#/lang" style="--c:#38bdf8"><span class="module-i">🗣️</span><b>Idiomas</b><span class="muted small">${langTileText()}</span></a>` : ''}
        <a class="module soon add" href="#/settings" style="--c:#a78bfa"><span class="module-i">⚙︎</span><b>Mis secciones</b><span class="muted small">Elige qué ver aquí</span></a>
      </div>
    </main>`;
  updateSyncDot();
}

function trainSubtitle(act) {
  if (act) return '● Entreno en curso';
  const today = new Date().toDateString();
  const done = finishedWorkouts().filter((w) => new Date(w.startedAt).toDateString() === today);
  if (done.length) return 'Hoy: ' + done.map((w) => w.name).join(' + ') + ' ✓';
  const last = finishedWorkouts()[0];
  return last ? `Último entreno: ${fmtDate(last.startedAt, { weekday: 'short', day: 'numeric' })}` : 'Gimnasio, correr y más';
}

// ---------- Ajustes ----------
function settingsView(root) {
  supabase.auth.getSession().then(({ data }) => {
    const email = data.session?.user?.email || '';
    const s = syncState;
    root.innerHTML = `
      ${header('Ajustes', { back: '#/' })}
      <main class="page">
        <div class="card"><div class="muted small">Sesión iniciada como</div><b>${esc(displayUser(email))}</b></div>
        <h2 class="section">Mis secciones</h2>
        <div class="card">
          <p class="muted small">Elige qué secciones te salen en el inicio. Solo afecta a tu cuenta.</p>
          ${SECTIONS.map((sec) => `<label class="check-item"><input type="checkbox" data-sec="${sec.key}" ${isOn(sec.key) ? 'checked' : ''}/> <span class="grow">${sec.icon} ${sec.name}</span></label>`).join('')}
        </div>
        <h2 class="section">Sincronización</h2>
        <div class="card">
          <div class="row between"><span>Estado</span><b>${{ ok: 'Sincronizado ✅', syncing: 'Sincronizando…', offline: 'Sin conexión 📴', error: 'Error ⚠️', idle: '—' }[s.status]}</b></div>
          <div class="row between"><span>Cambios pendientes</span><b>${pendingCount()}</b></div>
          <div class="row between"><span>Última sincronización</span><b>${s.last ? new Date(s.last).toLocaleString('es-ES') : '—'}</b></div>
          ${s.error ? `<div class="small err-text">${esc(s.error)}</div>` : ''}
          <button class="btn ghost full mt" data-sync>Sincronizar ahora</button>
        </div>
        <h2 class="section">Copias de seguridad</h2>
        <div class="card">
          <p class="muted small">Descarga todos tus datos a este dispositivo.</p>
          <button class="btn ghost full" data-json>⬇ Copia completa (JSON)</button>
          <button class="btn ghost full mt" data-csv>⬇ Series del gimnasio (CSV / Excel)</button>
          <button class="btn ghost full mt" data-csvrun>⬇ Carreras (CSV / Excel)</button>
        </div>
        <h2 class="section">Cuenta</h2>
        <div class="card">
          <label class="label">Nueva contraseña<input class="input" type="password" data-pw1 autocomplete="new-password" /></label>
          <label class="label">Repite la contraseña<input class="input" type="password" data-pw2 autocomplete="new-password" /></label>
          <button class="btn ghost full" data-pw>Cambiar contraseña</button>
        </div>
        <button class="btn danger full mt" data-logout>Cerrar sesión</button>
        <p class="muted small center mt">MyApp · versión ${__APP_VERSION__}</p>
      </main>`;
    root.querySelectorAll('[data-sec]').forEach((c) => (c.onchange = () => { setSection(c.dataset.sec, c.checked); toast(c.checked ? 'Sección activada' : 'Sección ocultada'); }));
    root.querySelector('[data-sync]').onclick = async () => { await sync(); toast(syncState.status === 'ok' ? 'Sincronizado ✅' : 'No se pudo sincronizar'); settingsView(root); };
    root.querySelector('[data-json]').onclick = () => download(`myapp-copia-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(allRaw().filter((x) => !x.deleted), null, 2));
    root.querySelector('[data-csv]').onclick = () => download(`myapp-gimnasio-${new Date().toISOString().slice(0, 10)}.csv`, gymCsv(), 'text/csv;charset=utf-8');
    root.querySelector('[data-csvrun]').onclick = () => download(`myapp-carreras-${new Date().toISOString().slice(0, 10)}.csv`, runCsv(), 'text/csv;charset=utf-8');
    root.querySelector('[data-pw]').onclick = async () => {
      const a = root.querySelector('[data-pw1]').value, b = root.querySelector('[data-pw2]').value;
      if (a.length < 8) return toast('Mínimo 8 caracteres');
      if (a !== b) return toast('Las contraseñas no coinciden');
      if (!navigator.onLine) return toast('Necesitas conexión');
      const { error } = await supabase.auth.updateUser({ password: a });
      if (error) toast('No se pudo cambiar: ' + error.message); else { toast('Contraseña cambiada ✅'); root.querySelector('[data-pw1]').value = ''; root.querySelector('[data-pw2]').value = ''; }
    };
    root.querySelector('[data-logout]').onclick = async () => {
      const pend = pendingCount();
      if (!(await confirmDialog(pend ? `Tienes ${pend} cambios sin sincronizar que se perderán. ¿Cerrar sesión igualmente?` : '¿Cerrar sesión en este dispositivo?', 'Cerrar sesión'))) return;
      await supabase.auth.signOut(); clearLocal(); localStorage.removeItem('myapp:seeded'); localStorage.removeItem('myapp:rest'); location.hash = '#/'; location.reload();
    };
  });
}

function gymCsv() {
  const rows = [['Fecha', 'Entreno', 'Ejercicio', 'Serie', 'Peso (kg)', 'Reps', 'Segundos', 'Nota']];
  for (const w of [...finishedWorkouts()].reverse()) {
    for (const e of w.entries) {
      const n = (v) => (v == null ? '' : String(v).replace('.', ','));
      doneSets(e).forEach((s, i) => rows.push([new Date(w.startedAt).toLocaleDateString('es-ES'), w.name || '', get(e.exerciseId)?.name || '', i + 1, n(s.weight), n(s.reps), n(s.secs), e.note || '']));
    }
  }
  return '﻿' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
}

function runCsv() {
  const n = (v) => (v == null || v === '' ? '' : String(v).replace('.', ','));
  const rows = [['Fecha', 'Tipo', 'Distancia (km)', 'Tiempo (s)', 'Ritmo (s/km)', 'Desnivel (m)', 'Pulsaciones', 'Sensaciones', 'Zapatillas', 'Notas']];
  for (const r of [...runs()].reverse()) rows.push([new Date(r.date).toLocaleString('es-ES'), typeInfo(r.type)[1], n(r.distanceKm), r.durationSec, n(Math.round(pace(r) || 0)), n(r.elevation), n(r.avgHr), r.feeling || '', r.shoeId ? get(r.shoeId)?.name || '' : '', r.notes || '']);
  return '\uFEFF' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
}

// ---------- Login ----------
// Los usuarios sin email entran con un nombre: por dentro se convierte en nombre@myapp.local
const USER_DOMAIN = '@myapp.local';
const toLogin = (v) => { const x = String(v || '').trim().toLowerCase(); return x.includes('@') ? x : x + USER_DOMAIN; };
export const displayUser = (email) => (email || '').endsWith(USER_DOMAIN) ? email.slice(0, -USER_DOMAIN.length) : email;

function loginView() {
  app.innerHTML = `
    <main class="login">
      <div class="login-logo">M</div>
      <h1>MyApp</h1>
      <p class="muted">Tu espacio personal</p>
      <form class="card login-card" data-form>
        <label class="label">Usuario o email<input class="input" type="text" name="email" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required /></label>
        <label class="label">Contraseña<input class="input" type="password" name="password" autocomplete="current-password" required /></label>
        <button class="btn primary full" type="submit">Entrar</button>
        <p class="err-text small" data-err></p>
      </form>
    </main>`;
  app.querySelector('[data-form]').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = 'Entrando…';
    const { error } = await supabase.auth.signInWithPassword({ email: toLogin(f.get('email')), password: f.get('password') });
    if (error) {
      app.querySelector('[data-err]').textContent = navigator.onLine ? 'Usuario o contraseña incorrectos.' : 'Necesitas conexión para entrar la primera vez.';
      btn.disabled = false; btn.textContent = 'Entrar';
    }
  };
}

// ---------- Arranque ----------
let started = false;
async function startApp() {
  if (started) return; started = true;
  window.addEventListener('hashchange', render);
  render();
  runRest();
  startAutoSync();
  // Ejercicios iniciales tras la primera sincronización
  const trySeed = () => {
    if (localStorage.getItem('myapp:seeded')) return;
    if (syncState.status === 'ok' || (!navigator.onLine && !localStorage.getItem('myapp:lastSync'))) {
      if (!hasAny('exercise')) seed('exercise', SEED_EXERCISES.map((e, i) => ({ ...e, id: seedId(i + 1) })));
      localStorage.setItem('myapp:seeded', '1');
    }
  };
  subscribe(trySeed);
}

supabase.auth.onAuthStateChange((event, session) => {
  if (session) { setUser(session.user.id); startApp(); }
  else if (event === 'SIGNED_OUT' || event === 'INITIAL_SESSION') { started = false; loginView(); }
});

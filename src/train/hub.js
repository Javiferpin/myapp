// Portada de Entrenamiento: hoy, calendario, secciones y avisos
import { get } from '../store.js';
import { plural, esc, header, modal, fmtDate } from '../ui.js';
import { getPlan, plannedFor, activitiesOn, activityMap, dayKey, fromKey, todayKey, WEEKDAYS, WD_SHORT, wd } from './plan.js';
import { insights } from '../gym/coach.js';
import { runInsights } from '../run/coach.js';
import { finishedWorkouts, weeklySummary, workoutVolume } from '../gym/stats.js';
import { weeklyKm, fmtKm, fmtDur, fmtPace, pace, typeInfo } from '../run/stats.js';
import { startWorkout, routines, workoutGroups, entriesFromGroups } from '../gym/home.js';
import { levelCard, notifyCompletions } from '../goals/views.js';
import { goals, proposals } from '../goals/engine.js';
import { bodySummary } from '../body/views.js';

let calMonth = null; // { y, m }

function bodyTile() {
  const s = bodySummary();
  if (!s) return 'Apunta tu peso';
  return `${s.last.kg.toLocaleString('es-ES')} kg${s.d30 != null ? ` · ${s.d30 > 0 ? '+' : s.d30 < 0 ? '−' : '±'}${Math.abs(s.d30).toLocaleString('es-ES', { maximumFractionDigits: 1 })} en 30 d` : ''}${s.daysSince >= 7 ? ' · toca pesarse' : ''}`;
}

function activeGoalsTxt() {
  const a = goals().filter((g) => !g.completedAt).length;
  const p = proposals().length;
  return a ? `${a} ${a === 1 ? 'reto activo' : 'retos activos'}` : p ? `${p} retos propuestos` : 'Retos, logros y carreras';
}

export function trainHub(root) {
  notifyCompletions();
  const now = new Date();
  if (!calMonth) calMonth = { y: now.getFullYear(), m: now.getMonth() };
  const gw = weeklySummary(1)[0];
  const rw = weeklyKm(1)[0];
  const tips = [...insights().filter((t) => t.tone !== 'info').slice(0, 2), ...runInsights().filter((t) => t.tone !== 'info').slice(0, 2)];

  root.innerHTML = `
    ${header('Entrenamiento', { back: '#/' })}
    <main class="page">
      ${todayCard()}
      ${levelCard(true)}
      <div class="stats-row">
        <div class="stat"><div class="stat-v">${gw.sessions}</div><div class="stat-l">gimnasio esta semana</div></div>
        <div class="stat"><div class="stat-v">${Number(rw.km).toLocaleString('es-ES', { maximumFractionDigits: 1 })}</div><div class="stat-l">km esta semana</div></div>
        <div class="stat"><div class="stat-v">${streakDays()}</div><div class="stat-l">días activos (30 d)</div></div>
      </div>
      <div class="card cal" data-cal>${calendar()}</div>
      <h2 class="section">Secciones</h2>
      <div class="modules">
        <a class="module" href="#/gym" style="--c:#4ade80"><span class="module-i">🏋️</span><b>Gimnasio</b><span class="muted small">Tu semana, días y progreso</span></a>
        <a class="module" href="#/run" style="--c:#60a5fa"><span class="module-i">🏃</span><b>Correr</b><span class="muted small">Salidas, marcas y zapatillas</span></a>
        <a class="module" href="#/body" style="--c:#a78bfa"><span class="module-i">⚖️</span><b>Peso</b><span class="muted small">${bodyTile()}</span></a>
        <a class="module" href="#/goals" style="--c:#fbbf24"><span class="module-i">🎯</span><b>Objetivos</b><span class="muted small">${activeGoalsTxt()}</span></a>
      </div>
      ${tips.length ? `<h2 class="section">Tu entrenador dice</h2><div class="card">${tips.map((t) => `<div class="tip ${t.tone}"><span class="tip-i">${t.icon}</span><span>${esc(t.text)}</span></div>`).join('')}</div>` : ''}
    </main>`;
  bindToday(root);
  bindCal(root);
}

function streakDays() {
  const m = activityMap();
  let n = 0;
  for (let i = 0; i < 30; i++) { const d = new Date(); d.setDate(d.getDate() - i); if (m[dayKey(d)]) n++; }
  return n;
}

// ---------- HOY ----------
function todayCard() {
  const key = todayKey();
  const planned = plannedFor(new Date());
  const { gym, run, active } = activitiesOn(key);
  const plan = getPlan();
  const hasPlan = plan.days.some((d) => d.length);
  const rows = [];

  if (active) rows.push(`<a class="today-row" href="#/gym/workout/${active.id}"><span class="today-i">🏋️</span><div class="grow"><b>${esc(active.name)}</b><div class="muted small">En curso</div></div><span class="pill go">Continuar ›</span></a>`);
  const gymIds = planned.filter((it) => it.type === 'gym').map((it) => it.routineId);
  const doneGym = gym.filter((w) => workoutGroups(w).some((g) => gymIds.includes(g)));
  if (gymIds.length && !doneGym.length && !active) {
    const names = gymIds.map((id) => get(id)?.name).join(' + ');
    const nEx = entriesFromGroups(gymIds).length;
    rows.push(`<button class="today-row" data-start="${gymIds.join(',')}"><span class="today-i">🏋️</span><div class="grow"><b>${esc(names)}</b><div class="muted small">${plural(nEx, 'ejercicio')}</div></div><span class="pill go">Empezar ›</span></button>`);
  }
  if (planned.some((it) => it.type === 'run')) {
    rows.push(run.length
      ? `<a class="today-row" href="#/run/edit/${run[0].id}"><span class="today-i">🏃</span><div class="grow"><b>Correr</b><div class="muted small">Hecho · ${fmtKm(run[0].distanceKm)} en ${fmtDur(run[0].durationSec)}</div></div><span class="pill ok">✓</span></a>`
      : `<a class="today-row" href="#/run/new"><span class="today-i">🏃</span><div class="grow"><b>Correr</b><div class="muted small">Apunta tu salida al volver</div></div><span class="pill go blue">Registrar ›</span></a>`);
  }
  // Lo hecho hoy que no estaba planificado
  for (const w of gym) rows.push(`<a class="today-row" href="#/gym/session/${w.id}"><span class="today-i">🏋️</span><div class="grow"><b>${esc(w.name)}</b><div class="muted small">Hecho · ${workoutVolume(w).sets} series</div></div><span class="pill ok">✓</span></a>`);
  if (!planned.some((it) => it.type === 'run')) for (const r of run) rows.push(`<a class="today-row" href="#/run/edit/${r.id}"><span class="today-i">🏃</span><div class="grow"><b>${fmtKm(r.distanceKm)}</b><div class="muted small">Hecho · ${typeInfo(r.type)[1]}</div></div><span class="pill ok">✓</span></a>`);

  const empty = !rows.length;
  return `
    <section class="card today">
      <div class="row between"><div><div class="today-k">HOY</div><b class="today-d">${WEEKDAYS[wd(new Date())]} ${new Date().getDate()}</b></div>
        ${!hasPlan ? '<a class="small" href="#/gym">Organiza tu semana ›</a>' : ''}</div>
      ${empty ? `<p class="muted">${hasPlan ? '😴 Hoy toca descanso.' : 'Aún no has organizado tu semana.'}</p>` : rows.join('')}
      <div class="row gap mt">
        <button class="btn ghost sm grow" data-free>＋ Gimnasio</button>
        <a class="btn ghost sm grow center" href="#/run/new">＋ Carrera</a>
      </div>
    </section>`;
}

function bindToday(root) {
  root.querySelectorAll('[data-start]').forEach((b) => (b.onclick = () => startWorkout(b.dataset.start)));
  root.querySelector('[data-free]').onclick = () => chooseGymDay(todayKey());
}

/** Elegir qué grupos se entrenan en una fecha (uno o varios, o sesión libre) */
export function chooseGymDay(key) {
  const rs = routines();
  const planned = plannedFor(fromKey(key)).filter((x) => x.type === 'gym').map((x) => x.routineId);
  modal(`
    <h2>¿Qué entrenas?</h2>
    <p class="muted small cap">${fmtDate(fromKey(key).toISOString(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    ${rs.length ? `<p class="small">Marca uno o varios grupos. Luego podrás añadir más ejercicios sueltos.</p>
    <div class="check-list">
      ${rs.map((r) => `<label class="check-item"><input type="checkbox" data-r="${r.id}" ${planned.includes(r.id) ? 'checked' : ''}/> <span class="grow">🏋️ ${esc(r.name)}<br><span class="muted small">${plural((r.items || []).length, 'ejercicio')}</span></span></label>`).join('')}
    </div>` : '<p class="muted small">Aún no tienes grupos de ejercicios. Si alguien te ha compartido los suyos, impórtalos; si no, empieza una sesión libre o crea tus grupos en Gimnasio.</p><a class="btn ghost full center" href="#/gym/import">📥 Importar grupos compartidos</a>'}
    <div class="row gap end"><button class="btn ghost" data-cancel>Cancelar</button><button class="btn primary" data-go>Empezar</button></div>`, (el, close) => {
    const upd = () => { const n = el.querySelectorAll('[data-r]:checked').length; el.querySelector('[data-go]').textContent = n ? `Empezar (${n} ${n === 1 ? 'grupo' : 'grupos'})` : 'Sesión libre'; };
    el.querySelectorAll('[data-r]').forEach((c) => (c.onchange = upd)); upd();
    el.querySelector('[data-cancel]').onclick = close;
    el.querySelector('[data-go]').onclick = () => { const ids = [...el.querySelectorAll('[data-r]:checked')].map((c) => c.dataset.r); close(); startWorkout(ids, key); };
  });
}

// ---------- CALENDARIO ----------
function calendar() {
  const { y, m } = calMonth;
  const first = new Date(y, m, 1);
  const days = new Date(y, m + 1, 0).getDate();
  const offset = wd(first);
  const map = activityMap();
  const plan = getPlan();
  const tk = todayKey();
  let cells = '';
  for (let i = 0; i < offset; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const date = new Date(y, m, d);
    const k = dayKey(date);
    const a = map[k];
    const future = k > tk;
    const pl = future && plan.days[wd(date)].length;
    cells += `<button class="cal-d ${k === tk ? 'today' : ''} ${a ? 'has' : ''} ${pl ? 'planned' : ''}" data-day="${k}">
      <span>${d}</span><i>${a?.gym ? '<em class="g"></em>' : ''}${a?.run ? '<em class="r"></em>' : ''}${pl && !a ? '<em class="p"></em>' : ''}</i></button>`;
  }
  const monthName = first.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  const inMonth = Object.keys(map).filter((k) => k.startsWith(`${y}-${String(m + 1).padStart(2, '0')}`));
  return `
    <div class="row between cal-h">
      <button class="icon-btn sm" data-prev>‹</button>
      <b class="cap">${monthName}</b>
      <button class="icon-btn sm" data-next>›</button>
    </div>
    <div class="cal-g">${WD_SHORT.map((x) => `<span class="cal-w">${x}</span>`).join('')}${cells}</div>
    <div class="cal-leg muted small"><span><em class="g"></em> Gimnasio</span><span><em class="r"></em> Correr</span><span><em class="p"></em> Planificado</span><span>${inMonth.length} días activos</span></div>`;
}

function bindCal(root) {
  const box = root.querySelector('[data-cal]');
  const redraw = () => { box.innerHTML = calendar(); bindCal(root); };
  box.querySelector('[data-prev]').onclick = () => { calMonth.m--; if (calMonth.m < 0) { calMonth.m = 11; calMonth.y--; } redraw(); };
  box.querySelector('[data-next]').onclick = () => { calMonth.m++; if (calMonth.m > 11) { calMonth.m = 0; calMonth.y++; } redraw(); };
  box.querySelectorAll('[data-day]').forEach((b) => (b.onclick = () => { location.hash = `#/train/day/${b.dataset.day}`; }));
}

// ---------- DÍA ----------
export function dayView(root, { key }) {
  const date = fromKey(key);
  const { gym, run, active } = activitiesOn(key);
  const planned = plannedFor(date);
  const future = key > todayKey();
  root.innerHTML = `
    ${header(fmtDate(date.toISOString(), { weekday: 'long', day: 'numeric', month: 'long' }), { back: '#/train' })}
    <main class="page">
      ${planned.length ? `<div class="card"><div class="muted small">Planificado para los ${WEEKDAYS[wd(date)].toLowerCase()}</div>
        ${planned.map((it) => `<div>${it.type === 'gym' ? '🏋️ ' + esc(get(it.routineId)?.name || '') : '🏃 Correr'}</div>`).join('')}</div>` : ''}
      ${active ? `<a class="card tap list-card banner" href="#/gym/workout/${active.id}"><div><b>${esc(active.name)}</b><div class="muted small">En curso</div></div><span class="chev">Continuar ›</span></a>` : ''}
      ${gym.map((w) => { const { sets, volume } = workoutVolume(w); return `
        <a class="card tap list-card" href="#/gym/session/${w.id}"><span class="today-i">🏋️</span>
          <div class="grow"><b>${esc(w.name)}</b><div class="muted small">${w.entries.length} ejercicios · ${sets} series · ${Math.round(volume).toLocaleString('es-ES')} kg</div></div><span class="chev">›</span></a>`; }).join('')}
      ${run.map((r) => `
        <a class="card tap list-card" href="#/run/edit/${r.id}"><span class="today-i">🏃</span>
          <div class="grow"><b>${fmtKm(r.distanceKm)} · ${fmtDur(r.durationSec)}</b><div class="muted small">${typeInfo(r.type)[1]} · ${fmtPace(pace(r))}</div></div><span class="chev">›</span></a>`).join('')}
      ${!gym.length && !run.length && !active ? `<div class="empty">${future ? '📅' : '😴'}<p>${future ? 'Día futuro.' : 'No hay nada apuntado este día.'}</p></div>` : ''}
      ${!future ? `<div class="row gap"><button class="btn primary grow" data-gym>＋ Apuntar gimnasio</button><a class="btn ghost grow center" href="#/run/new/${key}">＋ Apuntar carrera</a></div>` : ''}
    </main>`;
  root.querySelector('[data-gym]')?.addEventListener('click', () => chooseGymDay(key));
}

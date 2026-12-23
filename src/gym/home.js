// Pantallas principales del gimnasio: inicio, rutinas, ejercicios
import { list, get, put, remove } from '../store.js';
import { plural, esc, header, fmtDate, fmtDuration, fmtKg, confirmDialog, toast, num, copyText, modal } from '../ui.js';
import { activeWorkout, finishedWorkouts, exercises, exerciseName, recommend, lastPerformance, records, weekStart, currentStatus, setsSummary } from './stats.js';
import { getPlan, savePlan, WEEKDAYS, wd, todayKey } from '../train/plan.js';
import { shareModal } from './share.js';
import { insights, claudeSummary } from './coach.js';
import { pickExercise, exerciseForm } from './picker.js';
import { GROUPS } from './seed.js';

export const gymTabs = (active) => `
  <nav class="tabbar">
    ${[['#/gym', '📅', 'Mi semana', 'train'], ['#/gym/history', '🗓️', 'Historial', 'history'], ['#/gym/progress', '📈', 'Progreso', 'progress'], ['#/gym/exercises', '💪', 'Ejercicios', 'exercises']]
      .map(([href, ic, label, key]) => `<a href="${href}" class="${active === key ? 'active' : ''}"><span>${ic}</span>${label}</a>`).join('')}
  </nav>`;

export const routines = () => list('routine').sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name, 'es'));

/** Ids de grupos de un entreno (compatible con entrenos antiguos) */
export const workoutGroups = (w) => w.routineIds || (w.routineId ? [w.routineId] : []);

/** Entradas de varios grupos, sin repetir ejercicios */
export function entriesFromGroups(ids, skip = []) {
  const seen = new Set(skip);
  const out = [];
  for (const id of ids) for (const it of get(id)?.items || []) {
    if (!get(it.exerciseId) || seen.has(it.exerciseId)) continue;
    seen.add(it.exerciseId); out.push(buildEntry(it.exerciseId, it));
  }
  return out;
}

/** Empieza (o apunta) un entreno con uno o varios grupos. dateKey opcional para días pasados (AAAA-MM-DD) */
export function startWorkout(groupIds, dateKey) {
  const current = activeWorkout();
  if (current) { location.hash = `#/gym/workout/${current.id}`; return; }
  const ids = (Array.isArray(groupIds) ? groupIds : String(groupIds || '').split(',')).filter((id) => id && get(id));
  const groups = ids.map((id) => get(id));
  const entries = entriesFromGroups(ids);
  let startedAt = new Date().toISOString();
  let past = false;
  if (dateKey && dateKey !== todayKey()) {
    const [y, m, d] = dateKey.split('-').map(Number);
    startedAt = new Date(y, m - 1, d, 18, 0).toISOString(); past = true;
  }
  const id = put('workout', { name: groups.map((g) => g.name).join(' + ') || 'Entreno libre', routineId: ids[0] || null, routineIds: ids, startedAt, endedAt: null, past, entries, notes: '' });
  location.hash = `#/gym/workout/${id}`;
}

export function buildEntry(exerciseId, it = {}) {
  const n = Math.max(1, it.sets || 3);
  const rec = recommend(exerciseId, it.reps);
  const last = lastPerformance(exerciseId);
  const isTime = get(exerciseId)?.type === 'time';
  const st = currentStatus(exerciseId);
  const w = st.manual && st.current != null ? st.current : rec?.weight ?? last?.topWeight ?? null;
  const reps = (st.manual ? it.reps : rec?.reps) ?? it.reps ?? null;
  return {
    exerciseId, targetReps: it.reps || null, rest: it.rest || 90, note: '',
    sets: Array.from({ length: n }, (_, i) => ({ weight: isTime ? null : w, reps: isTime ? null : reps, secs: isTime ? (reps || last?.sets[i]?.secs || null) : null, done: false, prev: last?.sets[i] ? { w: last.sets[i].weight, r: last.sets[i].reps, s: last.sets[i].secs } : null }))
  };
}

// ---------- MI SEMANA (inicio del gimnasio) ----------
export function gymHome(root) {
  const act = activeWorkout();
  const rs = routines();
  const plan = getPlan();
  const today = wd(new Date());
  const tips = insights();
  const doneThisWeek = new Set(finishedWorkouts().filter((w) => weekStart(w.startedAt).getTime() === weekStart(new Date()).getTime()).map((w) => wd(w.startedAt)));
  root.innerHTML = `
    ${header('Gimnasio', { back: '#/train' })}
    <main class="page">
      ${act ? `<a class="card banner" href="#/gym/workout/${act.id}"><div><b>Entreno en curso</b><div class="muted">${esc(act.name)}</div></div><span class="chev">Continuar ›</span></a>` : ''}

      <h2 class="section">Mi semana</h2>
      <div class="card week">
        ${WEEKDAYS.map((name, i) => {
          const items = plan.days[i];
          const label = items.length ? items.map((it) => (it.type === 'gym' ? esc(get(it.routineId)?.name) : '🏃 Correr')).join(' + ') : '<span class="muted">Descanso</span>';
          const gymIds = items.filter((it) => it.type === 'gym').map((it) => it.routineId);
          return `<div class="week-row ${i === today ? 'is-today' : ''}">
            <button class="week-day" data-wd="${i}"><b>${name.slice(0, 3)}</b>${doneThisWeek.has(i) ? '<i>✓</i>' : ''}</button>
            <button class="week-lbl" data-wd="${i}">${label}</button>
            ${i === today && gymIds.length && !act ? `<button class="pill go" data-start="${gymIds.join(',')}">Empezar</button>` : '<span class="week-edit" aria-hidden="true">✎</span>'}
          </div>`; }).join('')}
      </div>
      <p class="muted small">Toca un día para elegir qué entrenas ese día de la semana.</p>

      <h2 class="section">Mis grupos de ejercicios</h2>
      ${rs.map((r) => {
        const wds = plan.days.map((d, i) => (d.some((it) => it.routineId === r.id) ? WEEKDAYS[i].slice(0, 3) : null)).filter(Boolean);
        return `<div class="card list-card grp-card">
          <a class="grow" href="#/gym/routine/${r.id}"><b>${esc(r.name)}</b>
            <div class="muted small">${plural((r.items || []).length, 'ejercicio')}${wds.length ? ' · ' + wds.join(', ') : ''}</div>
            <div class="grp-ex">${(r.items || []).map((it) => { const st = currentStatus(it.exerciseId); const ex = get(it.exerciseId); const rc = st.sessions ? recommend(it.exerciseId, it.reps) : null;
              return `<div class="grp-ex-row"><span class="clip">${esc(ex?.name || '')}</span><b>${ex?.type === 'time' ? (st.recordSecs ? st.recordSecs + ' s' : '–') : st.current != null ? String(st.current).replace('.', ',') + ' kg' : '–'}</b><span class="grp-rec" title="${esc(rc?.title || '')}">${rc ? rc.icon : ''}</span></div>`; }).join('')}</div></a>
          <button class="pill go" data-start="${r.id}">▶</button>
        </div>`; }).join('') || '<p class="muted">Crea tus grupos (Pecho, Espalda, Bíceps…) con los ejercicios que haces en cada uno. Luego, cada día, eliges qué grupos entrenas.</p>'}
      <div class="row gap">
        <button class="btn primary grow" data-new>＋ Nuevo grupo</button>
        <button class="btn ghost" data-free>Entreno libre</button>
      </div>
      <div class="row gap">
        ${rs.length ? '<button class="btn ghost sm grow" data-share>🔗 Compartir mis grupos</button>' : ''}
        <a class="btn ghost sm grow center" href="#/gym/import">📥 Importar grupos</a>
      </div>

      <h2 class="section">Tu entrenador dice</h2>
      <div class="card">${tips.slice(0, 5).map((t) => `<div class="tip ${t.tone}"><span class="tip-i">${t.icon}</span><span>${esc(t.text)}</span></div>`).join('')}</div>
      <button class="btn ghost full" data-claude>🤖 Pedir análisis a Claude</button>
    </main>
    ${gymTabs('train')}`;

  root.querySelectorAll('[data-start]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); startWorkout(b.dataset.start); }));
  root.querySelectorAll('[data-wd]').forEach((b) => (b.onclick = () => editWeekday(+b.dataset.wd, () => gymHome(root))));
  root.querySelector('[data-new]').onclick = () => {
    const id = put('routine', { name: 'Nuevo grupo', items: [], order: rs.length });
    location.hash = `#/gym/routine/${id}`;
  };
  root.querySelector('[data-free]').onclick = () => startWorkout(null);
  root.querySelector('[data-share]')?.addEventListener('click', () => shareModal());
  root.querySelector('[data-claude]').onclick = () => claudeModal();
}

function editWeekday(i, done) {
  const plan = getPlan();
  const cur = plan.days[i];
  const rs = routines();
  modal(`
    <h2>${WEEKDAYS[i]}</h2>
    <p class="muted small">¿Qué entrenas los ${WEEKDAYS[i].toLowerCase()}? Puedes elegir varias cosas o ninguna (descanso).</p>
    <div class="check-list">
      ${rs.map((r) => `<label class="check-item"><input type="checkbox" data-r="${r.id}" ${cur.some((it) => it.routineId === r.id) ? 'checked' : ''}/> 🏋️ ${esc(r.name)}</label>`).join('')}
      <label class="check-item"><input type="checkbox" data-run ${cur.some((it) => it.type === 'run') ? 'checked' : ''}/> 🏃 Correr</label>
    </div>
    ${!rs.length ? '<p class="muted small">Todavía no tienes grupos: créalos primero en "Mis grupos de ejercicios".</p>' : ''}
    <div class="row gap end"><button class="btn ghost" data-cancel>Cancelar</button><button class="btn primary" data-save>Guardar</button></div>`,
  (el, close) => {
    el.querySelector('[data-cancel]').onclick = close;
    el.querySelector('[data-save]').onclick = () => {
      const items = [...el.querySelectorAll('[data-r]:checked')].map((c) => ({ type: 'gym', routineId: c.dataset.r }));
      if (el.querySelector('[data-run]').checked) items.push({ type: 'run' });
      plan.days[i] = items; savePlan(plan); close(); done();
    };
  });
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

// ---------- EDITAR DÍA DE ENTRENO ----------
export function routineEdit(root, { id }) {
  const r = get(id);
  if (!r) { location.hash = '#/gym'; return; }
  const draw = () => {
    const plan = getPlan();
    root.innerHTML = `
      ${header('Grupo de ejercicios', { back: '#/gym' })}
      <main class="page">
        <label class="label">Nombre<input class="input big-name" data-name value="${esc(r.name)}" placeholder="Ej: Pecho" /></label>
        <div class="label">Días de la semana en que lo sueles hacer (opcional)
          <div class="chips">${WEEKDAYS.map((n, i) => `<button class="chip ${plan.days[i].some((it) => it.routineId === r.id) ? 'on' : ''}" data-wd="${i}">${n.slice(0, 3)}</button>`).join('')}</div>
        </div>
        <h2 class="section">Ejercicios</h2>
        ${(r.items || []).map((it, i) => (() => { const ex = get(it.exerciseId); const isTime = ex?.type === 'time'; const st = currentStatus(it.exerciseId); const rec = recommend(it.exerciseId, it.reps); return `
          <div class="card routine-item">
            <div class="row between"><a class="ri-name" href="#/gym/exercise/${it.exerciseId}">${i + 1}. ${esc(ex?.name || 'Ejercicio')}</a>
              <div class="row gap">
                <button class="icon-btn sm" data-up="${i}" ${i === 0 ? 'disabled' : ''}>↑</button>
                <button class="icon-btn sm" data-down="${i}" ${i === r.items.length - 1 ? 'disabled' : ''}>↓</button>
                <button class="icon-btn sm danger" data-del="${i}">✕</button>
              </div></div>
            <div class="row gap">
              <label class="mini">Series<input class="input" inputmode="numeric" data-f="sets" data-i="${i}" value="${it.sets ?? 3}" /></label>
              <label class="mini">${isTime ? 'Segundos' : 'Reps'}<input class="input" inputmode="numeric" data-f="reps" data-i="${i}" value="${it.reps ?? ''}" placeholder="10" /></label>
              ${isTime ? '' : `<label class="mini">Peso actual (kg)<input class="input cur-w" inputmode="decimal" data-cw="${it.exerciseId}" value="${st.current != null ? String(st.current).replace('.', ',') : ''}" placeholder="–" /></label>`}
            </div>
            <div class="status">
              ${st.last ? `<div><span class="muted">Último (${fmtDate(st.last.date, { day: 'numeric', month: 'short' })}):</span> ${esc(setsSummary(st.last.sets, ex?.type))}</div>` : '<div class="muted">Aún sin entrenos registrados con este ejercicio.</div>'}
              ${st.sessions ? `<div><span class="muted">Récord:</span> <b>${isTime ? st.recordSecs + ' s' : fmtKg(st.record)}</b>${!isTime && st.e1rm ? ` <span class="muted">· 1RM ≈ ${fmtKg(Math.round(st.e1rm))}</span>` : ''} <span class="muted">· ${st.sessions} ${st.sessions === 1 ? 'sesión' : 'sesiones'}</span></div>` : ''}
              ${rec && st.sessions ? `<div class="rec-mini ${rec.kind}">${rec.icon} ${esc(rec.title)}</div>` : ''}
            </div>
          </div>`; })()).join('') || '<p class="muted">Añade los ejercicios de este grupo.</p>'}
        <button class="btn ghost full" data-add>＋ Añadir ejercicio</button>
        <div class="row gap mt">
          <button class="btn danger" data-remove>Borrar</button>
          <button class="btn primary grow" data-start>▶ Empezar ahora</button>
        </div>
      </main>`;
    root.querySelector('[data-name]').onchange = (e) => { r.name = e.target.value.trim() || 'Grupo'; save(); };
    root.querySelectorAll('[data-wd]').forEach((b) => (b.onclick = () => {
      const p = getPlan(); const i = +b.dataset.wd;
      const has = p.days[i].some((it) => it.routineId === r.id);
      p.days[i] = has ? p.days[i].filter((it) => it.routineId !== r.id) : [...p.days[i], { type: 'gym', routineId: r.id }];
      savePlan(p); b.classList.toggle('on', !has);
    }));
    root.querySelectorAll('[data-f]').forEach((inp) => (inp.onchange = () => {
      const v = num(inp.value); r.items[inp.dataset.i][inp.dataset.f] = v == null ? null : Math.round(v); save();
    }));
    root.querySelectorAll('[data-cw]').forEach((inp) => (inp.onchange = () => {
      const ex = get(inp.dataset.cw); if (!ex) return;
      const v = num(inp.value);
      put('exercise', { ...ex, currentWeight: v, currentWeightAt: new Date().toISOString() });
      toast(v != null ? `Peso actual de ${ex.name}: ${String(v).replace('.', ',')} kg` : 'Peso actual borrado');
    }));
    root.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => { r.items.splice(+b.dataset.del, 1); save(); draw(); }));
    root.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => { const i = +b.dataset.up; [r.items[i - 1], r.items[i]] = [r.items[i], r.items[i - 1]]; save(); draw(); }));
    root.querySelectorAll('[data-down]').forEach((b) => (b.onclick = () => { const i = +b.dataset.down; [r.items[i + 1], r.items[i]] = [r.items[i], r.items[i + 1]]; save(); draw(); }));
    root.querySelector('[data-add]').onclick = async () => {
      const exId = await pickExercise();
      if (exId) { r.items = [...(r.items || []), { exerciseId: exId, sets: 3, reps: 10, rest: 90 }]; save(); draw(); }
    };
    root.querySelector('[data-remove]').onclick = async () => {
      if (await confirmDialog(`¿Borrar "${r.name}"? Tus entrenos guardados no se borran.`)) {
        const p = getPlan(); p.days = p.days.map((d) => d.filter((it) => it.routineId !== r.id)); savePlan(p);
        remove(r.id); location.hash = '#/gym';
      }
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

// Entreno en curso: registrar series, temporizador de descanso, terminar
import { get, put, remove } from '../store.js';
import { plural, esc, header, num, confirmDialog, modal, toast, fmtDate, fmtDuration, fmtKg } from '../ui.js';
import { lastPerformance, recommend, increment, setsSummary, exerciseHistory, doneSets, workoutVolume } from './stats.js';
import { pickExercise } from './picker.js';
import { notifyCompletions } from '../goals/views.js';
import { buildEntry, routines, workoutGroups, entriesFromGroups } from './home.js';

let tick = null;

const fmtN = (n) => (n == null ? '–' : Number(n).toLocaleString('es-ES', { maximumFractionDigits: 2 }));
const inVal = (n) => (n == null ? '' : String(n).replace('.', ','));

export function workoutView(root, { id, ei }) {
  const w = get(id);
  if (!w) { location.hash = '#/gym'; return; }
  if (w.endedAt) { location.hash = `#/gym/session/${id}`; return; }
  let focus = ei != null && ei !== '' ? Math.min(+ei, w.entries.length - 1) : null;
  if (focus != null && focus < 0) focus = null;
  let saveT = null; let dirty = false;
  const save = (now = false) => { clearTimeout(saveT); if (now) { dirty = false; put('workout', w); } else { dirty = true; saveT = setTimeout(() => { dirty = false; put('workout', w); }, 400); } };
  const go = (i) => { focus = i; history.replaceState(null, '', `#/gym/workout/${w.id}${i == null ? '' : '/' + i}`); draw(true); };

  const draw = (top = false) => {
    const y = window.scrollY;
    root.innerHTML = focus == null ? overview() : focusView(focus);
    window.scrollTo(0, top ? 0 : y);
    focus == null ? bindOverview() : bindFocus(focus);
    updateElapsed();
  };

  const totals = () => {
    let done = 0, total = 0;
    w.entries.forEach((e) => e.sets.forEach((s) => { total++; if (s.done) done++; }));
    return { done, total };
  };

  // ---------- LISTA ----------
  const overview = () => {
    const { done, total } = totals();
    return `
      ${header(w.name, { back: '#/gym', right: w.past ? `<span class="timer-pill">${fmtDate(w.startedAt, { day: 'numeric', month: 'short' })}</span>` : '<span class="timer-pill" data-elapsed></span>' })}
      <main class="page workout">
        <div class="progress"><div style="width:${total ? (done / total) * 100 : 0}%"></div></div>
        <p class="muted small">${done} de ${total} series hechas${w.past ? ' · apuntando un día pasado' : ''}</p>
        ${w.entries.map((e, i) => {
          const ex = get(e.exerciseId);
          const rec = recommend(e.exerciseId, e.targetReps, w.id);
          const d = e.sets.filter((s) => s.done);
          const complete = e.sets.length && d.length === e.sets.length;
          return `<button class="card tap ex-card ${complete ? 'complete' : ''}" data-open="${i}">
            <div class="ex-num">${complete ? '✓' : i + 1}</div>
            <div class="grow">
              <b>${esc(ex?.name || 'Ejercicio')}</b>
              <div class="muted small">${d.length}/${e.sets.length} series${d.length ? ' · ' + esc(setsSummary(d, ex?.type)) : ''}</div>
              ${!complete && rec ? `<div class="rec-mini ${rec.kind}">${rec.icon} ${esc(rec.title)}</div>` : ''}
            </div><span class="chev">›</span></button>`; }).join('') || '<div class="empty">🏋️<p>Añade tu primer ejercicio</p></div>'}
        <div class="row gap">
          <button class="btn ghost grow" data-add-group>＋ Añadir grupo</button>
          <button class="btn ghost grow" data-add-ex>＋ Ejercicio suelto</button>
        </div>
        <label class="label">Notas del entreno<textarea class="input" rows="2" data-notes placeholder="Cómo te has sentido, molestias…">${esc(w.notes || '')}</textarea></label>
        <div class="row gap mt">
          <button class="btn danger" data-discard>Descartar</button>
          <button class="btn primary grow" data-finish>✓ Terminar entreno</button>
        </div>
      </main>`;
  };

  const bindOverview = () => {
    root.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => go(+b.dataset.open)));
    root.querySelector('[data-notes]').oninput = (e) => { w.notes = e.target.value; save(); };
    root.querySelector('[data-add-ex]').onclick = async () => {
      const exId = await pickExercise();
      if (exId) { w.entries.push(buildEntry(exId, { sets: 3 })); save(true); go(w.entries.length - 1); }
    };
    root.querySelector('[data-add-group]').onclick = () => {
      const rs = routines().filter((r) => !workoutGroups(w).includes(r.id));
      if (!rs.length) { toast('No tienes más grupos. Créalos en Gimnasio → Mis grupos'); return; }
      modal(`<h2>Añadir grupo</h2><div class="pick-list">${rs.map((r) => `<button class="pick-item" data-g="${r.id}">🏋️ ${esc(r.name)} <span class="muted small">· ${plural((r.items || []).length, 'ejercicio')}</span></button>`).join('')}</div>`, (el, close) => {
        el.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => {
          const g = get(b.dataset.g);
          const add = entriesFromGroups([g.id], w.entries.map((e) => e.exerciseId));
          w.entries.push(...add);
          w.routineIds = [...workoutGroups(w), g.id];
          w.name = w.routineIds.map((id) => get(id)?.name).filter(Boolean).join(' + ');
          close(); save(true); draw(); toast(`${g.name} añadido (${plural(add.length, 'ejercicio')})`);
        }));
      });
    };
    root.querySelector('[data-discard]').onclick = async () => {
      if (await confirmDialog('¿Descartar este entreno? No se guardará nada.', 'Descartar')) { clearTimeout(saveT); dirty = false; stopRest(); remove(w.id); location.hash = '#/gym'; }
    };
    root.querySelector('[data-finish]').onclick = () => finishModal(w, () => { stopRest(); location.hash = `#/gym/session/${w.id}`; });
  };

  // ---------- UN EJERCICIO ----------
  const focusView = (i) => {
    const e = w.entries[i];
    const ex = get(e.exerciseId);
    const isTime = ex?.type === 'time';
    const rec = recommend(e.exerciseId, e.targetReps, w.id);
    const last = lastPerformance(e.exerciseId, w.id);
    const allDone = e.sets.length && e.sets.every((s) => s.done);
    const isLast = i === w.entries.length - 1;
    const firstPending = e.sets.findIndex((s) => !s.done);
    return `
      ${header(`${i + 1} / ${w.entries.length}`, { back: '#', right: w.past ? '' : '<span class="timer-pill" data-elapsed></span>' })}
      <main class="page workout">
        <div>
          <a class="ex-title" href="#/gym/exercise/${e.exerciseId}">${esc(ex?.name || 'Ejercicio')}</a>
          <div class="muted small">${esc(ex?.group || '')}${ex?.notes ? ' · 📝 ' + esc(ex.notes) : ''}</div>
        </div>
        ${rec ? `<div class="rec ${rec.kind}">
          <div class="rec-t">${rec.icon} ${esc(rec.title)}</div>
          <div class="small">${esc(rec.detail)}</div>
          ${rec.alt ? `<button class="btn sm ghost mt" data-swap="${rec.alt.id}">🔄 Cambiar hoy por ${esc(rec.alt.name)}</button>` : ''}
        </div>` : ''}
        ${last ? `<div class="muted small">Última vez (${fmtDate(last.date, { day: 'numeric', month: 'short' })}): ${esc(setsSummary(last.sets, ex?.type))}</div>` : ''}
        <div class="sets2">
          ${e.sets.map((s, si) => s.done ? `
            <button class="set-done" data-undo="${si}"><span>✓ Serie ${si + 1}</span><b>${isTime ? `${s.secs} s` : `${s.weight ? fmtN(s.weight) + ' kg × ' : ''}${s.reps} reps`}</b><span class="muted small">editar</span></button>` : `
            <div class="set-card ${si === firstPending ? 'current' : ''}">
              <div class="row between"><b>Serie ${si + 1}</b>${s.prev ? `<span class="muted small">anterior: ${isTime ? (s.prev.s || '–') + ' s' : (s.prev.w ? fmtN(s.prev.w) + ' × ' : '') + (s.prev.r ?? '–')}</span>` : ''}<div class="row gap">${si !== firstPending ? `<button class="mini-check" data-done="${si}" aria-label="Hecha">✓</button>` : ''}<button class="icon-btn sm" data-del-set="${si}" aria-label="Borrar serie">✕</button></div></div>
              <div class="steppers">
                ${isTime ? '' : `<div class="stepper"><button data-step="${si}:weight:-1">−</button><label><input inputmode="decimal" data-val="${si}:weight" value="${inVal(s.weight)}" placeholder="0" /><small>kg</small></label><button data-step="${si}:weight:1">+</button></div>`}
                <div class="stepper"><button data-step="${si}:${isTime ? 'secs' : 'reps'}:-1">−</button><label><input inputmode="numeric" data-val="${si}:${isTime ? 'secs' : 'reps'}" value="${(isTime ? s.secs : s.reps) ?? ''}" placeholder="0" /><small>${isTime ? 'seg' : 'reps'}</small></label><button data-step="${si}:${isTime ? 'secs' : 'reps'}:1">+</button></div>
              </div>
              ${si === firstPending ? `<button class="btn primary full done-btn" data-done="${si}">✓ Serie hecha</button>` : ''}
            </div>`).join('')}
        </div>
        <div class="row between">
          <button class="btn ghost sm" data-add-set>＋ Añadir serie</button>
          <label class="muted small rest-l">Descanso <input class="input tiny" inputmode="numeric" data-rest value="${e.rest || 90}" />s</label>
        </div>
        <input class="input note" data-note placeholder="Nota del ejercicio…" value="${esc(e.note || '')}" />
        <div class="row gap mt nav-ex">
          <button class="btn ghost" data-prev ${i === 0 ? 'disabled' : ''}>‹ Anterior</button>
          ${isLast ? `<button class="btn ${allDone ? 'primary' : 'ghost'} grow" data-list>${allDone ? '✓ Ver resumen y terminar' : 'Ver lista'}</button>`
            : `<button class="btn ${allDone ? 'primary' : 'ghost'} grow" data-next>Siguiente: ${esc(get(w.entries[i + 1].exerciseId)?.name || '')} ›</button>`}
        </div>
        <button class="btn danger sm" data-del-ex>Quitar este ejercicio del entreno</button>
      </main>`;
  };

  const bindFocus = (i) => {
    const e = w.entries[i];
    const ex = get(e.exerciseId);
    const inc = increment(e.exerciseId); const wStep = inc > 2.5 ? 2.5 : inc;
    root.querySelector('.topbar a.icon-btn').onclick = (ev) => { ev.preventDefault(); go(null); };
    root.querySelectorAll('[data-val]').forEach((inp) => (inp.oninput = () => {
      const [si, f] = inp.dataset.val.split(':');
      const old = e.sets[si][f];
      e.sets[si][f] = num(inp.value);
      if (f === 'weight') propagate(e, +si, old);
      save();
    }));
    root.querySelectorAll('[data-step]').forEach((b) => (b.onclick = () => {
      const [si, f, dir] = b.dataset.step.split(':');
      const set = e.sets[si];
      const step = f === 'weight' ? wStep : f === 'secs' ? 5 : 1;
      const old = set[f];
      set[f] = Math.max(0, Math.round(((old || 0) + step * +dir) * 100) / 100);
      if (f === 'weight') propagate(e, +si, old);
      save(); draw();
    }));
    root.querySelectorAll('[data-done]').forEach((b) => (b.onclick = () => {
      const set = e.sets[+b.dataset.done];
      if (ex?.type === 'time' ? !set.secs : !set.reps) { toast('Pon las repeticiones'); return; }
      set.done = true;
      const allDone = e.sets.every((s) => s.done);
      if (!w.past && !allDone) startRest(e.rest || 90);
      if (allDone) { toast(i < w.entries.length - 1 ? '¡Ejercicio completado! 💪' : '¡Último ejercicio hecho! 🎉'); if (!w.past) startRest(e.rest || 90); }
      save(true); draw();
    }));
    root.querySelectorAll('[data-undo]').forEach((b) => (b.onclick = () => { e.sets[+b.dataset.undo].done = false; save(true); draw(); }));
    root.querySelectorAll('[data-del-set]').forEach((b) => (b.onclick = () => { e.sets.splice(+b.dataset.delSet, 1); save(true); draw(); }));
    root.querySelector('[data-add-set]').onclick = () => {
      const prev = e.sets.at(-1);
      e.sets.push({ weight: prev?.weight ?? null, reps: prev?.reps ?? null, secs: prev?.secs ?? null, done: false, prev: null }); save(true); draw();
    };
    root.querySelector('[data-rest]').onchange = (ev) => { e.rest = Math.round(num(ev.target.value) || 90); save(); };
    root.querySelector('[data-note]').oninput = (ev) => { e.note = ev.target.value; save(); };
    root.querySelector('[data-prev]').onclick = () => go(i - 1);
    root.querySelector('[data-next]')?.addEventListener('click', () => go(i + 1));
    root.querySelector('[data-list]')?.addEventListener('click', () => go(null));
    root.querySelector('[data-swap]')?.addEventListener('click', (ev) => {
      const altId = ev.currentTarget.dataset.swap;
      const fresh = buildEntry(altId, { sets: e.sets.length, reps: e.targetReps, rest: e.rest });
      w.entries[i] = fresh; save(true); draw(); toast('Ejercicio cambiado para hoy');
    });
    root.querySelector('[data-del-ex]').onclick = async () => {
      if (await confirmDialog('¿Quitar este ejercicio del entreno?', 'Quitar')) { w.entries.splice(i, 1); save(true); go(null); }
    };
  };

  /** Al cambiar el peso de una serie, lo copia a las siguientes pendientes que tenían el mismo */
  function propagate(e, si, old) {
    e.sets.forEach((s, j) => { if (j > si && !s.done && (s.weight === old || s.weight == null)) s.weight = e.sets[si].weight; });
  }

  const updateElapsed = () => {
    const el = root.querySelector('[data-elapsed]');
    if (el) { const s = Math.floor((Date.now() - new Date(w.startedAt)) / 1000); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  };
  clearInterval(tick); tick = setInterval(updateElapsed, 1000);

  draw(true);
  return () => { clearInterval(tick); clearTimeout(saveT); if (dirty && get(w.id)) put('workout', w); };
}

function finishModal(w, onDone) {
  const pending = w.entries.reduce((a, e) => a + e.sets.filter((s) => !s.done).length, 0);
  modal(`
    <h2>Terminar entreno</h2>
    ${pending ? `<p class="muted small">Quedan ${pending} series sin marcar como hechas: no se guardarán.</p>` : ''}
    <p>¿Qué tal te has sentido?</p>
    <div class="feel">${['😫', '😕', '😐', '🙂', '💪'].map((f, i) => `<button class="feel-b ${w.feeling === i + 1 ? 'on' : ''}" data-feel="${i + 1}">${f}</button>`).join('')}</div>
    <div class="row gap end"><button class="btn ghost" data-cancel>Seguir</button><button class="btn primary" data-ok>Guardar entreno</button></div>`,
  (el, close) => {
    el.querySelectorAll('[data-feel]').forEach((b) => (b.onclick = () => { w.feeling = +b.dataset.feel; el.querySelectorAll('[data-feel]').forEach((x) => x.classList.toggle('on', x === b)); }));
    el.querySelector('[data-cancel]').onclick = close;
    el.querySelector('[data-ok]').onclick = () => {
      w.entries.forEach((e) => { e.sets = e.sets.filter((s) => s.done); });
      w.entries = w.entries.filter((e) => e.sets.length);
      if (!w.entries.length) { toast('Marca al menos una serie como hecha'); return; }
      w.endedAt = w.past ? new Date(new Date(w.startedAt).getTime() + 3600000).toISOString() : new Date().toISOString();
      put('workout', w);
      close(); onDone();
    };
  });
}

// ---------- Resumen de un entreno terminado ----------
export function sessionView(root, { id }) {
  notifyCompletions();
  const w = get(id);
  if (!w) { location.hash = '#/gym/history'; return; }
  const { volume, sets } = workoutVolume(w);
  const prs = [];
  for (const e of w.entries) {
    const h = exerciseHistory(e.exerciseId);
    const idx = h.findIndex((x) => x.workoutId === w.id);
    if (idx > 0) {
      const before = h.slice(0, idx);
      const cur = h[idx];
      if (cur.topWeight > Math.max(...before.map((x) => x.topWeight)) && cur.topWeight > 0) prs.push(`${get(e.exerciseId)?.name}: ${fmtKg(cur.topWeight)}`);
      else if (cur.bestE1rm > Math.max(...before.map((x) => x.bestE1rm)) * 1.005) prs.push(`${get(e.exerciseId)?.name}: mejor 1RM estimado (${fmtKg(Math.round(cur.bestE1rm * 10) / 10)})`);
    }
  }
  root.innerHTML = `
    ${header(w.name || 'Entreno', { back: '#/gym/history' })}
    <main class="page">
      <p class="muted">${fmtDate(w.startedAt, { weekday: 'long', day: 'numeric', month: 'long' })} · ${w.endedAt ? fmtDuration(new Date(w.endedAt) - new Date(w.startedAt)) : ''}${w.feeling ? ' · ' + ['😫', '😕', '😐', '🙂', '💪'][w.feeling - 1] : ''}</p>
      <div class="stats-row">
        <div class="stat"><div class="stat-v">${w.entries.length}</div><div class="stat-l">ejercicios</div></div>
        <div class="stat"><div class="stat-v">${sets}</div><div class="stat-l">series</div></div>
        <div class="stat"><div class="stat-v">${Math.round(volume).toLocaleString('es-ES')}</div><div class="stat-l">kg de volumen</div></div>
      </div>
      ${prs.length ? `<div class="card pr-card"><b>🏆 Récords en este entreno</b>${prs.map((p) => `<div>${esc(p)}</div>`).join('')}</div>` : ''}
      ${w.entries.map((e) => { const ex = get(e.exerciseId); return `
        <div class="card"><a class="entry-title" href="#/gym/exercise/${e.exerciseId}">${esc(ex?.name || 'Ejercicio')}</a>
          <div>${esc(setsSummary(doneSets(e), ex?.type))}</div>
          ${e.note ? `<div class="muted small">📝 ${esc(e.note)}</div>` : ''}</div>`; }).join('')}
      ${w.notes ? `<div class="card"><b>Notas</b><div>${esc(w.notes)}</div></div>` : ''}
      <div class="row gap mt">
        <button class="btn danger" data-del>Borrar entreno</button>
        <button class="btn ghost grow" data-edit>Editar</button>
      </div>
    </main>`;
  root.querySelector('[data-del]').onclick = async () => {
    if (await confirmDialog('¿Borrar este entreno del historial?')) { remove(w.id); location.hash = '#/gym/history'; }
  };
  root.querySelector('[data-edit]').onclick = () => {
    w.entries.forEach((e) => e.sets.forEach((s) => (s.done = true)));
    w.endedAt = null; put('workout', w); location.hash = `#/gym/workout/${w.id}`;
  };
}

// ---------- Temporizador de descanso ----------
const K_REST = 'myapp:rest';
let restTimer = null;
let audioCtx = null;

function beep() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25, 0.5].forEach((t) => {
      const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.25, audioCtx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + t + 0.2);
      o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.2);
    });
  } catch {}
  navigator.vibrate?.([200, 100, 200]);
}

export function startRest(secs) {
  try { audioCtx ||= new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume?.(); } catch {}
  localStorage.setItem(K_REST, JSON.stringify({ end: Date.now() + secs * 1000, total: secs }));
  runRest();
}
export function stopRest() { localStorage.removeItem(K_REST); clearInterval(restTimer); document.getElementById('rest')?.remove(); }

export function runRest() {
  const st = JSON.parse(localStorage.getItem(K_REST) || 'null');
  if (!st) return;
  let el = document.getElementById('rest');
  if (!el) {
    el = document.createElement('div'); el.id = 'rest';
    el.innerHTML = `<div class="rest-bar"><div class="rest-fill"></div></div>
      <div class="rest-body"><button class="rest-b" data-m>−15</button><div class="rest-t"><small>Descanso</small><b data-t></b></div><button class="rest-b" data-p>+15</button><button class="rest-b skip" data-s>Saltar</button></div>`;
    document.body.appendChild(el);
    el.querySelector('[data-m]').onclick = () => adjust(-15);
    el.querySelector('[data-p]').onclick = () => adjust(15);
    el.querySelector('[data-s]').onclick = stopRest;
  }
  const upd = () => {
    const s = JSON.parse(localStorage.getItem(K_REST) || 'null');
    if (!s) return stopRest();
    const left = Math.max(0, Math.ceil((s.end - Date.now()) / 1000));
    el.querySelector('[data-t]').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    el.querySelector('.rest-fill').style.width = `${100 - (left / s.total) * 100}%`;
    if (left <= 0) { beep(); el.classList.add('finished'); el.querySelector('[data-t]').textContent = '¡A por la siguiente!'; clearInterval(restTimer); localStorage.removeItem(K_REST); setTimeout(() => el.remove(), 4000); }
  };
  clearInterval(restTimer); restTimer = setInterval(upd, 250); upd();
}
function adjust(d) {
  const s = JSON.parse(localStorage.getItem(K_REST) || 'null'); if (!s) return;
  s.end += d * 1000; s.total = Math.max(1, s.total + d); localStorage.setItem(K_REST, JSON.stringify(s));
}

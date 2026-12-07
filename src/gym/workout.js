// Entreno en curso: registrar series, temporizador de descanso, terminar
import { get, put, remove } from '../store.js';
import { esc, header, num, confirmDialog, modal, toast, fmtDate, fmtDuration, fmtKg } from '../ui.js';
import { lastPerformance, suggestion, setsSummary, exerciseHistory, doneSets, workoutVolume } from './stats.js';
import { pickExercise } from './picker.js';
import { buildEntry } from './home.js';

let tick = null;

export function workoutView(root, { id }) {
  const w = get(id);
  if (!w) { location.hash = '#/gym'; return; }
  if (w.endedAt) { location.hash = `#/gym/session/${id}`; return; }
  let saveT = null; let dirty = false;
  const save = (now = false) => { clearTimeout(saveT); if (now) { dirty = false; put('workout', w); } else { dirty = true; saveT = setTimeout(() => { dirty = false; put('workout', w); }, 400); } };

  const draw = () => {
    const y = window.scrollY;
    root.innerHTML = `
      ${header(w.name, { back: '#/gym', right: `<span class="timer-pill" data-elapsed></span>` })}
      <main class="page workout">
        ${w.entries.map((e, ei) => entryCard(e, ei, w.id)).join('') || `<div class="empty">🏋️<p>Añade tu primer ejercicio</p></div>`}
        <button class="btn ghost full" data-add-ex>＋ Añadir ejercicio</button>
        <label class="label">Notas del entreno<textarea class="input" rows="2" data-notes placeholder="Cómo te has sentido, molestias…">${esc(w.notes || '')}</textarea></label>
        <div class="row gap mt">
          <button class="btn danger" data-discard>Descartar</button>
          <button class="btn primary grow" data-finish>✓ Terminar entreno</button>
        </div>
      </main>`;
    window.scrollTo(0, y);
    bind();
    updateElapsed();
  };

  const updateElapsed = () => {
    const el = root.querySelector('[data-elapsed]');
    if (el) { const s = Math.floor((Date.now() - new Date(w.startedAt)) / 1000); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  };
  clearInterval(tick); tick = setInterval(updateElapsed, 1000);

  const bind = () => {
    root.querySelectorAll('[data-set]').forEach((inp) => {
      inp.oninput = () => {
        const [ei, si, f] = inp.dataset.set.split(':');
        const set = w.entries[ei].sets[si];
        const v = num(inp.value);
        const old = set[f];
        set[f] = v;
        // Al cambiar el peso, propaga a las series siguientes pendientes que tenían el mismo peso
        if (f === 'weight') {
          w.entries[ei].sets.forEach((s, j) => {
            if (j > si && !s.done && (s.weight === old || s.weight == null)) {
              s.weight = v;
              const other = root.querySelector(`[data-set="${ei}:${j}:weight"]`);
              if (other) other.value = v ?? '';
            }
          });
        }
        save();
      };
    });
    root.querySelectorAll('[data-check]').forEach((b) => (b.onclick = () => {
      const [ei, si] = b.dataset.check.split(':').map(Number);
      const e = w.entries[ei]; const set = e.sets[si];
      const ex = get(e.exerciseId);
      if (!set.done) {
        // Si no has escrito reps, usa el objetivo o lo de la última vez
        if (ex?.type === 'time') { if (!set.secs) set.secs = e.targetReps || set.prevReps || null; }
        else if (!set.reps) set.reps = e.targetReps || set.prevReps || null;
        if (ex?.type === 'time' ? !set.secs : !set.reps) { toast('Escribe las repeticiones primero'); return; }
        set.done = true;
        startRest(e.rest || 90);
      } else set.done = false;
      save(true); draw();
    }));
    root.querySelectorAll('[data-add-set]').forEach((b) => (b.onclick = () => {
      const e = w.entries[+b.dataset.addSet]; const prev = e.sets.at(-1);
      e.sets.push({ weight: prev?.weight ?? null, reps: null, secs: null, done: false, prevReps: null }); save(true); draw();
    }));
    root.querySelectorAll('[data-del-set]').forEach((b) => (b.onclick = () => {
      const [ei, si] = b.dataset.delSet.split(':').map(Number); w.entries[ei].sets.splice(si, 1); save(true); draw();
    }));
    root.querySelectorAll('[data-del-ex]').forEach((b) => (b.onclick = async () => {
      const ei = +b.dataset.delEx;
      if (await confirmDialog('¿Quitar este ejercicio del entreno?', 'Quitar')) { w.entries.splice(ei, 1); save(true); draw(); }
    }));
    root.querySelectorAll('[data-note]').forEach((inp) => (inp.oninput = () => { w.entries[+inp.dataset.note].note = inp.value; save(); }));
    root.querySelectorAll('[data-rest]').forEach((inp) => (inp.onchange = () => { w.entries[+inp.dataset.rest].rest = Math.round(num(inp.value) || 90); save(); }));
    root.querySelector('[data-notes]').oninput = (e) => { w.notes = e.target.value; save(); };
    root.querySelector('[data-add-ex]').onclick = async () => {
      const exId = await pickExercise();
      if (exId) { w.entries.push(buildEntry(exId, { sets: 3 })); save(true); draw(); setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 50); }
    };
    root.querySelector('[data-discard]').onclick = async () => {
      if (await confirmDialog('¿Descartar este entreno? No se guardará nada.', 'Descartar')) { clearTimeout(saveT); dirty = false; stopRest(); remove(w.id); location.hash = '#/gym'; }
    };
    root.querySelector('[data-finish]').onclick = () => finishModal(w, () => { stopRest(); location.hash = `#/gym/session/${w.id}`; });
  };

  draw();
  return () => { clearInterval(tick); clearTimeout(saveT); if (dirty && get(w.id)) put('workout', w); };
}

function entryCard(e, ei, workoutId) {
  const ex = get(e.exerciseId);
  const isTime = ex?.type === 'time';
  const last = lastPerformance(e.exerciseId, workoutId);
  const sug = suggestion(e.exerciseId, e.targetReps, workoutId);
  const allDone = e.sets.length && e.sets.every((s) => s.done);
  return `
  <section class="card entry ${allDone ? 'complete' : ''}">
    <div class="row between">
      <a class="entry-title" href="#/gym/exercise/${e.exerciseId}">${esc(ex?.name || 'Ejercicio')}</a>
      <button class="icon-btn sm danger" data-del-ex="${ei}" aria-label="Quitar">✕</button>
    </div>
    ${last ? `<div class="muted small">Última vez (${fmtDate(last.date, { day: 'numeric', month: 'short' })}): ${esc(setsSummary(last.sets, ex?.type))}</div>` : '<div class="muted small">Primera vez con este ejercicio 💪</div>'}
    ${sug ? `<div class="sug ${sug.up ? 'up' : sug.stalled ? 'warn' : ''}">💡 ${esc(sug.text)}</div>` : ''}
    ${ex?.notes ? `<div class="muted small">📝 ${esc(ex.notes)}</div>` : ''}
    <div class="sets">
      <div class="set-head"><span>Serie</span>${isTime ? '<span></span>' : '<span>Kg</span>'}<span>${isTime ? 'Seg' : 'Reps'}</span><span></span></div>
      ${e.sets.map((s, si) => `
        <div class="set-row ${s.done ? 'done' : ''}">
          <button class="set-n" data-del-set="${ei}:${si}" title="Borrar serie">${si + 1}</button>
          ${isTime ? '<span></span>' : `<input class="input set-in" inputmode="decimal" data-set="${ei}:${si}:weight" value="${s.weight ?? ''}" placeholder="–" />`}
          <input class="input set-in" inputmode="numeric" data-set="${ei}:${si}:${isTime ? 'secs' : 'reps'}" value="${(isTime ? s.secs : s.reps) ?? ''}" placeholder="${e.targetReps || s.prevReps || ''}" />
          <button class="check ${s.done ? 'on' : ''}" data-check="${ei}:${si}" aria-label="Hecha">✓</button>
        </div>`).join('')}
    </div>
    <div class="row between entry-foot">
      <button class="btn ghost sm" data-add-set="${ei}">＋ Serie</button>
      <label class="muted small rest-l">Descanso <input class="input tiny" inputmode="numeric" data-rest="${ei}" value="${e.rest || 90}" />s</label>
    </div>
    <input class="input note" data-note="${ei}" placeholder="Nota del ejercicio…" value="${esc(e.note || '')}" />
  </section>`;
}

function finishModal(w, onDone) {
  const pending = w.entries.reduce((a, e) => a + e.sets.filter((s) => !s.done && (s.reps || s.secs)).length, 0);
  modal(`
    <h2>Terminar entreno</h2>
    ${pending ? `<p class="muted small">Tienes ${pending} series con datos sin marcar: las daré por hechas.</p>` : ''}
    <p>¿Qué tal te has sentido?</p>
    <div class="feel">${['😫', '😕', '😐', '🙂', '💪'].map((f, i) => `<button class="feel-b ${w.feeling === i + 1 ? 'on' : ''}" data-feel="${i + 1}">${f}</button>`).join('')}</div>
    <div class="row gap end"><button class="btn ghost" data-cancel>Seguir entrenando</button><button class="btn primary" data-ok>Guardar entreno</button></div>`,
  (el, close) => {
    el.querySelectorAll('[data-feel]').forEach((b) => (b.onclick = () => { w.feeling = +b.dataset.feel; el.querySelectorAll('[data-feel]').forEach((x) => x.classList.toggle('on', x === b)); }));
    el.querySelector('[data-cancel]').onclick = close;
    el.querySelector('[data-ok]').onclick = () => {
      w.entries.forEach((e) => {
        e.sets.forEach((s) => { if (!s.done && (s.reps || s.secs)) s.done = true; });
        e.sets = e.sets.filter((s) => s.done);
      });
      w.entries = w.entries.filter((e) => e.sets.length);
      if (!w.entries.length) { toast('No hay ninguna serie hecha todavía'); return; }
      w.endedAt = new Date().toISOString();
      put('workout', w);
      close(); onDone();
    };
  });
}

// ---------- Resumen de un entreno terminado ----------
export function sessionView(root, { id }) {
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

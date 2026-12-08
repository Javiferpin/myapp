// Pantalla de Objetivos (retos, nivel, logros, carreras)
import { get, put, remove } from '../store.js';
import { esc, header, modal, toast, num, fmtDate, confirmDialog, copyText } from '../ui.js';
import { exercises } from '../gym/stats.js';
import { latestWeight } from '../body/views.js';
import { fmtDur, fmtPace, DISTANCES } from '../run/stats.js';
import { goals, races, goalProgress, checkCompletions, proposals, acceptProposal, dismissProposal, xpInfo, achievements, predictTime, GOAL_XP, weeklyChallenge, extendGoal, retargetGoal, claudeGoalsPrompt } from './engine.js';

const DAY = 86400000;

export function levelCard(compact = false) {
  const x = xpInfo();
  return `<a class="card level ${compact ? 'compact' : ''}" href="#/goals">
    <div class="row between"><div class="row gap"><div class="lvl-badge">${x.level}</div><div><div class="muted small">Nivel ${x.level}</div><b>${x.name}</b></div></div>
      <div class="right"><b>${x.xp.toLocaleString('es-ES')} XP</b><div class="muted small">faltan ${(x.next - x.xp).toLocaleString('es-ES')} para nivel ${x.level + 1}</div></div></div>
    <div class="progress xp"><div style="width:${Math.round(x.pct * 100)}%"></div></div>
  </a>`;
}

export function notifyCompletions() {
  const newly = checkCompletions();
  newly.forEach((g, i) => setTimeout(() => toast(`🎉 ¡Reto cumplido! ${g.title} (+${g.xp || 250} XP)`, 4000), i * 4200));
  return newly;
}

export function goalsView(root) {
  notifyCompletions();
  const all = goals();
  const active = all.filter((g) => !g.completedAt);
  const done = all.filter((g) => g.completedAt).sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  const weekly = weeklyChallenge();
  const props = proposals().filter((p) => p.key !== weekly?.key);
  const ach = achievements();
  const rc = races();
  const x = xpInfo();
  root.innerHTML = `
    ${header('Objetivos', { back: '#/train' })}
    <main class="page">
      ${levelCard()}
      <div class="xp-parts muted small">${x.parts.filter((p) => p[1]).map(([n, v]) => `<span>${n} <b>+${v.toLocaleString('es-ES')}</b></span>`).join('')}</div>

      ${weekly ? `
      <div class="card weekly ${weekly.accepted ? 'is-accepted' : ''}">
        <div class="weekly-k">⭐ RETO DE LA SEMANA</div>
        <div class="row between"><b class="weekly-t">${weekly.icon || '🎯'} ${esc(weekly.title)}</b><span class="xp-pill">+${weekly.xp} XP</span></div>
        <div class="muted small">${esc(weekly.why || '')}</div>
        ${weekly.accepted ? (weekly.goal?.completedAt ? '<div class="tr up">✓ ¡Cumplido!</div>' : '<div class="tr up">✓ Aceptado · lo tienes en tus retos activos</div>')
          : `<button class="btn primary full" data-weekly>Aceptar reto de la semana</button>`}
      </div>` : ''}

      <h2 class="section">Mis retos activos</h2>
      ${active.length ? active.map(goalCard).join('') : '<p class="muted small">No tienes retos activos. Acepta alguno de los propuestos o crea el tuyo.</p>'}
      <button class="btn ghost full" data-new-goal>＋ Crear mi propio objetivo</button>

      ${props.length ? `<h2 class="section">🎯 Retos propuestos para ti</h2>
      ${props.map((p, i) => `
        <div class="card prop ${i >= 4 ? 'more-prop' : ''}" ${i >= 4 ? 'hidden' : ''}>
          ${p.levelUp ? '<div class="lvlup">🔼 SIGUIENTE NIVEL</div>' : ''}
          <div class="row between"><b>${p.icon} ${esc(p.title)}</b><span class="xp-pill">+${p.xp} XP</span></div>
          <div class="muted small">${esc(p.why)}</div>
          <div class="muted small">Plazo: ${fmtDate(p.deadline + 'T12:00', { day: 'numeric', month: 'long' })}</div>
          <div class="row gap"><button class="btn ghost sm" data-skip="${i}">No me interesa</button><button class="btn primary sm grow" data-accept="${i}">Aceptar reto</button></div>
        </div>`).join('')}
      ${props.length > 4 ? `<button class="btn ghost full" data-more>Ver ${props.length - 4} retos más</button>` : ''}` : ''}
      <button class="btn ghost full" data-claude>🤖 Pedir retos a Claude</button>
      <p class="muted small center">Los retos se recalculan con tus datos cada vez que entras. Los que descartes vuelven a proponerse, actualizados, a las 2 semanas.</p>

      <h2 class="section">🏁 Próximas carreras</h2>
      ${rc.map(raceCard).join('') || '<p class="muted small">¿Te has apuntado a alguna carrera? Añádela para ver la cuenta atrás y tu objetivo.</p>'}
      <button class="btn ghost full" data-new-race>＋ Añadir carrera</button>

      <h2 class="section">🏅 Logros · ${ach.filter((a) => a.done).length}/${ach.length}</h2>
      <div class="ach-grid">${ach.map((a) => `
        <div class="ach ${a.done ? 'on' : ''}" title="${esc(a.desc)}">
          <div class="ach-i">${a.icon}</div><b>${esc(a.name)}</b><span>${esc(a.desc)}</span>
          ${!a.done && a.target > 1 ? `<div class="progress sm"><div style="width:${(a.cur / a.target) * 100}%"></div></div><span>${a.cur}/${a.target}</span>` : ''}
        </div>`).join('')}</div>

      ${done.length ? `<h2 class="section">✅ Retos cumplidos (${done.length})</h2>
      ${done.slice(0, 10).map((g) => `<div class="card list-card done-goal"><span>${g.icon || '🎯'}</span><div class="grow"><b>${esc(g.title)}</b><div class="muted small">Cumplido el ${fmtDate(g.completedAt, { day: 'numeric', month: 'short' })} · +${g.xp || 250} XP</div></div></div>`).join('')}` : ''}
    </main>`;

  root.querySelectorAll('[data-accept]').forEach((b) => (b.onclick = () => { acceptProposal(props[+b.dataset.accept]); toast('¡Reto aceptado! 💪'); goalsView(root); }));
  root.querySelector('[data-weekly]')?.addEventListener('click', () => { acceptProposal(weekly); toast('⭐ ¡Reto de la semana aceptado!'); goalsView(root); });
  root.querySelector('[data-claude]').onclick = () => {
    const text = claudeGoalsPrompt();
    modal(`<h2>Pedir retos a Claude</h2>
      <p class="muted small">Copia este resumen y pégalo en una conversación con Claude: te propondrá retos a tu medida. Luego puedes crearlos aquí con "Crear mi propio objetivo".</p>
      <textarea class="input mono" rows="10" readonly>${esc(text)}</textarea>
      <div class="row gap end"><button class="btn ghost" data-close>Cerrar</button><button class="btn primary" data-copy>Copiar resumen</button></div>`,
    (el, close) => {
      el.querySelector('[data-close]').onclick = close;
      el.querySelector('[data-copy]').onclick = async () => { const ok = await copyText(text); if (!ok) el.querySelector('textarea').select(); toast(ok ? 'Copiado. Pégalo en Claude 👍' : 'Selecciona el texto y cópialo'); };
    });
  };
  root.querySelector('[data-more]')?.addEventListener('click', (e) => { root.querySelectorAll('.more-prop').forEach((n) => (n.hidden = false)); e.currentTarget.remove(); });
  root.querySelectorAll('[data-skip]').forEach((b) => (b.onclick = () => { dismissProposal(props[+b.dataset.skip].key); goalsView(root); }));
  root.querySelectorAll('[data-goal]').forEach((b) => (b.onclick = () => goalMenu(get(b.dataset.goal), () => goalsView(root))));
  root.querySelector('[data-new-goal]').onclick = () => goalForm(() => goalsView(root));
  root.querySelector('[data-new-race]').onclick = () => raceForm({}, () => goalsView(root));
  root.querySelectorAll('[data-race]').forEach((b) => (b.onclick = () => raceForm(get(b.dataset.race), () => goalsView(root))));
}

function goalCard(g) {
  const p = goalProgress(g);
  const paceTxt = p.pace === 'good' ? '<span class="tr up">A buen ritmo</span>' : p.pace === 'tight' ? '<span class="tr warn">Vas justo</span>' : p.pace === 'late' ? '<span class="tr down">Plazo vencido</span>' : '';
  return `<button class="card goal tap" data-goal="${g.id}">
    <div class="row between"><b>${g.icon || '🎯'} ${esc(g.title)}</b><span class="xp-pill">+${g.xp || 250} XP</span></div>
    <div class="progress"><div style="width:${Math.round(p.pct * 100)}%"></div></div>
    <div class="row between small"><span>${esc(p.label)}</span><span>${paceTxt}${p.daysLeft != null && p.daysLeft >= 0 ? ` <span class="muted">· ${p.daysLeft} días</span>` : ''}</span></div>
    ${p.pace === 'late' || p.pace === 'tight' ? `<div class="small adapt">💡 ${p.pace === 'late' ? 'Se acabó el plazo. Toca para ampliarlo o ajustar la meta.' : 'Vas algo justo. Si lo necesitas, toca para darte más margen.'}</div>` : ''}
    ${!p.pace && p.pct >= 0.8 && !p.done ? '<div class="small adapt good">🔥 ¡Casi lo tienes!</div>' : ''}
  </button>`;
}

function goalMenu(g, done) {
  const p = goalProgress(g);
  const unit = { strength: 'kg', reps: 'reps', consistency: 'entrenos', run_volume: 'km', body: 'kg' }[g.type];
  modal(`<h2>${g.icon || '🎯'} ${esc(g.title)}</h2>
    <p class="muted small">${esc(p.label)}${g.deadline ? ' · plazo ' + fmtDate(g.deadline + 'T12:00', { day: 'numeric', month: 'long' }) : ''}</p>
    <div class="progress"><div style="width:${Math.round(p.pct * 100)}%"></div></div>
    <button class="btn ghost full" data-extend>📅 Ampliar plazo 2 semanas</button>
    <div class="row gap">
      ${g.type === 'run_time'
        ? `<div class="row gap time-in grow"><input class="input" inputmode="numeric" data-m placeholder="min" value="${Math.floor(g.target / 60)}" /><span>:</span><input class="input" inputmode="numeric" data-s placeholder="seg" value="${Math.round(g.target % 60)}" /></div>`
        : `<label class="mini grow">Nueva meta (${unit})<input class="input" inputmode="decimal" data-target value="${String(g.target).replace('.', ',')}" /></label>`}
      <button class="btn ghost" data-retarget>Ajustar meta</button>
    </div>
    <div class="row gap end"><button class="btn danger" data-del>Abandonar</button><button class="btn primary" data-close>Cerrar</button></div>`,
  (el, close) => {
    el.querySelector('[data-close]').onclick = close;
    el.querySelector('[data-extend]').onclick = () => { extendGoal(g, 14); close(); toast('Plazo ampliado 2 semanas'); done(); };
    el.querySelector('[data-retarget]').onclick = () => {
      const t = g.type === 'run_time' ? (num(el.querySelector('[data-m]').value) || 0) * 60 + (num(el.querySelector('[data-s]').value) || 0) : num(el.querySelector('[data-target]').value);
      if (!t) return toast('Pon la nueva meta');
      retargetGoal(g, t); close(); toast('Meta ajustada'); done();
    };
    el.querySelector('[data-del]').onclick = async () => { close(); if (await confirmDialog('¿Abandonar este reto?', 'Abandonar')) { remove(g.id); done(); } };
  });
}

// ---------- Crear objetivo propio ----------
function goalForm(done) {
  const exs = exercises();
  const def = new Date(Date.now() + 42 * DAY).toISOString().slice(0, 10);
  modal(`
    <h2>Nuevo objetivo</h2>
    <label class="label">Tipo<select class="input" data-type>
      <option value="strength">💪 Llegar a un peso en un ejercicio</option>
      <option value="reps">💪 Hacer X repeticiones seguidas</option>
      <option value="consistency">🔥 Número de entrenos de gimnasio</option>
      <option value="run_time">⏱️ Bajar mi marca en una distancia</option>
      <option value="run_volume">🛣️ Kilómetros corridos</option>
      <option value="body">⚖️ Llegar a un peso corporal</option>
    </select></label>
    <label class="label" data-show="strength reps">Ejercicio<select class="input" data-ex>${exs.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select></label>
    <label class="label" data-show="run_time">Distancia<select class="input" data-dist>${DISTANCES.map(([d, l]) => `<option value="${d}" ${d === 10 ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="label" data-show="strength reps consistency run_volume body"><span data-tlabel>Objetivo</span><input class="input" inputmode="decimal" data-target /></label>
    <div class="label" data-show="run_time">Tiempo objetivo
      <div class="row gap time-in"><input class="input" inputmode="numeric" data-h placeholder="h" /><span>:</span><input class="input" inputmode="numeric" data-m placeholder="min" /><span>:</span><input class="input" inputmode="numeric" data-s placeholder="seg" /></div>
    </div>
    <label class="label">Fecha límite<input class="input" type="date" data-deadline value="${def}" /></label>
    <div class="row gap end"><button class="btn ghost" data-cancel>Cancelar</button><button class="btn primary" data-save>Crear</button></div>`,
  (el, close) => {
    const q = (s) => el.querySelector(s);
    const upd = () => {
      const t = q('[data-type]').value;
      el.querySelectorAll('[data-show]').forEach((n) => (n.style.display = n.dataset.show.split(' ').includes(t) ? '' : 'none'));
      q('[data-tlabel]').textContent = { strength: 'Peso objetivo (kg)', reps: 'Repeticiones', consistency: 'Número de entrenos', run_volume: 'Kilómetros', body: 'Peso corporal objetivo (kg)' }[t] || 'Objetivo';
    };
    q('[data-type]').onchange = upd; upd();
    q('[data-cancel]').onclick = close;
    q('[data-save]').onclick = () => {
      const type = q('[data-type]').value;
      const deadline = q('[data-deadline]').value || null;
      const g = { type, deadline, createdAt: new Date().toISOString(), xp: GOAL_XP[type], key: `custom-${Date.now()}` };
      if (type === 'run_time') {
        g.distance = Number(q('[data-dist]').value);
        g.target = (num(q('[data-h]').value) || 0) * 3600 + (num(q('[data-m]').value) || 0) * 60 + (num(q('[data-s]').value) || 0);
        if (!g.target) return toast('Pon el tiempo objetivo');
        g.start = predictTime(g.distance) || null;
        g.icon = '⏱️'; g.title = `${DISTANCES.find((d) => d[0] === g.distance)[1]} en menos de ${fmtDur(g.target)}`;
      } else {
        g.target = num(q('[data-target]').value);
        if (!g.target) return toast('Pon el objetivo');
        if (type === 'strength' || type === 'reps') {
          g.exerciseId = q('[data-ex]').value; const ex = get(g.exerciseId);
          g.icon = '💪'; g.title = type === 'strength' ? `${ex.name} a ${String(g.target).replace('.', ',')} kg` : `${g.target} ${ex.name.toLowerCase()} seguidas`;
          g.start = 0;
        } else if (type === 'consistency') { g.icon = '🔥'; g.title = `${g.target} entrenos`; }
        else if (type === 'body') {
          const cur = latestWeight()?.kg;
          if (!cur) return toast('Apunta antes tu peso actual en Peso corporal');
          g.start = cur; g.icon = '⚖️'; g.title = `Llegar a ${String(g.target).replace('.', ',')} kg`;
        }
        else { g.icon = '🛣️'; g.title = `${String(g.target).replace('.', ',')} km corriendo`; }
      }
      put('goal', g); close(); toast('Objetivo creado 🎯'); done();
    };
  });
}

// ---------- Carreras ----------
function raceCard(r) {
  const days = Math.ceil((new Date(r.date) - Date.now()) / DAY);
  const pred = predictTime(r.distanceKm);
  return `<button class="card race tap" data-race="${r.id}">
    <div class="row between"><b>🏁 ${esc(r.name)}</b><span class="countdown">${days <= 0 ? '¡Hoy!' : `${days} días`}</span></div>
    <div class="muted small">${fmtDate(r.date, { weekday: 'long', day: 'numeric', month: 'long' })} · ${String(r.distanceKm).replace('.', ',')} km</div>
    <div class="row gap small race-nums">
      ${r.targetSec ? `<span>Objetivo <b>${fmtDur(r.targetSec)}</b> (${fmtPace(r.targetSec / r.distanceKm)})</span>` : ''}
      ${pred ? `<span>Hoy harías <b>${fmtDur(pred)}</b></span>` : ''}
    </div>
  </button>`;
}

function raceForm(r, done) {
  const t = r.targetSec || 0;
  modal(`
    <h2>${r.id ? 'Editar' : 'Nueva'} carrera</h2>
    <label class="label">Nombre<input class="input" data-name value="${esc(r.name || '')}" placeholder="Ej: San Silvestre" /></label>
    <div class="row gap">
      <label class="mini">Fecha<input class="input" type="date" data-date value="${r.date ? r.date.slice(0, 10) : ''}" /></label>
      <label class="mini">Distancia (km)<input class="input" inputmode="decimal" data-dist value="${r.distanceKm ? String(r.distanceKm).replace('.', ',') : '10'}" /></label>
    </div>
    <div class="label">Tiempo objetivo (opcional)
      <div class="row gap time-in"><input class="input" inputmode="numeric" data-h placeholder="h" value="${t ? Math.floor(t / 3600) : ''}" /><span>:</span><input class="input" inputmode="numeric" data-m placeholder="min" value="${t ? Math.floor((t % 3600) / 60) : ''}" /><span>:</span><input class="input" inputmode="numeric" data-s placeholder="seg" value="${t ? t % 60 : ''}" /></div>
    </div>
    <div class="row gap end">${r.id ? '<button class="btn danger" data-del>Borrar</button>' : ''}<button class="btn ghost" data-cancel>Cancelar</button><button class="btn primary" data-save>Guardar</button></div>`,
  (el, close) => {
    const q = (s) => el.querySelector(s);
    q('[data-cancel]').onclick = close;
    q('[data-save]').onclick = () => {
      const name = q('[data-name]').value.trim(); const date = q('[data-date]').value; const dist = num(q('[data-dist]').value);
      if (!name || !date || !dist) return toast('Pon nombre, fecha y distancia');
      const targetSec = (num(q('[data-h]').value) || 0) * 3600 + (num(q('[data-m]').value) || 0) * 60 + (num(q('[data-s]').value) || 0);
      put('race', { ...r, name, date: new Date(date + 'T09:00').toISOString(), distanceKm: dist, targetSec: targetSec || null });
      close(); done();
    };
    q('[data-del]')?.addEventListener('click', async () => { close(); if (await confirmDialog(`¿Borrar "${r.name}"?`)) { remove(r.id); done(); } });
  });
}

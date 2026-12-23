// Pantallas del módulo de correr
import { get, put, remove } from '../store.js';
import { esc, header, num, fmtDate, confirmDialog, modal, toast, copyText } from '../ui.js';
import { lineChart, barChart, destroyCharts } from '../charts.js';
import { RUN_TYPES, typeInfo, runs, shoes, pace, fmtPace, fmtDur, fmtKm, shoeKm, weeklyKm, monthlyKm, bestMarks, longestRun, DISTANCES, manualPRFor } from './stats.js';
import { runInsights, runClaudeSummary } from './coach.js';
import { notifyCompletions } from '../goals/views.js';

const FEEL = ['😫', '😕', '😐', '🙂', '💪'];

const runTabs = (active) => `
  <nav class="tabbar">
    ${[['#/run', '🏃', 'Correr', 'home'], ['#/run/history', '🗓️', 'Historial', 'history'], ['#/run/progress', '📈', 'Progreso', 'progress'], ['#/run/shoes', '👟', 'Zapatillas', 'shoes']]
      .map(([href, ic, label, key]) => `<a href="${href}" class="${active === key ? 'active' : ''}"><span>${ic}</span>${label}</a>`).join('')}
  </nav>`;

const runRow = (r) => {
  const t = typeInfo(r.type);
  return `<a class="card tap list-card" href="#/run/edit/${r.id}">
    <div class="date-badge"><b>${new Date(r.date).getDate()}</b><span>${fmtDate(r.date, { month: 'short' })}</span></div>
    <div class="grow"><b>${fmtKm(r.distanceKm)}</b> <span class="muted">· ${fmtDur(r.durationSec)} · ${fmtPace(pace(r))}</span>
      <div class="muted small">${t[2]} ${t[1]}${r.feeling ? ' · ' + FEEL[r.feeling - 1] : ''}${r.notes ? ' · ' + esc(r.notes.slice(0, 40)) : ''}</div></div>
    <span class="chev">›</span></a>`;
};

// ---------- INICIO ----------
export function runHome(root) {
  notifyCompletions();
  const rs = runs();
  const w = weeklyKm(1)[0];
  const m = monthlyKm(1)[0];
  const tips = runInsights();
  root.innerHTML = `
    ${header('Correr', { back: '#/train' })}
    <main class="page">
      <div class="stats-row">
        <div class="stat"><div class="stat-v">${Number(w.km).toLocaleString('es-ES', { maximumFractionDigits: 1 })}</div><div class="stat-l">km esta semana</div></div>
        <div class="stat"><div class="stat-v">${Number(m.km).toLocaleString('es-ES', { maximumFractionDigits: 0 })}</div><div class="stat-l">km este mes</div></div>
        <div class="stat"><div class="stat-v">${rs.length}</div><div class="stat-l">salidas totales</div></div>
      </div>
      <a class="btn primary full big" href="#/run/new">＋ Registrar carrera</a>
      ${rs.length ? `<h2 class="section">Últimas salidas</h2>${rs.slice(0, 4).map(runRow).join('')}` : ''}
      <h2 class="section">Tu entrenador dice</h2>
      <div class="card">${tips.slice(0, 6).map((t) => `<div class="tip ${t.tone}"><span class="tip-i">${t.icon}</span><span>${esc(t.text)}</span></div>`).join('')}</div>
      <button class="btn ghost full" data-claude>🤖 Pedir análisis a Claude</button>
    </main>
    ${runTabs('home')}`;
  root.querySelector('[data-claude]').onclick = () => {
    const text = runClaudeSummary(28);
    modal(`<h2>Análisis con Claude</h2>
      <p class="muted small">Resumen de tus últimas 4 semanas corriendo. Cópialo y pégalo en una conversación con Claude.</p>
      <textarea class="input mono" rows="10" readonly>${esc(text)}</textarea>
      <div class="row gap end"><button class="btn ghost" data-close>Cerrar</button><button class="btn primary" data-copy>Copiar resumen</button></div>`,
    (el, close) => {
      el.querySelector('[data-close]').onclick = close;
      el.querySelector('[data-copy]').onclick = async () => { const ok = await copyText(text); if (!ok) el.querySelector('textarea').select(); toast(ok ? 'Copiado. Pégalo en Claude 👍' : 'Selecciona el texto y cópialo'); };
    });
  };
}

// ---------- REGISTRAR / EDITAR ----------
function localInput(iso) {
  const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function runForm(root, { id, date }) {
  const existing = id ? get(id) : null;
  if (id && !existing) { location.hash = '#/run'; return; }
  const r = existing ? { ...existing } : { date: date ? (() => { const [y, m, d] = date.split('-').map(Number); return new Date(y, m - 1, d, 19, 0).toISOString(); })() : new Date().toISOString(), type: 'rodaje', distanceKm: null, durationSec: null, feeling: null, shoeId: shoes().find((s) => !s.retired && s.isDefault)?.id || null };
  const h = r.durationSec ? Math.floor(r.durationSec / 3600) : '';
  const mi = r.durationSec ? Math.floor((r.durationSec % 3600) / 60) : '';
  const s = r.durationSec ? Math.round(r.durationSec % 60) : '';
  const activeShoes = shoes().filter((x) => !x.retired || x.id === r.shoeId);
  const showExtra = r.elevation || r.avgHr;

  root.innerHTML = `
    ${header(existing ? 'Editar carrera' : 'Nueva carrera', { back: existing ? '#/run/history' : '#/run' })}
    <main class="page">
      <label class="label">Fecha y hora<input class="input" type="datetime-local" data-date value="${localInput(r.date)}" /></label>
      <div class="row gap">
        <label class="mini big-in">Distancia (km)<input class="input" inputmode="decimal" data-dist value="${r.distanceKm ?? ''}" placeholder="0,00" /></label>
      </div>
      <div class="label">Tiempo
        <div class="row gap time-in">
          <input class="input" inputmode="numeric" data-h value="${h}" placeholder="h" /><span>:</span>
          <input class="input" inputmode="numeric" data-m value="${mi}" placeholder="min" /><span>:</span>
          <input class="input" inputmode="numeric" data-s value="${s}" placeholder="seg" />
        </div>
      </div>
      <div class="card pace-card"><span class="muted small">Ritmo medio</span><b data-pace>–</b></div>
      <div class="label">Tipo de salida
        <div class="chips">${RUN_TYPES.map(([k, l, ic]) => `<button class="chip ${r.type === k ? 'on' : ''}" data-type="${k}">${ic} ${l}</button>`).join('')}</div>
      </div>
      <div class="label">Sensaciones
        <div class="feel">${FEEL.map((f, i) => `<button class="feel-b ${r.feeling === i + 1 ? 'on' : ''}" data-feel="${i + 1}">${f}</button>`).join('')}</div>
      </div>
      ${activeShoes.length ? `<label class="label">Zapatillas<select class="input" data-shoe><option value="">—</option>${activeShoes.map((x) => `<option value="${x.id}" ${r.shoeId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : ''}
      <details class="card" ${showExtra ? 'open' : ''}><summary>Más datos (opcional)</summary>
        <div class="row gap mt">
          <label class="mini">Desnivel + (m)<input class="input" inputmode="numeric" data-elev value="${r.elevation ?? ''}" /></label>
          <label class="mini">Pulsaciones medias<input class="input" inputmode="numeric" data-hr value="${r.avgHr ?? ''}" /></label>
        </div>
      </details>
      <label class="label">Notas<textarea class="input" rows="2" data-notes placeholder="Recorrido, cómo fue, molestias…">${esc(r.notes || '')}</textarea></label>
      <div class="row gap mt">
        ${existing ? '<button class="btn danger" data-del>Borrar</button>' : ''}
        <button class="btn primary grow" data-save>Guardar carrera</button>
      </div>
    </main>`;

  const q = (sel) => root.querySelector(sel);
  const readDur = () => ((num(q('[data-h]').value) || 0) * 3600) + ((num(q('[data-m]').value) || 0) * 60) + (num(q('[data-s]').value) || 0);
  const updPace = () => { const d = num(q('[data-dist]').value), t = readDur(); q('[data-pace]').textContent = d && t ? fmtPace(t / d) : '–'; };
  ['[data-dist]', '[data-h]', '[data-m]', '[data-s]'].forEach((sel) => (q(sel).oninput = updPace));
  updPace();
  root.querySelectorAll('[data-type]').forEach((b) => (b.onclick = () => { r.type = b.dataset.type; root.querySelectorAll('[data-type]').forEach((x) => x.classList.toggle('on', x === b)); }));
  root.querySelectorAll('[data-feel]').forEach((b) => (b.onclick = () => { r.feeling = +b.dataset.feel; root.querySelectorAll('[data-feel]').forEach((x) => x.classList.toggle('on', x === b)); }));

  q('[data-save]').onclick = () => {
    const dist = num(q('[data-dist]').value), dur = readDur();
    if (!dist || dist <= 0) { toast('Escribe la distancia'); q('[data-dist]').focus(); return; }
    if (!dur) { toast('Escribe el tiempo'); q('[data-m]').focus(); return; }
    const dv = q('[data-date]').value;
    Object.assign(r, {
      date: dv ? new Date(dv).toISOString() : r.date,
      distanceKm: Math.round(dist * 100) / 100,
      durationSec: Math.round(dur),
      shoeId: q('[data-shoe]')?.value || null,
      elevation: num(q('[data-elev]').value),
      avgHr: num(q('[data-hr]').value),
      notes: q('[data-notes]').value.trim()
    });
    const isNew = !existing;
    const prevMarks = isNew ? bestMarks() : null;
    const prevLongest = isNew ? longestRun() : null;
    const newId = put('run', r);
    if (isNew) {
      const pr = bestMarks().find((m) => m.best?.id === newId && prevMarks.find((x) => x.d === m.d)?.best);
      if (pr) toast(`🏆 ¡Nuevo récord en ${pr.label}!`, 3500);
      else if (prevLongest && r.distanceKm > prevLongest.distanceKm) toast('🏆 ¡Tu salida más larga!', 3500);
      else toast('Carrera guardada ✅');
    } else toast('Cambios guardados ✅');
    location.hash = date ? `#/train/day/${date}` : '#/run';
  };
  q('[data-del]')?.addEventListener('click', async () => {
    if (await confirmDialog('¿Borrar esta carrera?')) { remove(existing.id); location.hash = '#/run/history'; }
  });
}

// ---------- HISTORIAL ----------
export function runHistory(root) {
  const rs = runs();
  const by = {};
  rs.forEach((r) => (by[fmtDate(r.date, { month: 'long', year: 'numeric' })] ||= []).push(r));
  root.innerHTML = `
    ${header('Historial', { back: '#/run', right: '<a class="icon-btn" href="#/run/new" aria-label="Nueva">＋</a>' })}
    <main class="page">
      ${rs.length ? Object.entries(by).map(([m, list]) => {
        const km = list.reduce((a, r) => a + r.distanceKm, 0);
        return `<h2 class="section cap">${esc(m)} · ${fmtKm(km, 1)} · ${list.length} salidas</h2>${list.map(runRow).join('')}`;
      }).join('') : '<div class="empty">🏃<p>Aquí aparecerán tus carreras.</p></div>'}
    </main>
    ${runTabs('history')}`;
}

// ---------- PROGRESO ----------
export function runProgress(root) {
  destroyCharts();
  const w = weeklyKm(12);
  const m = monthlyKm(12);
  const marks = bestMarks();
  const lr = longestRun();
  const paced = runs().filter((r) => pace(r)).slice(0, 30).reverse();
  root.innerHTML = `
    ${header('Progreso', { back: '#/run' })}
    <main class="page">
      <h2 class="section">Mejores marcas</h2>
      <div class="card">
        ${marks.map((x) => `<button class="row between mark mark-btn" data-mark="${x.d}"><span>${x.label}</span>${x.best ? `<span class="right"><b>${fmtDur(x.time)}</b> <span class="muted small">${fmtPace(x.time / x.d)}${x.manual ? ' · ✍️ anterior' : x.exact ? '' : ' · est.'}</span>${x.date ? `<br><span class="muted small">${fmtDate(x.date, { day: 'numeric', month: 'short', year: 'numeric' })}</span>` : ''}</span>` : '<span class="muted small">＋ añadir</span>'}</button>`).join('')}
        ${lr ? `<div class="row between mark"><span>Salida más larga</span><b>${fmtKm(lr.distanceKm)}</b></div>` : ''}
        <p class="muted small">Toca una distancia para apuntar una marca tuya de antes de la app. Siempre se muestra la mejor: si luego la superas en una carrera, se actualiza sola. "✍️ anterior" = marca apuntada a mano · "est." = estimada de una salida algo más larga, al mismo ritmo.</p>
      </div>
      <h2 class="section">Km por semana</h2>
      <div class="card chart-card"><canvas data-c1></canvas></div>
      <h2 class="section">Km por mes</h2>
      <div class="card chart-card"><canvas data-c2></canvas></div>
      ${paced.length > 1 ? `<h2 class="section">Ritmo de tus últimas salidas (min/km)</h2><div class="card chart-card"><canvas data-c3></canvas></div><p class="muted small">Más arriba = más rápido.</p>` : ''}
    </main>
    ${runTabs('progress')}`;
  root.querySelectorAll('[data-mark]').forEach((b) => (b.onclick = () => prForm(Number(b.dataset.mark), () => runProgress(root))));
  const wl = w.map((x) => x.start.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }));
  barChart(root.querySelector('[data-c1]'), wl, w.map((x) => Math.round(x.km * 10) / 10), { color: '#60a5fa', unit: ' km' });
  barChart(root.querySelector('[data-c2]'), m.map((x) => x.label), m.map((x) => Math.round(x.km)), { color: '#4ade80', unit: ' km' });
  if (paced.length > 1) {
    const c = lineChart(root.querySelector('[data-c3]'), paced.map((r) => fmtDate(r.date, { day: 'numeric', month: 'short' })), paced.map((r) => Math.round(pace(r)) / 60), { color: '#fbbf24', fill: false });
    c.options.plugins.tooltip.callbacks.label = (ctx) => ' ' + fmtPace(ctx.parsed.y * 60);
    c.options.scales.y.reverse = true;
    c.options.scales.y.ticks.callback = (v) => fmtPace(v * 60).replace(' /km', '');
    c.update();
  }
  return destroyCharts;
}

// ---------- MARCAS ANTERIORES (a mano) ----------
function prForm(d, done) {
  const label = DISTANCES.find((x) => x[0] === d)?.[1] || `${d} km`;
  const cur = manualPRFor(d);
  const best = bestMarks().find((m) => m.d === d);
  const t = cur?.timeSec || 0;
  modal(`
    <h2>Marca de ${esc(label)}</h2>
    ${best?.best ? `<p class="muted small">Tu mejor marca ahora: <b>${fmtDur(best.time)}</b> ${best.manual ? '(apuntada a mano)' : '(de una carrera registrada)'}</p>` : ''}
    <p class="small">Apunta tu mejor tiempo de antes de usar la app. Si una carrera registrada es mejor, se mostrará esa.</p>
    <div class="label">Tiempo
      <div class="row gap time-in"><input class="input" inputmode="numeric" data-h placeholder="h" value="${t >= 3600 ? Math.floor(t / 3600) : ''}" /><span>:</span><input class="input" inputmode="numeric" data-m placeholder="min" value="${t ? Math.floor((t % 3600) / 60) : ''}" /><span>:</span><input class="input" inputmode="numeric" data-s placeholder="seg" value="${t ? Math.round(t % 60) : ''}" /></div>
    </div>
    <label class="label">Fecha aproximada (opcional)<input class="input" type="date" data-date value="${cur?.date ? cur.date.slice(0, 10) : ''}" /></label>
    <label class="label">Nota (opcional)<input class="input" data-note value="${esc(cur?.note || '')}" placeholder="Ej: carrera popular de mi barrio" /></label>
    <div class="row gap end">${cur ? '<button class="btn danger" data-del>Borrar</button>' : ''}<button class="btn ghost" data-c>Cancelar</button><button class="btn primary" data-save>Guardar</button></div>`,
  (el, close) => {
    const q = (s) => el.querySelector(s);
    q('[data-c]').onclick = close;
    q('[data-save]').onclick = () => {
      const sec = (num(q('[data-h]').value) || 0) * 3600 + (num(q('[data-m]').value) || 0) * 60 + (num(q('[data-s]').value) || 0);
      if (!sec) return toast('Pon el tiempo');
      const pc = sec / d;
      if (pc < 150 || pc > 900) return toast('Ese tiempo no parece correcto para esa distancia');
      const date = q('[data-date]').value ? new Date(q('[data-date]').value + 'T12:00').toISOString() : null;
      put('runpr', { ...(cur || {}), distance: d, timeSec: Math.round(sec), date, note: q('[data-note]').value.trim() });
      close(); toast(`Marca de ${label} guardada ✅`); done();
    };
    q('[data-del]')?.addEventListener('click', async () => { close(); if (await confirmDialog(`¿Borrar tu marca anterior de ${label}?`)) { remove(cur.id); done(); } });
  });
}

// ---------- ZAPATILLAS ----------
export function shoesView(root) {
  const list = shoes();
  root.innerHTML = `
    ${header('Zapatillas', { back: '#/run', right: '<button class="icon-btn" data-new aria-label="Nuevas">＋</button>' })}
    <main class="page">
      ${list.length ? list.map((s) => {
        const km = shoeKm(s.id), lim = s.limitKm || 700, pct = Math.min(100, (km / lim) * 100);
        return `<button class="card tap shoe ${s.retired ? 'retired' : ''}" data-edit="${s.id}">
          <div class="row between"><b>👟 ${esc(s.name)}${s.isDefault ? ' <span class="badge">por defecto</span>' : ''}${s.retired ? ' <span class="badge">retiradas</span>' : ''}</b><span>${Math.round(km)} / ${lim} km</span></div>
          <div class="hbar-track"><div class="hbar-fill ${pct >= 100 ? 'over' : pct >= 85 ? 'near' : ''}" style="width:${pct}%"></div></div>
        </button>`; }).join('') : '<div class="empty">👟<p>Añade tus zapatillas para saber cuántos km llevan y cuándo cambiarlas.</p></div>'}
      <button class="btn primary full" data-new>＋ Añadir zapatillas</button>
    </main>
    ${runTabs('shoes')}`;
  root.querySelectorAll('[data-new]').forEach((b) => (b.onclick = () => shoeForm({}, () => shoesView(root))));
  root.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => shoeForm(get(b.dataset.edit), () => shoesView(root))));
}

function shoeForm(s, done) {
  modal(`
    <h2>${s.id ? 'Editar' : 'Nuevas'} zapatillas</h2>
    <label class="label">Nombre<input class="input" data-name value="${esc(s.name || '')}" placeholder="Ej: Nike Pegasus 41" /></label>
    <div class="row gap">
      <label class="mini">Km que ya tenían<input class="input" inputmode="decimal" data-start value="${s.startKm ?? 0}" /></label>
      <label class="mini">Límite de km<input class="input" inputmode="numeric" data-limit value="${s.limitKm ?? 700}" /></label>
    </div>
    <label class="row gap"><input type="checkbox" data-def ${s.isDefault ? 'checked' : ''}/> Usar por defecto al registrar carreras</label>
    ${s.id ? `<label class="row gap"><input type="checkbox" data-ret ${s.retired ? 'checked' : ''}/> Retiradas (ya no las uso)</label>` : ''}
    <div class="row gap end">${s.id ? '<button class="btn danger" data-del>Borrar</button>' : ''}<button class="btn ghost" data-cancel>Cancelar</button><button class="btn primary" data-save>Guardar</button></div>`,
  (el, close) => {
    el.querySelector('[data-cancel]').onclick = close;
    el.querySelector('[data-save]').onclick = () => {
      const name = el.querySelector('[data-name]').value.trim();
      if (!name) return el.querySelector('[data-name]').focus();
      const isDefault = el.querySelector('[data-def]').checked;
      if (isDefault) shoes().filter((x) => x.isDefault && x.id !== s.id).forEach((x) => put('shoe', { ...x, isDefault: false }));
      put('shoe', { ...s, name, startKm: num(el.querySelector('[data-start]').value) || 0, limitKm: num(el.querySelector('[data-limit]').value) || 700, isDefault, retired: el.querySelector('[data-ret]')?.checked || false });
      close(); done();
    };
    el.querySelector('[data-del]')?.addEventListener('click', async () => {
      close();
      if (await confirmDialog(`¿Borrar "${s.name}"? Las carreras no se borran.`)) { remove(s.id); done(); }
    });
  });
}

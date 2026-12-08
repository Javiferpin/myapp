// Pantallas de Finanzas
import { get, put, remove } from '../store.js';
import { esc, header, num, toast, confirmDialog, sparkline, modal } from '../ui.js';
import { lineChart, barChart, destroyCharts } from '../charts.js';
import {
  settings, saveSettings, accounts, snapshots, snapshotFor, monthKey, monthLabel, prevMonth, fixedTotal, expectedIncome,
  totalOf, liquidOf, investOf, analyzeMonth, analyses, averages, monthlySpend, projection, ACCOUNT_TYPES, typeOf, equityPct, accountFee
} from './engine.js';

// ---------- Formato y privacidad ----------
export const isPrivate = () => localStorage.getItem('myapp:private') === '1';
export function applyPrivacy() { document.body.classList.toggle('private', isPrivate()); }
const eur = (n, { sign = false, d = 0 } = {}) => {
  if (n == null || !isFinite(n)) return '–';
  const s = Math.abs(n).toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d });
  return `<span class="m">${n < 0 ? '−' : sign && n > 0 ? '+' : ''}${s} €</span>`;
};
const pct = (x) => (x == null || !isFinite(x) ? '–' : `${Math.round(x * 100)} %`);
const inVal = (n) => (n == null || n === '' ? '' : String(n).replace('.', ','));
const eyeBtn = () => `<button class="icon-btn" data-eye aria-label="Ocultar cantidades">${isPrivate() ? '🙈' : '👁️'}</button>`;
function bindEye(root, redraw) {
  root.querySelector('[data-eye]')?.addEventListener('click', () => { localStorage.setItem('myapp:private', isPrivate() ? '0' : '1'); applyPrivacy(); redraw(); });
}

/** Mes que toca actualizar: el actual a partir del día 20, si no el anterior si falta */
export function dueMonth() {
  const now = new Date(); const cur = monthKey(now); const prev = prevMonth(cur);
  if (now.getDate() >= 20) return cur;
  return snapshotFor(prev) ? cur : prev;
}
/** ¿Toca ya actualizar? Solo si ese mes no está hecho y han pasado ≥ 20 días desde la última actualización */
export function updateReady() {
  const due = dueMonth();
  if (snapshotFor(due)) return { due, ready: false, done: true };
  const last = snapshots().at(-1);
  const days = last?.date ? (Date.now() - new Date(last.date)) / 86400000 : 99;
  return { due, ready: days >= 20, done: false, days };
}

// ---------- INICIO ----------
export function moneyHome(root) {
  applyPrivacy();
  destroyCharts();
  const s = settings();
  if (!s.setup) return setupView(root);
  const snaps = snapshots();
  const last = snaps.at(-1);
  const an = analyses();
  const lastA = [...an].reverse().find((a) => !a.baseline) || null;
  const av = averages(6);
  const upd = updateReady();
  const due = upd.due;
  const dueDone = upd.done;
  const total = last ? totalOf(last) : 0;
  const prevT = snaps.length > 1 ? totalOf(snaps.at(-2)) : null;
  const spend = monthlySpend();
  const liquid = last ? liquidOf(last) : 0;
  const cushion = spend.value ? liquid / spend.value : null;
  const accs = accounts();
  const bestRate = Math.max(0, ...accs.filter((a) => a.type === 'savings').map((a) => a.rate || 0));
  const idle = last ? accs.filter((a) => a.type === 'cash' && !a.rate).reduce((x, a) => x + (Number(last.balances?.[a.id]) || 0), 0) : 0;
  const idleExtra = Math.max(0, idle - spend.value);
  const monthlySave = av?.saved > 0 ? av.saved : s.monthlyEstimate || null;
  const proj = (y, r) => (monthlySave ? projection(y, { monthly: monthlySave, investReturn: r, savingsRate: bestRate / 100 }) : null);

  root.innerHTML = `
    ${header('Finanzas', { back: '#/', right: `${eyeBtn()}<a class="icon-btn" href="#/money/settings" aria-label="Ajustes">⚙︎</a>` })}
    <main class="page">
      <section class="card worth">
        <div class="muted small">Patrimonio total</div>
        <div class="row between"><div class="worth-v">${eur(total)}</div>${snaps.length > 1 ? `<div class="spark-m">${sparkline(snaps.slice(-12).map(totalOf), { w: 110, h: 36, color: '#4ade80' })}</div>` : ''}</div>
        ${prevT != null ? `<div class="small ${total >= prevT ? 'up-c' : 'down-c'}">${eur(total - prevT, { sign: true })} respecto a ${monthLabel(snaps.at(-2).month)}</div>` : `<div class="muted small">Punto de partida: ${monthLabel(last.month)}</div>`}
        <div class="alloc">${accs.map((a) => { const v = Number(last?.balances?.[a.id]) || 0; return total ? `<div class="alloc-seg ${a.type}" style="flex:${v}" title="${esc(a.name)}"></div>` : ''; }).join('')}</div>
        <div class="acc-list">${accs.map((a) => { const v = Number(last?.balances?.[a.id]) || 0; return `
          <div class="acc-row"><span>${typeOf(a.type)[2]} ${esc(a.name)}${a.rate ? ` <span class="muted small">${inVal(a.rate)}%</span>` : ''}</span><b>${eur(v)}</b><span class="muted small">${total ? Math.round((v / total) * 100) : 0}%</span></div>`; }).join('')}</div>
      </section>

      ${dueDone ? `<a class="btn ghost full big" href="#/money/update/${due}">✎ Editar saldos de ${monthLabel(due)}</a>`
        : upd.ready ? `<a class="btn primary full big" href="#/money/update/${due}">📝 Actualizar saldos de ${monthLabel(due)}</a>
          <p class="muted small center">Hazlo justo después de cobrar la nómina: 2 minutos y la app calcula el resto.</p>`
        : `<div class="card next-upd"><b>📅 Próxima actualización: cuando cobres la nómina de ${monthLabel(due)}</b>
          <div class="muted small">Ese día actualiza tus saldos y verás cuánto has ahorrado y gastado. Si quieres corregir tus saldos actuales, toca el mes en el historial.</div>
          <a class="small" href="#/money/update/${due}">¿Ya has cobrado? Actualizar ahora ›</a></div>`}

      ${lastA ? `
      <h2 class="section cap">${monthLabel(lastA.snap.month)}</h2>
      ${lastA.unchanged ? `<div class="card warn-card">⚠️ <b>Los saldos son iguales que el mes anterior.</b><div class="small">Por eso parece que te has gastado todo. ¿Lo actualizaste antes de cobrar? Corrige los saldos (o borra el mes) en <a href="#/money/update/${lastA.snap.month}">Editar ${monthLabel(lastA.snap.month)}</a>.</div></div>` : ''}
      <div class="card month-card">
        <div class="mc-top">
          <div><div class="muted small">Has ahorrado</div><div class="mc-v ${lastA.saved >= 0 ? 'up-c' : 'down-c'}">${eur(lastA.saved)}</div></div>
          <div class="right"><div class="muted small">Tasa de ahorro</div><div class="mc-v">${pct(lastA.rate)}</div></div>
        </div>
        <div class="bar-split">
          <div class="bs fixed" style="flex:${Math.max(0, lastA.fixed)}"></div><div class="bs var" style="flex:${Math.max(0, lastA.variable || 0)}"></div>${lastA.big ? `<div class="bs big" style="flex:${lastA.big}"></div>` : ''}<div class="bs saved" style="flex:${Math.max(0, lastA.saved)}"></div>
        </div>
        <div class="mc-rows">
          <div><span>Ingresos</span><b>${eur(lastA.income)}</b></div>
          <div><span><i class="dot fixed"></i>Gastos fijos</span><b>${eur(lastA.fixed)}</b></div>
          <div><span><i class="dot var"></i>Gasto variable (súper, ocio…)</span><b>${eur(lastA.variable)}</b></div>
          ${lastA.big ? `<div><span><i class="dot big"></i>Gastos grandes</span><b>${eur(lastA.big)}</b></div>` : ''}
          <div><span><i class="dot saved"></i>Ahorrado</span><b>${eur(lastA.saved)}</b></div>
          <div class="sep"><span>Aportado a inversión</span><b>${eur(lastA.contrib)}</b></div>
          <div><span>Inversiones (mercado)</span><b class="${lastA.market >= 0 ? 'up-c' : 'down-c'}">${eur(lastA.market, { sign: true })}</b></div>

        </div>
      </div>` : snaps.length === 1 ? `
      <div class="card"><b>🚀 Punto de partida guardado</b><p class="muted small">El mes que viene, justo después de cobrar, actualiza tus saldos y verás cuánto has ahorrado, cuánto has gastado y cómo van tus inversiones.</p></div>` : ''}

      <a class="card tap list-card calc-link" href="#/money/calc"><span class="ind-i">🧮</span><div class="grow"><b>Calculadora de inversiones</b><div class="muted small">Prueba aportaciones, años y rentabilidades y compara escenarios</div></div><span class="chev">›</span></a>

      <h2 class="section">Indicadores</h2>
      <div class="card ind">
        <div class="ind-row"><span class="ind-i">🛟</span><div class="grow"><b>Colchón de emergencia: ${cushion != null ? `${cushion.toLocaleString('es-ES', { maximumFractionDigits: 1 })} meses` : '–'}</b>
          <div class="muted small">Tu dinero líquido (${eur(liquid)}) cubre ese tiempo de gastos (${eur(spend.value)}/mes${spend.real ? ', media real' : ', estimado'}). Lo habitual que se recomienda son 3–6 meses.</div></div></div>
        ${idleExtra > 0 && bestRate > 0 ? `<div class="ind-row"><span class="ind-i">💤</span><div class="grow"><b>Dinero parado: ${eur(idle)}</b>
          <div class="muted small">En cuentas sin remunerar. Dejando un mes de gastos ahí, el resto (${eur(idleExtra)}) al ${inVal(bestRate)}% de tu cuenta remunerada generaría unos ${eur(idleExtra * bestRate / 100)} al año.</div></div></div>` : ''}
        ${av ? `<div class="ind-row"><span class="ind-i">📊</span><div class="grow"><b>Media de ${av.months} ${av.months === 1 ? 'mes' : 'meses'}: ahorras ${eur(av.saved)} (${pct(av.rate)})</b>
          <div class="muted small">Gastas de media ${eur(av.spent)} al mes, de los que ${eur(av.variable)} son variables.</div></div></div>` : ''}
        ${monthlySave ? `<div class="ind-row"><span class="ind-i">🔭</span><div class="grow"><b>Proyección ahorrando ${eur(monthlySave)}/mes${av?.saved > 0 ? '' : ' (estimado)'}</b>
          <div class="proj">
            <div></div><div class="muted small">Sin rentabilidad</div><div class="muted small">Inversiones al 5%*</div>
            <div class="muted small">5 años</div><b>${eur(proj(5, 0))}</b><b>${eur(proj(5, 0.05))}</b>
            <div class="muted small">10 años</div><b>${eur(proj(10, 0))}</b><b>${eur(proj(10, 0.05))}</b>
          </div>
          <div class="muted small">*Supuesto ilustrativo, no garantizado: las inversiones pueden subir o bajar.</div></div></div>` : ''}
      </div>

      ${an.length === 1 ? `<h2 class="section">Meses</h2><a class="card tap list-card" href="#/money/update/${an[0].snap.month}"><div class="grow"><b class="cap">${monthLabel(an[0].snap.month)}</b><div class="muted small">Punto de partida · toca para corregir saldos</div></div><b>${eur(an[0].total)}</b><span class="chev">›</span></a>` : ''}
      ${an.length > 1 ? `
      <h2 class="section">Evolución del patrimonio</h2>
      <div class="card chart-card m-chart"><canvas data-c1></canvas></div>
      ${an.filter((a) => !a.baseline).length > 1 ? `<h2 class="section">Ahorro por mes</h2><div class="card chart-card m-chart"><canvas data-c2></canvas></div>` : ''}
      <h2 class="section">Meses</h2>
      ${[...an].reverse().map((a) => `<a class="card tap list-card" href="#/money/update/${a.snap.month}">
        <div class="grow"><b class="cap">${monthLabel(a.snap.month)}</b>
          <div class="muted small">${a.baseline ? 'Punto de partida' : `Ahorrado ${eur(a.saved)} · ${pct(a.rate)} · gastado ${eur(a.spent)}`}</div></div>
        <b>${eur(a.total)}</b><span class="chev">›</span></a>`).join('')}` : ''}
      <p class="muted small center mt">Datos orientativos calculados a partir de tus saldos. No es asesoramiento financiero.</p>
    </main>`;
  bindEye(root, () => moneyHome(root));
  if (an.length > 1) {
    const labels = an.map((a) => monthLabel(a.snap.month, false));
    const c1 = lineChart(root.querySelector('[data-c1]'), labels, an.map((a) => Math.round(a.total)), { unit: ' €' });
    const real = an.filter((a) => !a.baseline);
    if (real.length > 1) barChart(root.querySelector('[data-c2]'), real.map((a) => monthLabel(a.snap.month, false)), real.map((a) => Math.round(a.saved)), { unit: ' €', color: '#4ade80' });
    void c1;
  }
  return destroyCharts;
}

// ---------- PUESTA EN MARCHA ----------
function setupView(root) {
  const s = settings();
  const accs = accounts();
  const rows = accs.length ? accs.map((a) => ({ ...a })) : [{ name: '', type: 'cash' }, { name: '', type: 'savings' }, { name: '', type: 'invest' }];
  const fixed = s.fixed?.length ? s.fixed.map((f) => ({ ...f })) : [{ name: 'Piso y gastos', amount: null }, { name: '', amount: null }];
  const draw = () => {
    root.innerHTML = `
      ${header('Finanzas', { back: '#/' })}
      <main class="page">
        <div class="card setup-intro"><b>💰 Vamos a configurarlo (2 minutos)</b>
          <p class="muted small">Solo una vez. Después, cada mes solo actualizarás los saldos. Tus cifras se guardan en tu base de datos privada.</p></div>

        <h2 class="section">1 · Tu sueldo</h2>
        <div class="card">
          <div class="row gap">
            <label class="mini">Sueldo neto al mes (€)<input class="input" inputmode="decimal" data-salary value="${inVal(s.salary)}" placeholder="0" /></label>
            <label class="mini">Pagas<select class="input" data-payments><option value="14" ${s.payments !== 12 ? 'selected' : ''}>14 (extra jun y dic)</option><option value="12" ${s.payments === 12 ? 'selected' : ''}>12</option></select></label>
          </div>
          <label class="mini">Lo que sueles ahorrar/aportar al mes, aprox. (€)<input class="input" inputmode="decimal" data-estimate value="${inVal(s.monthlyEstimate)}" placeholder="Ej: 700" /></label>
        </div>

        <h2 class="section">2 · Gastos fijos al mes</h2>
        <div class="card">${fixed.map((f, i) => `
          <div class="row gap fx-row"><input class="input grow" data-fn="${i}" value="${esc(f.name || '')}" placeholder="Ej: Spotify" /><input class="input amt" inputmode="decimal" data-fa="${i}" value="${inVal(f.amount)}" placeholder="€" /><button class="icon-btn sm danger" data-fdel="${i}">✕</button></div>`).join('')}
          <button class="btn ghost sm" data-fadd>＋ Añadir gasto fijo</button>
        </div>

        <h2 class="section">3 · Tus cuentas y saldo actual</h2>
        ${rows.map((a, i) => `
          <div class="card acc-edit">
            <div class="row gap"><input class="input grow" data-an="${i}" value="${esc(a.name || '')}" placeholder="Nombre (ej: banco o cartera)" /><button class="icon-btn sm danger" data-adel="${i}">✕</button></div>
            <div class="row gap">
              <label class="mini">Tipo<select class="input" data-at="${i}">${ACCOUNT_TYPES.map(([k, l]) => `<option value="${k}" ${a.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
              <label class="mini">TAE %<input class="input" inputmode="decimal" data-ar="${i}" value="${inVal(a.rate)}" placeholder="0" /></label>
              <label class="mini">Saldo hoy (€)<input class="input" inputmode="decimal" data-ab="${i}" value="${inVal(a.balance)}" placeholder="0" /></label>
            </div>
          </div>`).join('')}
        <button class="btn ghost full" data-aadd>＋ Añadir cuenta</button>
        <p class="muted small">Cada cartera de inversión puede ser una cuenta distinta (tipo "Inversión").</p>
        <button class="btn primary full big" data-save>Guardar y empezar</button>
      </main>`;
    const q = (sel) => root.querySelector(sel);
    const sync = () => {
      s.salary = num(q('[data-salary]').value); s.payments = Number(q('[data-payments]').value); s.monthlyEstimate = num(q('[data-estimate]').value);
      fixed.forEach((f, i) => { f.name = q(`[data-fn="${i}"]`).value.trim(); f.amount = num(q(`[data-fa="${i}"]`).value); });
      rows.forEach((a, i) => { a.name = q(`[data-an="${i}"]`).value.trim(); a.type = q(`[data-at="${i}"]`).value; a.rate = num(q(`[data-ar="${i}"]`).value); a.balance = num(q(`[data-ab="${i}"]`).value); });
    };
    q('[data-fadd]').onclick = () => { sync(); fixed.push({ name: '', amount: null }); draw(); };
    q('[data-aadd]').onclick = () => { sync(); rows.push({ name: '', type: 'invest' }); draw(); };
    root.querySelectorAll('[data-fdel]').forEach((b) => (b.onclick = () => { sync(); fixed.splice(+b.dataset.fdel, 1); draw(); }));
    root.querySelectorAll('[data-adel]').forEach((b) => (b.onclick = () => { sync(); rows.splice(+b.dataset.adel, 1); draw(); }));
    q('[data-save]').onclick = () => {
      sync();
      const valid = rows.filter((a) => a.name);
      if (!s.salary) return toast('Pon tu sueldo neto');
      if (!valid.length) return toast('Añade al menos una cuenta');
      const balances = {};
      valid.forEach((a, i) => {
        const { balance, ...acc } = a;
        const id = put('account', { ...acc, order: i, archived: false });
        balances[id] = balance || 0;
      });
      saveSettings({ ...s, fixed: fixed.filter((f) => f.name && f.amount), setup: true });
      // Foto inicial = saldos tras la última nómina (mes anterior)
      const base = prevMonth(monthKey());
      if (!snapshotFor(base)) put('snapshot', { month: base, date: new Date().toISOString(), balances, contributions: 0, income: null, baseline: true });
      toast('¡Listo! Punto de partida guardado 🚀');
      moneyHome(root);
    };
  };
  draw();
}

// ---------- ACTUALIZAR UN MES ----------
export function updateView(root, { month }) {
  applyPrivacy();
  const s = settings();
  if (!s.setup) { location.hash = '#/money'; return; }
  month = month || dueMonth();
  const existing = snapshotFor(month);
  const all = snapshots();
  const prev = [...all].reverse().find((x) => x.month < month) || null;
  const accs = accounts(!!existing);
  const snap = existing ? JSON.parse(JSON.stringify(existing)) : { month, balances: Object.fromEntries(accs.map((a) => [a.id, Number(prev?.balances?.[a.id]) || 0])), contributions: null, income: expectedIncome(month, s), extras: [], bigExpenses: [] };
  snap.extras ||= []; snap.bigExpenses ||= [];
  const isBase = existing?.baseline;
  const draw = () => {
    root.innerHTML = `
      ${header(monthLabel(month), { back: '#/money' })}
      <main class="page">
        <p class="muted small">${isBase ? 'Este es tu punto de partida: solo cuentan los saldos.' : `Saldos de ${monthLabel(month)}, justo después de cobrar la nómina. Vienen rellenos con los del mes anterior: cambia solo lo que se haya movido.`}</p>
        <h2 class="section">Saldos</h2>
        <div class="card">${accs.map((a) => `
          <label class="bal-row"><span>${typeOf(a.type)[2]} ${esc(a.name)}${prev ? `<span class="muted small">antes ${eur(Number(prev.balances?.[a.id]) || 0)}</span>` : ''}</span>
            <input class="input amt" inputmode="decimal" data-bal="${a.id}" value="${inVal(snap.balances[a.id])}" placeholder="0" /></label>`).join('')}
          <div class="row between total-row"><span>Total</span><b data-total></b></div>
        </div>
        ${isBase ? '' : `
        <h2 class="section">Este mes</h2>
        <div class="card">
          <label class="bal-row"><span>📈 Aportado a inversión<span class="muted small">dinero que pasaste a tus inversiones</span></span><input class="input amt" inputmode="decimal" data-contrib value="${inVal(snap.contributions)}" placeholder="0" /></label>
          <label class="bal-row"><span>💼 Nómina${expectedIncome(month, s) > s.salary ? ' <span class="badge">paga extra</span>' : ''}</span><input class="input amt" inputmode="decimal" data-income value="${inVal(snap.income)}" placeholder="0" /></label>
          ${snap.extras.map((e, i) => `<div class="row gap fx-row"><input class="input grow" data-xn="${i}" value="${esc(e.label || '')}" placeholder="Ingreso extra" /><input class="input amt" inputmode="decimal" data-xa="${i}" value="${inVal(e.amount)}" placeholder="€" /><button class="icon-btn sm danger" data-xdel="${i}">✕</button></div>`).join('')}
          <button class="btn ghost sm" data-xadd>＋ Ingreso extra</button>
        </div>
        <details class="card" ${snap.bigExpenses.length ? 'open' : ''}><summary>Gastos grandes puntuales (opcional)</summary>
          <p class="muted small">Solo si hubo algo excepcional (viaje, móvil…), para entender por qué ahorraste menos.</p>
          ${snap.bigExpenses.map((e, i) => `<div class="row gap fx-row"><input class="input grow" data-gn="${i}" value="${esc(e.label || '')}" placeholder="Ej: Viaje" /><input class="input amt" inputmode="decimal" data-ga="${i}" value="${inVal(e.amount)}" placeholder="€" /><button class="icon-btn sm danger" data-gdel="${i}">✕</button></div>`).join('')}
          <button class="btn ghost sm" data-gadd>＋ Gasto grande</button>
        </details>`}
        <div class="row gap mt">
          ${existing ? '<button class="btn danger" data-del>Borrar mes</button>' : ''}
          <button class="btn primary grow" data-save>Guardar</button>
        </div>
      </main>`;
    const q = (sel) => root.querySelector(sel);
    const sync = () => {
      accs.forEach((a) => { snap.balances[a.id] = num(q(`[data-bal="${a.id}"]`).value) ?? 0; });
      if (!isBase) {
        snap.contributions = num(q('[data-contrib]').value) || 0;
        snap.income = num(q('[data-income]').value);
        snap.extras.forEach((e, i) => { e.label = q(`[data-xn="${i}"]`).value.trim(); e.amount = num(q(`[data-xa="${i}"]`).value); });
        snap.bigExpenses.forEach((e, i) => { e.label = q(`[data-gn="${i}"]`).value.trim(); e.amount = num(q(`[data-ga="${i}"]`).value); });
      }
    };
    const updTotal = () => { const t = accs.reduce((x, a) => x + (num(q(`[data-bal="${a.id}"]`).value) || 0), 0); q('[data-total]').innerHTML = eur(t); };
    root.querySelectorAll('[data-bal]').forEach((i) => (i.oninput = updTotal)); updTotal();
    q('[data-xadd]')?.addEventListener('click', () => { sync(); snap.extras.push({ label: '', amount: null }); draw(); });
    q('[data-gadd]')?.addEventListener('click', () => { sync(); snap.bigExpenses.push({ label: '', amount: null }); draw(); });
    root.querySelectorAll('[data-xdel]').forEach((b) => (b.onclick = () => { sync(); snap.extras.splice(+b.dataset.xdel, 1); draw(); }));
    root.querySelectorAll('[data-gdel]').forEach((b) => (b.onclick = () => { sync(); snap.bigExpenses.splice(+b.dataset.gdel, 1); draw(); }));
    q('[data-save]').onclick = () => {
      sync();
      snap.extras = snap.extras.filter((e) => e.amount); snap.bigExpenses = snap.bigExpenses.filter((e) => e.amount);
      snap.date = new Date().toISOString();
      put('snapshot', snap);
      const a = analyzeMonth(snapshotFor(month));
      toast(a.baseline || isPrivate() ? 'Guardado ✅' : `Guardado ✅ Este mes has ahorrado ${Math.round(a.saved).toLocaleString('es-ES')} €`, 3500);
      location.hash = '#/money';
    };
    q('[data-del]')?.addEventListener('click', async () => { if (await confirmDialog(`¿Borrar los datos de ${monthLabel(month)}?`)) { remove(existing.id); location.hash = '#/money'; } });
  };
  draw();
}

// ---------- AJUSTES ----------
export function moneySettings(root) {
  applyPrivacy();
  const s = settings();
  const accs = accounts(true);
  const fixed = (s.fixed || []).map((f) => ({ ...f }));
  const draw = () => {
    root.innerHTML = `
      ${header('Ajustes de finanzas', { back: '#/money' })}
      <main class="page">
        <h2 class="section">Sueldo</h2>
        <div class="card">
          <div class="row gap">
            <label class="mini">Sueldo neto al mes (€)<input class="input" inputmode="decimal" data-salary value="${inVal(s.salary)}" /></label>
            <label class="mini">Pagas<select class="input" data-payments><option value="14" ${s.payments !== 12 ? 'selected' : ''}>14 (extra jun y dic)</option><option value="12" ${s.payments === 12 ? 'selected' : ''}>12</option></select></label>
          </div>
          <label class="mini">Ahorro mensual aproximado (para la proyección hasta tener datos reales)<input class="input" inputmode="decimal" data-estimate value="${inVal(s.monthlyEstimate)}" /></label>
        </div>
        <h2 class="section">Gastos fijos · ${eur(fixedTotal({ fixed }))}/mes</h2>
        <div class="card">${fixed.map((f, i) => `
          <div class="row gap fx-row"><input class="input grow" data-fn="${i}" value="${esc(f.name || '')}" /><input class="input amt" inputmode="decimal" data-fa="${i}" value="${inVal(f.amount)}" /><button class="icon-btn sm danger" data-fdel="${i}">✕</button></div>`).join('')}
          <button class="btn ghost sm" data-fadd>＋ Añadir gasto fijo</button>
        </div>
        <h2 class="section">Cuentas</h2>
        ${accs.map((a) => `<button class="card tap list-card" data-acc="${a.id}"><span>${typeOf(a.type)[2]}</span><div class="grow"><b>${esc(a.name)}</b><div class="muted small">${typeOf(a.type)[1]}${a.rate ? ` · ${inVal(a.rate)}% TAE` : ''}${a.archived ? ' · archivada' : ''}</div></div><span class="chev">›</span></button>`).join('')}
        <button class="btn ghost full" data-anew>＋ Añadir cuenta</button>
        <button class="btn primary full big" data-save>Guardar ajustes</button>
      </main>`;
    const q = (sel) => root.querySelector(sel);
    const sync = () => {
      s.salary = num(q('[data-salary]').value); s.payments = Number(q('[data-payments]').value); s.monthlyEstimate = num(q('[data-estimate]').value);
      fixed.forEach((f, i) => { f.name = q(`[data-fn="${i}"]`).value.trim(); f.amount = num(q(`[data-fa="${i}"]`).value); });
    };
    q('[data-fadd]').onclick = () => { sync(); fixed.push({ name: '', amount: null }); draw(); };
    root.querySelectorAll('[data-fdel]').forEach((b) => (b.onclick = () => { sync(); fixed.splice(+b.dataset.fdel, 1); draw(); }));
    q('[data-save]').onclick = () => { sync(); saveSettings({ ...s, fixed: fixed.filter((f) => f.name && f.amount) }); toast('Ajustes guardados'); location.hash = '#/money'; };
    q('[data-anew]').onclick = () => accountForm({ type: 'invest' }, () => moneySettings(root));
    root.querySelectorAll('[data-acc]').forEach((b) => (b.onclick = () => accountForm(get(b.dataset.acc), () => moneySettings(root))));
  };
  draw();
}

export function accountForm(a, done) {
  modal(`
    <h2>${a.id ? 'Editar' : 'Nueva'} cuenta</h2>
    <label class="label">Nombre<input class="input" data-n value="${esc(a.name || '')}" /></label>
    <div class="row gap">
      <label class="mini">Tipo<select class="input" data-t>${ACCOUNT_TYPES.map(([k, l]) => `<option value="${k}" ${a.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="mini">TAE %<input class="input" inputmode="decimal" data-r value="${inVal(a.rate)}" /></label>
    </div>
    <div class="row gap" data-inv ${a.type === 'invest' ? '' : 'hidden'}>
      <label class="mini">% en bolsa (renta variable)<input class="input" inputmode="numeric" data-eq value="${a.type === 'invest' ? equityPct(a) : ''}" /></label>
      <label class="mini">Comisiones anuales %<input class="input" inputmode="decimal" data-fee value="${inVal(a.type === 'invest' ? accountFee(a) : '')}" /></label>
    </div>
    <p class="muted small" data-inv ${a.type === 'invest' ? '' : 'hidden'}>Carteras MyInvestor: Metal 100 % · Rock 78 % · Indie 60 % · Pop 39 % · Clásica 13 % de bolsa.</p>
    ${a.id ? `<label class="row gap"><input type="checkbox" data-arch ${a.archived ? 'checked' : ''}/> Archivada (ya no la uso; se conserva el historial)</label>` : ''}
    <div class="row gap end"><button class="btn ghost" data-c>Cancelar</button><button class="btn primary" data-s>Guardar</button></div>`,
  (el, close) => {
    el.querySelector('[data-c]').onclick = close;
    el.querySelector('[data-t]').onchange = (e) => el.querySelectorAll('[data-inv]').forEach((n) => (n.hidden = e.target.value !== 'invest'));
    el.querySelector('[data-s]').onclick = () => {
      const name = el.querySelector('[data-n]').value.trim(); if (!name) return;
      const type = el.querySelector('[data-t]').value;
      put('account', { ...a, name, type, rate: num(el.querySelector('[data-r]').value), equityPct: type === 'invest' ? num(el.querySelector('[data-eq]').value) : null, fee: type === 'invest' ? num(el.querySelector('[data-fee]').value) : null, archived: el.querySelector('[data-arch]')?.checked || false, order: a.order ?? accounts(true).length });
      close(); done();
    };
  });
}

/** Resumen para la tarjeta del inicio */
export function moneyTileText() {
  const s = settings();
  if (!s.setup) return 'Configura tus cuentas';
  const last = snapshots().at(-1);
  if (updateReady().ready) return '📝 Toca actualizar saldos';
  return last ? `Patrimonio ${eur(totalOf(last))}` : 'Sin datos';
}

// Calculadora de inversiones: proyección con interés compuesto y comparación de escenarios
import { header, num, esc } from '../ui.js';
import { multiLineChart, destroyCharts } from '../charts.js';
import { snapshots, investOf, totalOf, averages, settings, saveSettings, accounts, equityPct, accountFee, accountRate, DEFAULT_ASSUMPTIONS, typeOf } from './engine.js';
import { applyPrivacy, accountForm } from './views.js';

const eur = (n) => `<span class="m">${Math.round(n).toLocaleString('es-ES')} €</span>`;
const COLORS = ['#4ade80', '#60a5fa', '#fbbf24', '#f472b6'];
let state = null;
let tab = 'mine';
let mine = null;

/** Simulación mes a mes. Devuelve serie anual y totales */
export function simulate({ initial, monthly, years, rate, fee = 0, inflation = 0, raise = 0 }) {
  const r = (rate - fee) / 100 / 12;
  let value = initial, contributed = initial, m = monthly;
  const series = [{ year: 0, value, contributed }];
  for (let month = 1; month <= years * 12; month++) {
    value = value * (1 + r) + m;
    contributed += m;
    if (month % 12 === 0) { series.push({ year: month / 12, value, contributed }); m *= 1 + raise / 100; }
  }
  const real = value / Math.pow(1 + inflation / 100, years);
  return { value, contributed, gains: value - contributed, real, series };
}

/** Aportación mensual necesaria para llegar a una meta */
export function monthlyNeeded({ target, initial, years, rate, fee = 0 }) {
  const r = (rate - fee) / 100 / 12, n = years * 12;
  const fvInit = initial * Math.pow(1 + r, n);
  if (fvInit >= target) return 0;
  return r === 0 ? (target - fvInit) / n : ((target - fvInit) * r) / (Math.pow(1 + r, n) - 1);
}

function defaults() {
  const last = snapshots().at(-1);
  const av = averages(6);
  const s = settings();
  const monthly = Math.round(av?.saved > 0 ? av.saved : s.monthlyEstimate || 500);
  return {
    initialMode: 'invest',
    initial: last ? Math.round(investOf(last)) : 10000,
    monthly, years: 20, fee: 0.2, inflation: 2.5, raise: 0,
    scenarios: [
      { name: 'Conservador', rate: 3 },
      { name: 'Moderado', rate: 6 },
      { name: 'Agresivo', rate: 8 }
    ],
    goal: 300000, goalYears: 20
  };
}

export function calcView(root) {
  applyPrivacy();
  destroyCharts();
  const tabs = `<div class="seg"><button class="${tab === 'mine' ? 'on' : ''}" data-tab="mine">Mi cartera</button><button class="${tab === 'free' ? 'on' : ''}" data-tab="free">Libre</button></div>`;
  const bindTabs = () => root.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; calcView(root); window.scrollTo(0, 0); }));
  if (tab === 'mine' && snapshots().length) { const r = mineView(root, tabs); bindTabs(); return r; }
  const r = freeView(root, tabs); bindTabs(); return r;
}

function freeView(root, tabs) {
  if (!state) state = defaults();
  const last = snapshots().at(-1);
  const S = state;
  const results = S.scenarios.map((sc) => ({ ...sc, ...simulate({ initial: S.initial, monthly: S.monthly, years: S.years, rate: sc.rate, fee: S.fee, inflation: S.inflation, raise: S.raise }) }));
  const best = results[1] || results[0];
  const need = monthlyNeeded({ target: S.goal, initial: S.initial, years: S.goalYears, rate: best.rate, fee: S.fee });

  root.innerHTML = `
    ${header('Calculadora', { back: '#/money' })}
    <main class="page calc">
      ${tabs}
      <p class="muted small">Calculadora libre: juega con los números y mira cómo cambia el resultado. Es una simulación con interés compuesto: la rentabilidad real de una inversión varía cada año y puede ser negativa.</p>

      <div class="card">
        <div class="calc-row"><label>Capital inicial</label>
          <div class="chips small-chips">
            ${last ? `<button class="chip ${S.initialMode === 'invest' ? 'on' : ''}" data-init="invest">Lo invertido</button><button class="chip ${S.initialMode === 'total' ? 'on' : ''}" data-init="total">Todo mi patrimonio</button>` : ''}
            <button class="chip ${S.initialMode === 'custom' ? 'on' : ''}" data-init="custom">Otra cantidad</button>
          </div>
          <input class="input amt-l" inputmode="decimal" data-f="initial" value="${S.initial}" /></div>
        ${slider('monthly', 'Aportación al mes', S.monthly, 0, 3000, 50, '€')}
        ${slider('years', 'Años', S.years, 1, 45, 1, 'años')}
        <details ${S.raise || S.fee !== 0.2 || S.inflation !== 2.5 ? 'open' : ''}><summary class="muted small">Ajustes avanzados</summary>
          ${slider('raise', 'Subir la aportación cada año', S.raise, 0, 10, 0.5, '%')}
          ${slider('fee', 'Comisiones anuales', S.fee, 0, 2, 0.05, '%')}
          ${slider('inflation', 'Inflación (para ver el valor en € de hoy)', S.inflation, 0, 6, 0.1, '%')}
        </details>
      </div>

      <h2 class="section">Escenarios de rentabilidad anual</h2>
      <div class="scen-grid">${results.map((r, i) => `
        <div class="card scen" style="--c:${COLORS[i]}">
          <input class="scen-name" data-sn="${i}" value="${esc(r.name)}" />
          <div class="row gap scen-rate"><button class="icon-btn sm" data-sr="${i}:-0.5">−</button><b>${String(r.rate).replace('.', ',')} %</b><button class="icon-btn sm" data-sr="${i}:0.5">+</button></div>
          <div class="scen-v">${eur(r.value)}</div>
          <div class="muted small">Aportas ${eur(r.contributed)}</div>
          <div class="small up-c">Ganancias ${eur(r.gains)}</div>
          <div class="muted small">En € de hoy: ${eur(r.real)}</div>
        </div>`).join('')}</div>

      <div class="card chart-card calc-chart"><canvas data-c></canvas></div>

      <div class="card">
        <b>¿Cuánto de tu resultado es interés compuesto?</b>
        <div class="split-bar"><div class="sb-c" style="flex:${best.contributed}"></div><div class="sb-g" style="flex:${Math.max(0, best.gains)}"></div></div>
        <div class="row between small"><span><i class="dot fixed"></i>Lo que aportas ${eur(best.contributed)}</span><span><i class="dot saved"></i>Lo que genera ${eur(best.gains)}</span></div>
        <div class="muted small">Escenario "${esc(best.name)}" a ${S.years} años: el ${Math.round((Math.max(0, best.gains) / best.value) * 100)} % del total serían ganancias.</div>
      </div>

      <h2 class="section">🎯 ¿Cuánto necesito para llegar a…?</h2>
      <div class="card">
        <div class="row gap">
          <label class="mini">Meta (€)<input class="input" inputmode="decimal" data-f="goal" value="${S.goal}" /></label>
          <label class="mini">En años<input class="input" inputmode="numeric" data-f="goalYears" value="${S.goalYears}" /></label>
        </div>
        <div class="goal-res">Necesitarías aportar <b>${eur(need)}/mes</b> <span class="muted small">(escenario "${esc(best.name)}", ${String(best.rate).replace('.', ',')} % − ${String(S.fee).replace('.', ',')} % comisiones, partiendo de ${eur(S.initial)})</span></div>
      </div>

      <h2 class="section">💡 Pruebas rápidas</h2>
      <div class="card quick">
        ${quick('Si aportas 100 €/mes más', { monthly: S.monthly + 100 }, best, S)}
        ${quick('Con 5 años menos de inversión', { years: Math.max(1, S.years - 5) }, best, S, true)}
        ${quick('Si pagas un 1 % de comisiones en vez de ' + String(S.fee).replace('.', ',') + ' %', { fee: 1 }, best, S)}
        ${last ? quick('Si inviertes también el dinero parado', { initial: Math.round(totalOf(last)) }, best, S) : ''}
      </div>
      <p class="muted small center">Simulación ilustrativa, no es asesoramiento financiero. Las rentabilidades pasadas no garantizan las futuras.</p>
    </main>`;

  const redraw = () => { const y = window.scrollY; calcView(root); window.scrollTo(0, y); };
  bindRanges(root, S, redraw);

  root.querySelectorAll('[data-f]').forEach((inp) => (inp.onchange = () => { const v = num(inp.value); if (v != null) { S[inp.dataset.f] = v; if (inp.dataset.f === 'initial') S.initialMode = 'custom'; } redraw(); }));
  root.querySelectorAll('[data-init]').forEach((b) => (b.onclick = () => {
    S.initialMode = b.dataset.init;
    if (last && S.initialMode === 'invest') S.initial = Math.round(investOf(last));
    if (last && S.initialMode === 'total') S.initial = Math.round(totalOf(last));
    redraw();
  }));
  root.querySelectorAll('[data-sr]').forEach((b) => (b.onclick = () => { const [i, d] = b.dataset.sr.split(':'); const sc = S.scenarios[+i]; sc.rate = Math.max(-5, Math.min(20, Math.round((sc.rate + Number(d)) * 10) / 10)); redraw(); }));
  root.querySelectorAll('[data-sn]').forEach((inp) => (inp.onchange = () => { S.scenarios[+inp.dataset.sn].name = inp.value.trim() || 'Escenario'; redraw(); }));

  const labels = results[0].series.map((p) => (p.year === 0 ? 'Hoy' : `${p.year}a`));
  multiLineChart(root.querySelector('[data-c]'), labels, [
    ...results.map((r, i) => ({ label: r.name, data: r.series.map((p) => Math.round(p.value)), color: COLORS[i] })),
    { label: 'Aportado', data: results[0].series.map((p) => Math.round(p.contributed)), color: '#94a3b8', dash: [5, 4] }
  ], { unit: ' €' });
  return destroyCharts;
}

const UNITS = { monthly: '€', years: 'años', raise: '%', fee: '%', inflation: '%' };
const fmtSlider = (k, v) => `${String(v).replace('.', ',')} ${UNITS[k]}`;
function slider(key, label, value, min, max, step, unit) {
  return `<div class="calc-row"><div class="row between"><label>${label}</label><b data-out="${key}">${fmtSlider(key, value)}</b></div>
    <input type="range" class="range" data-range="${key}" min="${min}" max="${max}" step="${step}" value="${value}" /></div>`;
}
function quick(label, change, sc, S, invertSign = false) {
  const base = simulate({ initial: S.initial, monthly: S.monthly, years: S.years, rate: sc.rate, fee: S.fee, raise: S.raise }).value;
  const alt = simulate({ initial: S.initial, monthly: S.monthly, years: S.years, rate: sc.rate, fee: S.fee, raise: S.raise, ...change }).value;
  const diff = alt - base;
  return `<div class="quick-row"><span>${label}</span><b class="${diff >= 0 ? 'up-c' : 'down-c'}">${diff >= 0 ? '+' : '−'}${eur(Math.abs(diff))}</b></div>`;
}

function bindRanges(root, S, redraw) {
  root.querySelectorAll('[data-range]').forEach((inp) => {
    const out = root.querySelector(`[data-out="${inp.dataset.range}"]`);
    inp.oninput = () => { out.textContent = fmtSlider(inp.dataset.range, Number(inp.value)); };
    inp.onchange = () => { S[inp.dataset.range] = Number(inp.value); redraw(); };
  });
}

// ================= MI CARTERA =================
const SCEN = [['bad', 'Mercado malo', '#f87171'], ['mid', 'Mercado medio', '#60a5fa'], ['good', 'Mercado bueno', '#4ade80']];
const f1 = (n) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: 1 });

function mineDefaults() {
  const s = settings();
  const accs = accounts();
  const av = averages(6);
  const total = Math.round(av?.saved > 0 ? av.saved : s.monthlyEstimate || 500);
  const saved = s.contribSplit || {};
  const inv = accs.filter((a) => a.type === 'invest');
  const monthly = {};
  accs.forEach((a) => { monthly[a.id] = saved[a.id] ?? (inv.length ? (a.type === 'invest' ? Math.round(total / inv.length) : 0) : 0); });
  return { years: 20, monthly, assumptions: JSON.parse(JSON.stringify(s.assumptions || DEFAULT_ASSUMPTIONS)) };
}

function runPortfolio(M, overrides = {}) {
  const last = snapshots().at(-1);
  const accs = accounts();
  const A = M.assumptions;
  const out = {};
  for (const [k] of SCEN) {
    const per = accs.map((a) => {
      const bal = overrides.balances?.[a.id] ?? (Number(last?.balances?.[a.id]) || 0);
      const m = overrides.monthly?.[a.id] ?? (M.monthly[a.id] || 0);
      const rate = accountRate(a, A[k]);
      return { a, rate, ...simulate({ initial: bal, monthly: m, years: overrides.years ?? M.years, rate, inflation: A.inflation }) };
    });
    const series = per[0] ? per[0].series.map((_, i) => ({ value: per.reduce((x, p) => x + p.series[i].value, 0), contributed: per.reduce((x, p) => x + p.series[i].contributed, 0) })) : [];
    const value = per.reduce((x, p) => x + p.value, 0), contributed = per.reduce((x, p) => x + p.contributed, 0);
    out[k] = { per, value, contributed, gains: value - contributed, real: value / Math.pow(1 + A.inflation / 100, overrides.years ?? M.years), series };
  }
  return out;
}

function mineView(root, tabs) {
  if (!mine) mine = mineDefaults();
  const M = mine;
  const accs = accounts();
  const last = snapshots().at(-1);
  const res = runPortfolio(M);
  const totalMonthly = accs.reduce((x, a) => x + (M.monthly[a.id] || 0), 0);
  const av = averages(6);
  const A = M.assumptions;

  // ¿Y si…? (escenario medio)
  const base = res.mid.value;
  const whatIfs = [];
  const cash = accs.filter((a) => a.type === 'cash' && !a.rate);
  const bestSav = accs.filter((a) => a.type === 'savings').sort((a, b) => (b.rate || 0) - (a.rate || 0))[0];
  const idle = cash.reduce((x, a) => x + (Number(last?.balances?.[a.id]) || 0), 0);
  if (bestSav && idle > 0) {
    const bal = {}; cash.forEach((a) => (bal[a.id] = 0)); bal[bestSav.id] = (Number(last?.balances?.[bestSav.id]) || 0) + idle;
    whatIfs.push([`Pasar los ${Math.round(idle).toLocaleString('es-ES')} € parados a ${bestSav.name}`, runPortfolio(M, { balances: bal }).mid.value - base]);
  }
  const inv = accs.filter((a) => a.type === 'invest').sort((a, b) => equityPct(b) - equityPct(a));
  if (inv.length >= 2 && totalMonthly > 0) {
    const allTo = (acc) => { const m = {}; accs.forEach((a) => (m[a.id] = 0)); m[acc.id] = totalMonthly; return runPortfolio(M, { monthly: m }); };
    const hi = allTo(inv[0]), lo = allTo(inv.at(-1));
    whatIfs.push([`Toda la aportación a ${inv[0].name} (${equityPct(inv[0])} % bolsa)`, hi.mid.value - base, hi.bad.value - res.bad.value]);
    whatIfs.push([`Toda la aportación a ${inv.at(-1).name} (${equityPct(inv.at(-1))} % bolsa)`, lo.mid.value - base, lo.bad.value - res.bad.value]);
  }
  if (inv.length) { const m = { ...M.monthly }; m[inv[0].id] = (m[inv[0].id] || 0) + 100; whatIfs.push([`Aportar 100 €/mes más (a ${inv[0].name})`, runPortfolio(M, { monthly: m }).mid.value - base]); }
  whatIfs.push(['Con 5 años menos de inversión', runPortfolio(M, { years: Math.max(1, M.years - 5) }).mid.value - base]);

  root.innerHTML = `
    ${header('Calculadora', { back: '#/money' })}
    <main class="page calc">
      ${tabs}
      <p class="muted small">Proyección de <b>tu dinero real, cuenta por cuenta</b>: cada una con su rentabilidad según lo que tenga de bolsa y renta fija, sus comisiones y lo que le aportas cada mes.</p>
      <div class="card">${slider('years', 'Años', M.years, 1, 45, 1, 'años')}</div>

      <h2 class="section">Tus cuentas</h2>
      ${accs.map((a) => `
        <div class="card acc-calc">
          <div class="row between"><b>${typeOf(a.type)[2]} ${esc(a.name)}</b><span class="m">${Math.round(Number(last?.balances?.[a.id]) || 0).toLocaleString('es-ES')} €</span></div>
          <div class="muted small">${a.type === 'invest' ? `${equityPct(a)} % bolsa · ${100 - equityPct(a)} % renta fija · ${String(accountFee(a)).replace('.', ',')} % comisiones <button class="linkbtn" data-prof="${a.id}">cambiar</button>` : a.rate ? `${String(a.rate).replace('.', ',')} % TAE fijo` : 'Sin remunerar (0 %)'}</div>
          <div class="rates small">${a.type === 'invest' ? SCEN.map(([k, l, c]) => `<span style="color:${c}">${l.split(' ')[1]} ${f1(accountRate(a, A[k]))} %</span>`).join('') : `<span>${f1(a.rate || 0)} % en todos los escenarios</span>`}</div>
          <label class="bal-row"><span class="small">Aportación al mes</span><input class="input amt" inputmode="decimal" data-mon="${a.id}" value="${M.monthly[a.id] || 0}" /></label>
        </div>`).join('')}
      <p class="muted small">Total aportado al mes: <b>${totalMonthly.toLocaleString('es-ES')} €</b>${av?.saved > 0 ? ` · tu ahorro medio real es ${Math.round(av.saved).toLocaleString('es-ES')} €` : ''}</p>

      <h2 class="section">Dentro de ${M.years} años</h2>
      <div class="scen-grid">${SCEN.map(([k, l, c]) => `
        <div class="card scen" style="--c:${c}">
          <div class="scen-name" style="color:${c}">${l}</div>
          <div class="scen-v">${eur(res[k].value)}</div>
          <div class="muted small">Aportas ${eur(res[k].contributed)}</div>
          <div class="small ${res[k].gains >= 0 ? 'up-c' : 'down-c'}">Ganancias ${eur(res[k].gains)}</div>
          <div class="muted small">€ de hoy: ${eur(res[k].real)}</div>
        </div>`).join('')}</div>
      <div class="card chart-card calc-chart"><canvas data-c></canvas></div>

      <h2 class="section">Por cuenta (mercado medio)</h2>
      <div class="card quick">${res.mid.per.map((p) => `<div class="quick-row"><span>${esc(p.a.name)} <span class="muted small">${f1(p.rate)} %/año</span></span><span><b>${eur(p.value)}</b> <span class="small up-c">+${eur(Math.max(0, p.gains))}</span></span></div>`).join('')}</div>

      <h2 class="section">💡 ¿Y si…? (mercado medio)</h2>
      <div class="card quick">${whatIfs.map(([l, d, dBad]) => `<div class="quick-row"><span>${esc(l)}${dBad != null ? `<br><span class="muted small">en mercado malo: ${dBad >= 0 ? '+' : '−'}${eur(Math.abs(dBad))}</span>` : ''}</span><b class="${d >= 0 ? 'up-c' : 'down-c'}">${d >= 0 ? '+' : '−'}${eur(Math.abs(d))}</b></div>`).join('')}</div>
      <p class="muted small">Más bolsa suele dar más a largo plazo, pero con caídas más fuertes por el camino (en 2022 la Indie cayó cerca de un 16 %). Por eso el "mercado malo" importa tanto como el bueno.</p>

      <details class="card"><summary>Supuestos de rentabilidad (editables)</summary>
        <p class="muted small">Rentabilidad anual media antes de comisiones. Son supuestos orientativos a largo plazo, no garantizados.</p>
        <div class="assm">
          <span></span><b>Bolsa</b><b>Renta fija</b>
          ${SCEN.map(([k, l, c]) => `<span style="color:${c}">${l}</span><input class="input" inputmode="decimal" data-as="${k}:equity" value="${String(A[k].equity).replace('.', ',')}" /><input class="input" inputmode="decimal" data-as="${k}:bonds" value="${String(A[k].bonds).replace('.', ',')}" />`).join('')}
          <span>Inflación</span><input class="input" inputmode="decimal" data-as="inflation" value="${String(A.inflation).replace('.', ',')}" /><span></span>
        </div>
        <button class="btn ghost sm" data-reset>Volver a los valores por defecto</button>
      </details>
      <p class="muted small center">Simulación ilustrativa, no es asesoramiento financiero. Las rentabilidades pasadas no garantizan las futuras.</p>
    </main>`;

  const redraw = () => { const y = window.scrollY; calcView(root); window.scrollTo(0, y); };
  const persist = () => { const s = settings(); saveSettings({ ...s, contribSplit: M.monthly, assumptions: M.assumptions }); };
  bindRanges(root, M, redraw);
  root.querySelectorAll('[data-mon]').forEach((inp) => (inp.onchange = () => { M.monthly[inp.dataset.mon] = num(inp.value) || 0; persist(); redraw(); }));
  root.querySelectorAll('[data-as]').forEach((inp) => (inp.onchange = () => {
    const v = num(inp.value); if (v == null) return;
    const [k, f] = inp.dataset.as.split(':');
    if (f) M.assumptions[k][f] = v; else M.assumptions[k] = v;
    persist(); redraw();
  }));
  root.querySelector('[data-reset]').onclick = () => { M.assumptions = JSON.parse(JSON.stringify(DEFAULT_ASSUMPTIONS)); persist(); redraw(); };
  root.querySelectorAll('[data-prof]').forEach((b) => (b.onclick = () => accountForm(accs.find((a) => a.id === b.dataset.prof), redraw)));

  const labels = res.mid.series.map((_, i) => (i === 0 ? 'Hoy' : `${i}a`));
  multiLineChart(root.querySelector('[data-c]'), labels, [
    ...SCEN.map(([k, l, c]) => ({ label: l.replace('Mercado ', ''), data: res[k].series.map((p) => Math.round(p.value)), color: c })),
    { label: 'Aportado', data: res.mid.series.map((p) => Math.round(p.contributed)), color: '#94a3b8', dash: [5, 4] }
  ], { unit: ' €' });
  return destroyCharts;
}

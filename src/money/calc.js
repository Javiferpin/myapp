// Calculadora de inversiones: proyección con interés compuesto y comparación de escenarios
import { header, num, esc } from '../ui.js';
import { multiLineChart, destroyCharts } from '../charts.js';
import { snapshots, investOf, totalOf, averages, settings } from './engine.js';
import { applyPrivacy } from './views.js';

const eur = (n) => `<span class="m">${Math.round(n).toLocaleString('es-ES')} €</span>`;
const COLORS = ['#4ade80', '#60a5fa', '#fbbf24', '#f472b6'];
let state = null;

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
  if (!state) state = defaults();
  const last = snapshots().at(-1);
  const S = state;
  const results = S.scenarios.map((sc) => ({ ...sc, ...simulate({ initial: S.initial, monthly: S.monthly, years: S.years, rate: sc.rate, fee: S.fee, inflation: S.inflation, raise: S.raise }) }));
  const best = results[1] || results[0];
  const need = monthlyNeeded({ target: S.goal, initial: S.initial, years: S.goalYears, rate: best.rate, fee: S.fee });

  root.innerHTML = `
    ${header('Calculadora', { back: '#/money' })}
    <main class="page calc">
      <p class="muted small">Juega con los números y mira cómo cambia el resultado. Es una simulación con interés compuesto: la rentabilidad real de una inversión varía cada año y puede ser negativa.</p>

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
  root.querySelectorAll('[data-range]').forEach((inp) => {
    const out = root.querySelector(`[data-out="${inp.dataset.range}"]`);
    inp.oninput = () => { out.textContent = fmtSlider(inp.dataset.range, Number(inp.value)); };
    inp.onchange = () => { S[inp.dataset.range] = Number(inp.value); redraw(); };
  });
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

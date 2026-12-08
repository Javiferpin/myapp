// Finanzas: cuentas, fotos mensuales de saldos y cálculos derivados
import { list, get, put } from '../store.js';

const SETTINGS_ID = '00000000-0000-4000-8000-000000000003';
export const ACCOUNT_TYPES = [
  ['cash', 'Cuenta corriente', '🏦'],
  ['savings', 'Cuenta remunerada / ahorro', '💶'],
  ['invest', 'Inversión', '📈']
];
export const typeOf = (t) => ACCOUNT_TYPES.find((x) => x[0] === t) || ACCOUNT_TYPES[0];

export function settings() {
  return { salary: null, payments: 14, extraMonths: [6, 12], fixed: [], setup: false, ...(get(SETTINGS_ID) || {}) };
}
export function saveSettings(s) { const { id, ...rest } = s; put('finsettings', { id: SETTINGS_ID, ...rest }); }

export const accounts = (all = false) => list('account').filter((a) => all || !a.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
export const snapshots = () => list('snapshot').sort((a, b) => a.month.localeCompare(b.month));
export const snapshotFor = (month) => snapshots().find((s) => s.month === month) || null;

export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export function monthLabel(m, long = true) {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString('es-ES', long ? { month: 'long', year: 'numeric' } : { month: 'short' });
}
export function prevMonth(m) { const [y, mo] = m.split('-').map(Number); return monthKey(new Date(y, mo - 2, 1)); }

export const fixedTotal = (s = settings()) => (s.fixed || []).reduce((a, f) => a + (Number(f.amount) || 0), 0);

/** Ingresos esperados de un mes (nómina, paga extra en los meses que toque) */
export function expectedIncome(month, s = settings()) {
  if (!s.salary) return null;
  const mo = Number(month.split('-')[1]);
  const extra = s.payments === 14 && (s.extraMonths || [6, 12]).includes(mo);
  return s.salary * (extra ? 2 : 1);
}

const sumBy = (snap, pred) => accounts(true).filter(pred).reduce((a, acc) => a + (Number(snap?.balances?.[acc.id]) || 0), 0);
export const totalOf = (snap) => sumBy(snap, () => true);
export const liquidOf = (snap) => sumBy(snap, (a) => a.type !== 'invest');
export const investOf = (snap) => sumBy(snap, (a) => a.type === 'invest');

/** Análisis de un mes a partir de su foto y la anterior */
export function analyzeMonth(snap) {
  const all = snapshots();
  const i = all.findIndex((s) => s.id === snap.id);
  const prev = i > 0 ? all[i - 1] : null;
  const total = totalOf(snap), liquid = liquidOf(snap), invest = investOf(snap);
  const income = (Number(snap.income) || 0) + (snap.extras || []).reduce((a, e) => a + (Number(e.amount) || 0), 0);
  if (!prev) return { snap, prev: null, total, liquid, invest, income, baseline: true };
  const contrib = Number(snap.contributions) || 0;
  // Intereses estimados de cuentas remuneradas (TAE/12 sobre el saldo anterior)
  const interest = accounts(true).filter((a) => a.type === 'savings' && a.rate).reduce((s, a) => s + (Number(prev.balances?.[a.id]) || 0) * (a.rate / 100) / 12, 0);
  const market = investOf(snap) - investOf(prev) - contrib;
  const totalDelta = total - totalOf(prev);
  const saved = totalDelta - market - interest; // lo que has ahorrado de tu sueldo
  const spent = income ? income - saved : null;
  const fixed = fixedTotal();
  const big = (snap.bigExpenses || []).reduce((a, e) => a + (Number(e.amount) || 0), 0);
  const variable = spent != null ? spent - fixed - big : null;
  return { snap, prev, total, liquid, invest, income, contrib, interest, market, totalDelta, saved, spent, fixed, big, variable, rate: income ? saved / income : null };
}

export const analyses = () => snapshots().map(analyzeMonth);

/** Medias de los últimos N meses analizables */
export function averages(n = 6) {
  const a = analyses().filter((x) => !x.baseline).slice(-n);
  if (!a.length) return null;
  const avg = (k) => a.reduce((s, x) => s + (x[k] || 0), 0) / a.length;
  return { months: a.length, saved: avg('saved'), spent: avg('spent'), variable: avg('variable'), rate: avg('rate'), market: avg('market') };
}

/** Gasto mensual de referencia: real si hay datos; si no, fijos + estimación */
export function monthlySpend() {
  const av = averages(6);
  if (av?.spent > 0) return { value: av.spent, real: true };
  const s = settings();
  return { value: fixedTotal(s) + (s.variableEstimate || 500), real: false };
}

/** Proyección de patrimonio a N años */
export function projection(years, { monthly, investReturn = 0, savingsRate = 0 }) {
  const last = snapshots().at(-1);
  if (!last) return null;
  let liquid = liquidOf(last), invest = investOf(last);
  const share = invest + liquid > 0 ? invest / (invest + liquid) : 0.5;
  for (let m = 0; m < years * 12; m++) {
    invest = invest * (1 + investReturn / 12) + monthly * share;
    liquid = liquid * (1 + savingsRate / 12) + monthly * (1 - share);
  }
  return liquid + invest;
}

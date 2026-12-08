// Compartir grupos de ejercicios entre usuarios (sin datos privados: ni pesos ni entrenos)
import { get, put, hasAny, seed, seedId, list } from '../store.js';
import { esc, header, modal, toast, copyText } from '../ui.js';
import { SEED_EXERCISES } from './seed.js';
import { routines } from './home.js';
import { getPlan, savePlan, WEEKDAYS } from '../train/plan.js';

const APP_URL = 'https://javiferpin.github.io/myapp/';

// ---------- Codificar / decodificar ----------
const enc = (obj) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function dec(code) {
  const b = code.trim().replace(/^.*#\/gym\/import\//, '').replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b + '==='.slice((b.length + 3) % 4));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
}

/** Paquete con tus grupos, ejercicios usados y (opcional) tu semana */
export function buildPackage(withPlan) {
  const rs = routines();
  const exIds = new Set(rs.flatMap((r) => (r.items || []).map((it) => it.exerciseId)));
  const ex = [...exIds].map((id) => get(id)).filter(Boolean).map((e) => ({ n: e.name, g: e.group, t: e.type === 'time' ? 't' : undefined, no: e.notes || undefined }));
  const groups = rs.map((r) => ({ n: r.name, i: (r.items || []).filter((it) => get(it.exerciseId)).map((it) => [get(it.exerciseId).name, it.sets ?? 3, it.reps ?? null, it.rest ?? 90]) }));
  const pkg = { v: 1, ex, groups };
  if (withPlan) {
    const plan = getPlan();
    pkg.plan = plan.days.map((d) => d.map((it) => (it.type === 'run' ? 'run' : get(it.routineId)?.name)).filter(Boolean));
  }
  return pkg;
}

export function shareModal() {
  let withPlan = true;
  const render = (el) => {
    const pkg = buildPackage(withPlan);
    const link = `${APP_URL}#/gym/import/${enc(pkg)}`;
    el.querySelector('[data-sum]').innerHTML = `${pkg.groups.length} grupos · ${pkg.ex.length} ejercicios${withPlan ? ' · tu semana' : ''}`;
    el._link = link;
  };
  modal(`
    <h2>🔗 Compartir mis grupos</h2>
    <p class="muted small">Comparte tus grupos (Pecho, Pierna…) con sus ejercicios, series y repeticiones. <b>No incluye</b> tus pesos, entrenos ni récords.</p>
    <div class="card"><b data-sum></b></div>
    <label class="check-item"><input type="checkbox" data-plan checked /> Incluir también mi semana (qué grupo toca cada día)</label>
    <button class="btn primary full" data-copy>Copiar enlace</button>
    ${navigator.share ? '<button class="btn ghost full" data-native>Enviar por WhatsApp u otra app…</button>' : ''}
    <p class="muted small">Quien lo abra con su usuario de MyApp verá los grupos y podrá importarlos a su cuenta.</p>
    <button class="btn ghost full" data-close>Cerrar</button>`,
  (el, close) => {
    render(el);
    el.querySelector('[data-plan]').onchange = (e) => { withPlan = e.target.checked; render(el); };
    el.querySelector('[data-copy]').onclick = async () => { toast((await copyText(el._link)) ? 'Enlace copiado 👍' : 'No se pudo copiar'); };
    el.querySelector('[data-native]')?.addEventListener('click', async () => { try { await navigator.share({ title: 'Mis grupos de MyApp', text: 'Mis grupos de entreno para MyApp:', url: el._link }); } catch {} });
    el.querySelector('[data-close]').onclick = close;
  });
}

// ---------- Importar ----------
function ensureSeed() {
  if (!hasAny('exercise')) seed('exercise', SEED_EXERCISES.map((e, i) => ({ ...e, id: seedId(i + 1) })));
  localStorage.setItem('myapp:seeded', '1');
}

export function importView(root, { code }) {
  let pkg = null, err = null;
  if (code) { try { pkg = dec(code); } catch { err = 'El enlace no es válido o está incompleto.'; } }
  const existing = routines().map((r) => r.name.toLowerCase());
  root.innerHTML = `
    ${header('Importar grupos', { back: '#/gym' })}
    <main class="page">
      ${!pkg ? `
        ${err ? `<div class="card warn-card">⚠️ ${esc(err)}</div>` : ''}
        <p class="muted">Pega aquí el enlace o el código que te han compartido:</p>
        <textarea class="input mono" rows="4" data-code placeholder="https://javiferpin.github.io/myapp/#/gym/import/…"></textarea>
        <button class="btn primary full" data-read>Ver qué contiene</button>` : `
        <p class="muted">Se añadirán a tu cuenta estos grupos. Tus pesos y entrenos siguen siendo solo tuyos.</p>
        ${pkg.groups.map((g) => `<div class="card"><b>🏋️ ${esc(g.n)}${existing.includes(g.n.toLowerCase()) ? ' <span class="badge">se actualizará</span>' : ''}</b>
          <div class="muted small">${g.i.map((it) => `${esc(it[0])} (${it[1]}×${it[2] ?? '–'})`).join(' · ') || 'Sin ejercicios'}</div></div>`).join('')}
        ${pkg.plan ? `<label class="check-item"><input type="checkbox" data-plan checked /> <span>Usar también esta semana:<br><span class="muted small">${pkg.plan.map((d, i) => (d.length ? `${WEEKDAYS[i].slice(0, 3)}: ${d.map((x) => (x === 'run' ? 'Correr' : x)).join(' + ')}` : null)).filter(Boolean).join(' · ') || 'todo descanso'}</span></span></label>` : ''}
        <button class="btn primary full big" data-go>Importar a mi cuenta</button>`}
    </main>`;
  root.querySelector('[data-read]')?.addEventListener('click', () => {
    const v = root.querySelector('[data-code]').value.trim();
    if (!v) return;
    location.hash = `#/gym/import/${v.replace(/^.*#\/gym\/import\//, '')}`;
  });
  root.querySelector('[data-go]')?.addEventListener('click', () => {
    ensureSeed();
    const byName = new Map(list('exercise').map((e) => [e.name.toLowerCase(), e.id]));
    let newEx = 0;
    for (const e of pkg.ex) {
      if (byName.has(e.n.toLowerCase())) continue;
      byName.set(e.n.toLowerCase(), put('exercise', { name: e.n, group: e.g || 'Otro', type: e.t === 't' ? 'time' : 'reps', notes: e.no || '' }));
      newEx++;
    }
    const mine = new Map(routines().map((r) => [r.name.toLowerCase(), r]));
    const groupIds = new Map();
    pkg.groups.forEach((g, idx) => {
      const items = g.i.map(([n, sets, reps, rest]) => ({ exerciseId: byName.get(n.toLowerCase()), sets, reps, rest })).filter((it) => it.exerciseId);
      const cur = mine.get(g.n.toLowerCase());
      const id = put('routine', { ...(cur || {}), name: g.n, items, order: cur?.order ?? routines().length + idx });
      groupIds.set(g.n, id);
    });
    if (pkg.plan && root.querySelector('[data-plan]')?.checked) {
      savePlan({ days: pkg.plan.map((d) => d.map((x) => (x === 'run' ? { type: 'run' } : groupIds.get(x) ? { type: 'gym', routineId: groupIds.get(x) } : null)).filter(Boolean)) });
    }
    toast(`✅ ${pkg.groups.length} grupos importados${newEx ? ` · ${newEx} ejercicios nuevos` : ''}`, 3500);
    location.hash = '#/gym';
  });
}

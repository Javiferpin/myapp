// Selector de ejercicios (con búsqueda y creación rápida)
import { modal, esc } from '../ui.js';
import { put } from '../store.js';
import { exercises } from './stats.js';
import { GROUPS } from './seed.js';

export function pickExercise() {
  return new Promise((resolve) => {
    let done = false;
    const { el, close } = modal(`
      <h2>Elegir ejercicio</h2>
      <input class="input" type="search" placeholder="Buscar…" data-q autocomplete="off" />
      <div class="pick-list" data-list></div>
      <button class="btn ghost full" data-new>＋ Crear ejercicio nuevo</button>`, (root, closeFn) => {
      const q = root.querySelector('[data-q]');
      const listEl = root.querySelector('[data-list]');
      const draw = () => {
        const term = q.value.trim().toLowerCase();
        const all = exercises().filter((e) => !term || e.name.toLowerCase().includes(term) || e.group.toLowerCase().includes(term));
        const byG = {};
        all.forEach((e) => (byG[e.group] ||= []).push(e));
        listEl.innerHTML = Object.keys(byG).sort((a, b) => GROUPS.indexOf(a) - GROUPS.indexOf(b)).map((g) =>
          `<div class="pick-group">${esc(g)}</div>` + byG[g].map((e) => `<button class="pick-item" data-id="${e.id}">${esc(e.name)}</button>`).join('')
        ).join('') || '<p class="muted center">Sin resultados</p>';
      };
      q.oninput = draw; draw();
      listEl.onclick = (e) => { const b = e.target.closest('[data-id]'); if (b) { done = true; closeFn(); resolve(b.dataset.id); } };
      root.querySelector('[data-new]').onclick = async () => {
        const ex = await exerciseForm({ name: q.value.trim() });
        if (ex) { done = true; closeFn(); resolve(ex); }
      };
    });
    const obs = new MutationObserver(() => { if (!document.body.contains(el)) { obs.disconnect(); if (!done) resolve(null); } });
    obs.observe(document.body, { childList: true });
  });
}

/** Formulario crear/editar ejercicio. Devuelve id o null */
export function exerciseForm(ex = {}) {
  return new Promise((resolve) => {
    modal(`
      <h2>${ex.id ? 'Editar' : 'Nuevo'} ejercicio</h2>
      <label class="label">Nombre<input class="input" data-name value="${esc(ex.name || '')}" /></label>
      <label class="label">Grupo muscular<select class="input" data-group>${GROUPS.map((g) => `<option ${g === (ex.group || 'Otro') ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
      <label class="label">Tipo<select class="input" data-type>
        <option value="reps" ${ex.type !== 'time' ? 'selected' : ''}>Peso y repeticiones</option>
        <option value="time" ${ex.type === 'time' ? 'selected' : ''}>Tiempo (segundos)</option>
      </select></label>
      <label class="label">Notas (técnica, ajustes de máquina…)<textarea class="input" data-notes rows="2">${esc(ex.notes || '')}</textarea></label>
      <div class="row gap end"><button class="btn ghost" data-cancel>Cancelar</button><button class="btn primary" data-save>Guardar</button></div>`,
    (root, close) => {
      root.querySelector('[data-cancel]').onclick = () => { close(); resolve(null); };
      root.querySelector('[data-save]').onclick = () => {
        const name = root.querySelector('[data-name]').value.trim();
        if (!name) return root.querySelector('[data-name]').focus();
        const id = put('exercise', { ...ex, name, group: root.querySelector('[data-group]').value, type: root.querySelector('[data-type]').value, notes: root.querySelector('[data-notes]').value.trim() });
        close(); resolve(id);
      };
      setTimeout(() => root.querySelector('[data-name]').focus(), 50);
    });
  });
}

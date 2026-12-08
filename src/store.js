// Almacén local + sincronización con Supabase.
// Todo se guarda primero en el dispositivo (funciona sin conexión)
// y se sube/baja de la nube cuando hay internet.
import { supabase } from './supabase.js';

const K_ITEMS = 'myapp:items';
const K_OUTBOX = 'myapp:outbox';
const K_LAST = 'myapp:lastSync';

let items = load(K_ITEMS, {});
let outbox = new Set(load(K_OUTBOX, []));
const listeners = new Set();
let syncing = false;
let syncTimer = null;
export const syncState = { status: 'idle', last: localStorage.getItem(K_LAST), error: null };

function load(k, def) {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; }
}
function persist() {
  localStorage.setItem(K_ITEMS, JSON.stringify(items));
  localStorage.setItem(K_OUTBOX, JSON.stringify([...outbox]));
}
function emit() { listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); }

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export const uid = () => crypto.randomUUID();

// ---------- Ids propios de cada usuario ----------
let currentUser = null;
export function setUser(id) { currentUser = id; }
/** Id fijo por usuario para datos únicos (plan, ajustes…). Si existe el id antiguo compartido y es tuyo, se sigue usando. */
export function scopedId(n, legacy) {
  if (legacy && items[legacy]) return legacy;
  const u = currentUser || '00000000-0000-4000-8000-000000000000';
  return `f${String(n).padStart(7, '0')}${u.slice(8)}`;
}
/** Id determinista por usuario para los ejercicios iniciales */
export const seedId = (i) => `e${i.toString(16).padStart(7, '0')}${(currentUser || '00000000-0000-4000-8000-000000000000').slice(8)}`;
export const hasAny = (kind) => Object.values(items).some((it) => it.kind === kind);

/** Lista de elementos vivos de un tipo */
export function list(kind) {
  return Object.values(items).filter((it) => it.kind === kind && !it.deleted).map((it) => ({ id: it.id, ...it.data }));
}
export function get(id) {
  const it = items[id];
  return it && !it.deleted ? { id: it.id, ...it.data } : null;
}

/** Crea o actualiza. `obj` puede incluir id. */
export function put(kind, obj) {
  const { id: maybeId, ...data } = obj;
  const id = maybeId || uid();
  items[id] = { id, kind, data, updated_at: new Date().toISOString(), deleted: false };
  outbox.add(id);
  persist();
  emit();
  scheduleSync();
  return id;
}

export function remove(id) {
  if (!items[id]) return;
  items[id] = { ...items[id], deleted: true, updated_at: new Date().toISOString() };
  outbox.add(id);
  persist();
  emit();
  scheduleSync();
}

/** Inserta solo si no existe (para datos iniciales con ids fijos) */
export function seed(kind, objs) {
  let added = false;
  for (const o of objs) {
    if (!items[o.id]) { const { id, ...data } = o; items[id] = { id, kind, data, updated_at: new Date().toISOString(), deleted: false }; outbox.add(id); added = true; }
  }
  if (added) { persist(); emit(); scheduleSync(); }
}

export function allRaw() { return Object.values(items); }

export function scheduleSync(delay = 1200) {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sync, delay);
}

export async function sync() {
  if (syncing || !navigator.onLine) { if (!navigator.onLine) { syncState.status = 'offline'; emit(); } return; }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return;
  syncing = true;
  syncState.status = 'syncing'; emit();
  try {
    // 1) Subir cambios pendientes
    const ids = [...outbox];
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200).map((id) => items[id]).filter(Boolean)
        .map((it) => ({ id: it.id, kind: it.kind, data: it.data, deleted: it.deleted }));
      if (!chunk.length) continue;
      const { error } = await supabase.from('items').upsert(chunk, { onConflict: 'id' });
      if (error) throw error;
      chunk.forEach((c) => outbox.delete(c.id));
      persist();
    }
    // 2) Bajar cambios (con margen de 2 min para no perder nada)
    const last = localStorage.getItem(K_LAST);
    const since = last ? new Date(new Date(last).getTime() - 120000).toISOString() : '1970-01-01T00:00:00Z';
    let from = 0; let maxSeen = last;
    while (true) {
      const { data, error } = await supabase.from('items').select('id,kind,data,updated_at,deleted')
        .gt('updated_at', since).order('updated_at', { ascending: true }).range(from, from + 999);
      if (error) throw error;
      for (const row of data) {
        if (outbox.has(row.id)) continue; // cambio local pendiente: gana el local
        items[row.id] = row;
        if (!maxSeen || row.updated_at > maxSeen) maxSeen = row.updated_at;
      }
      if (data.length < 1000) break;
      from += 1000;
    }
    if (maxSeen) localStorage.setItem(K_LAST, maxSeen);
    persist();
    syncState.status = 'ok'; syncState.last = new Date().toISOString(); syncState.error = null;
  } catch (e) {
    console.error('sync', e);
    syncState.status = 'error'; syncState.error = e.message || String(e);
  } finally {
    syncing = false;
    emit();
    if (outbox.size && syncState.status === 'ok') scheduleSync(500);
  }
}

export function pendingCount() { return outbox.size; }

export function clearLocal() {
  items = {}; outbox = new Set();
  [K_ITEMS, K_OUTBOX, K_LAST].forEach((k) => localStorage.removeItem(k));
  emit();
}

export function startAutoSync() {
  window.addEventListener('online', () => sync());
  window.addEventListener('offline', () => { syncState.status = 'offline'; emit(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
  setInterval(sync, 60000);
  sync();
}

// Secciones visibles por usuario ("Mis secciones")
import { get, put, scopedId } from './store.js';

export const SECTIONS = [
  { key: 'train', name: 'Entrenamiento', icon: '🏋️', def: true },
  { key: 'money', name: 'Finanzas', icon: '💰', def: true },
  { key: 'lang', name: 'Idiomas', icon: '🗣️', def: false }
];
const ID = () => scopedId(5);
export function sectionPrefs() {
  const saved = get(ID())?.sections || {};
  return Object.fromEntries(SECTIONS.map((s) => [s.key, saved[s.key] ?? s.def]));
}
export const isOn = (key) => sectionPrefs()[key];
export function setSection(key, on) { put('uiprefs', { id: ID(), sections: { ...sectionPrefs(), [key]: on } }); }

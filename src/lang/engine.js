// Idiomas: progreso, repaso espaciado, voz (leer y escuchar) y corrección
import { get, put, scopedId } from '../store.js';
import EN from './content/en.js';
import PT from './content/pt.js';

export const LANGS = { en: EN, pt: PT };
// ids estables para los ejercicios
for (const L of Object.values(LANGS)) L.exercises.forEach((e, i) => { e.id = `${L.code}-e${i}`; });

export const curLang = () => LANGS[localStorage.getItem('myapp:lang') || 'en'] || EN;
export const setLang = (c) => localStorage.setItem('myapp:lang', c);

export function todayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const DAY = 86400000;

// ---------- Progreso (un registro por usuario) ----------
const PID = () => scopedId(6);
export function progress() {
  const p = get(PID()) || {};
  const base = () => ({ srs: {}, days: {}, podcasts: {}, convs: {} });
  return { en: { ...base(), ...(p.en || {}) }, pt: { ...base(), ...(p.pt || {}) } };
}
export function saveProgress(p) { put('langprogress', { id: PID(), en: p.en, pt: p.pt }); }

export function logDay(code, patch) {
  const p = progress(); const k = todayKey();
  const d = p[code].days[k] || { ex: 0, ok: 0, pod: 0, talk: 0, said: 0 };
  for (const [key, v] of Object.entries(patch)) d[key] = (d[key] || 0) + v;
  p[code].days[k] = d; saveProgress(p);
}

/** Días seguidos practicando (cualquier idioma) */
export function streak() {
  const p = progress();
  const active = (k) => ['en', 'pt'].some((c) => { const d = p[c].days[k]; return d && (d.ex || d.pod || d.talk); });
  let n = 0; const d = new Date();
  if (!active(todayKey(d))) d.setDate(d.getDate() - 1);
  while (active(todayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export function todayStatus(code) {
  const d = progress()[code].days[todayKey()] || {};
  return { ex: (d.ex || 0) >= 10, pod: !!d.pod, talk: !!d.talk, raw: d };
}

// ---------- Repaso espaciado (cajas de Leitner) ----------
const INTERVALS = [0, 1, 2, 4, 8, 16, 32];
export function buildSession(L, n = 10) {
  const srs = progress()[L.code].srs;
  const now = Date.now();
  const due = L.exercises.filter((e) => srs[e.id] && srs[e.id].due <= now).sort((a, b) => srs[a.id].box - srs[b.id].box);
  const fresh = shuffle(L.exercises.filter((e) => !srs[e.id]));
  const later = shuffle(L.exercises.filter((e) => srs[e.id] && srs[e.id].due > now)).sort((a, b) => srs[a.id].box - srs[b.id].box);
  const pick = [];
  const take = (arr, max) => { for (const e of arr) { if (pick.length >= max) break; if (!pick.includes(e)) pick.push(e); } };
  take(due, Math.ceil(n * 0.6)); take(fresh, n); take(due, n); take(later, n);
  // variedad: evitar dos del mismo tipo seguidos cuando se pueda
  const out = [];
  const pool = shuffle(pick);
  while (pool.length) { const i = pool.findIndex((e) => e.type !== out.at(-1)?.type); out.push(pool.splice(i < 0 ? 0 : i, 1)[0]); }
  return out;
}
export function recordAnswer(code, exId, ok) {
  const p = progress();
  const s = p[code].srs[exId] || { box: 0, due: 0, seen: 0, fails: 0 };
  s.seen++; if (!ok) s.fails++;
  s.box = ok ? Math.min(INTERVALS.length - 1, s.box + 1) : 0;
  s.due = Date.now() + INTERVALS[s.box] * DAY;
  p[code].srs[exId] = s; saveProgress(p);
}

export function stats(code) {
  const p = progress()[code];
  const days = Object.values(p.days);
  const ex = days.reduce((a, d) => a + (d.ex || 0), 0), ok = days.reduce((a, d) => a + (d.ok || 0), 0);
  const learned = Object.values(p.srs).filter((s) => s.box >= 3).length;
  return { daysActive: Object.keys(p.days).length, ex, acc: ex ? ok / ex : null, pods: Object.values(p.podcasts).filter((x) => x.done).length, talks: Object.values(p.convs).reduce((a, x) => a + (x || 0), 0), said: days.reduce((a, d) => a + (d.said || 0), 0), learned, total: LANGS[code].exercises.length };
}

/** Elección determinista "del día" */
export function dailyPick(arr, salt = 0) {
  const k = todayKey(); let h = salt; for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return arr[h % arr.length];
}

// ---------- Texto ----------
export function shuffle(a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
const CONTR = { "i'm": 'i am', "you're": 'you are', "he's": 'he is', "she's": 'she is', "it's": 'it is', "we're": 'we are', "they're": 'they are', "i've": 'i have', "you've": 'you have', "we've": 'we have', "i'd": 'i would', "i'll": 'i will', "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "can't": 'cannot', "won't": 'will not', "isn't": 'is not', "aren't": 'are not', "haven't": 'have not', "hasn't": 'has not', "wasn't": 'was not', "shouldn't": 'should not', "wouldn't": 'would not', "couldn't": 'could not', "let's": 'let us', "there's": 'there is', "that's": 'that is', "what's": 'what is' };
export function norm(s, { accents = false } = {}) {
  let x = String(s || '').toLowerCase().replace(/[’`´]/g, "'");
  x = x.replace(/[a-z]+'[a-z]+/g, (w) => CONTR[w] || w);
  if (!accents) x = x.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return x.replace(/[^\p{L}\p{N}\s']/gu, ' ').replace(/\s+/g, ' ').trim();
}
function lev(a, b) {
  const m = a.length, n = b.length; const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
/** Parecido 0..1 entre dos frases (por palabras y por letras) */
export function similarity(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  const wx = x.split(' '), wy = y.split(' ');
  const ws = 1 - lev(wx, wy) / Math.max(wx.length, wy.length);
  const cs = 1 - lev([...x], [...y]) / Math.max(x.length, y.length);
  return Math.max(ws, cs);
}
/** Palabras de la frase objetivo que no aparecen en lo dicho */
export function missingWords(target, said) {
  const s = new Set(norm(said).split(' '));
  return [...new Set(target.split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '')).filter((w) => w && !s.has(norm(w))))].slice(0, 6);
}

// ---------- Voz ----------
let voicesCache = [];
function loadVoices() { voicesCache = window.speechSynthesis?.getVoices() || []; return voicesCache; }
if ('speechSynthesis' in window) { loadVoices(); window.speechSynthesis.onvoiceschanged = loadVoices; }
export const ttsAvailable = () => 'speechSynthesis' in window;
export function voicesFor(lang) {
  const v = (voicesCache.length ? voicesCache : loadVoices()).filter((x) => x.lang.replace('_', '-').toLowerCase().startsWith(lang.toLowerCase()));
  const pref = v.filter((x) => /enhanced|premium|natural|neural/i.test(x.name));
  return [...pref, ...v.filter((x) => !pref.includes(x))];
}
/** Lee un texto. voiceIdx alterna voces en diálogos. Devuelve una promesa al terminar. */
export function speak(text, lang, { rate = 1, voiceIdx = 0 } = {}) {
  return new Promise((resolve) => {
    if (!ttsAvailable()) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    const vs = voicesFor(lang);
    if (vs.length) u.voice = vs[voiceIdx % vs.length];
    if (vs.length < 2 && voiceIdx % 2) u.pitch = 0.8;
    u.rate = rate;
    u.onend = resolve; u.onerror = resolve;
    window.speechSynthesis.speak(u);
  });
}
export const stopSpeaking = () => window.speechSynthesis?.cancel();

const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
export const recAvailable = () => !!Rec;
/** Escucha una frase. Devuelve { text } o { error } */
export function listen(lang, { onPartial } = {}) {
  return new Promise((resolve) => {
    if (!Rec) return resolve({ error: 'unsupported' });
    const r = new Rec();
    r.lang = lang; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    let finalText = '';
    r.onresult = (e) => {
      let txt = '';
      for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript;
      finalText = txt; onPartial?.(txt);
    };
    r.onerror = (e) => resolve({ error: e.error || 'error', text: finalText });
    r.onend = () => resolve({ text: finalText });
    try { r.start(); } catch { resolve({ error: 'start' }); }
    listen.stop = () => { try { r.stop(); } catch {} };
  });
}

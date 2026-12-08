// Pantallas de Idiomas
import { esc, header, toast, modal, copyText } from '../ui.js';
import {
  LANGS, curLang, setLang, progress, saveProgress, logDay, streak, todayStatus, buildSession, recordAnswer, stats, dailyPick,
  shuffle, norm, similarity, missingWords, speak, stopSpeaking, ttsAvailable, recAvailable, listen, voicesFor
} from './engine.js';

const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)} %`);

export function langTileText() {
  const s = streak();
  const L = curLang(); const t = todayStatus(L.code);
  const done = [t.ex, t.pod, t.talk].filter(Boolean).length;
  return `${s ? `🔥 ${s} ${s === 1 ? 'día' : 'días'} · ` : ''}hoy ${done}/3`;
}

// ---------- INICIO ----------
export function langHome(root) {
  stopSpeaking();
  const L = curLang();
  const t = todayStatus(L.code);
  const st = stats(L.code);
  const s = streak();
  const pod = dailyPodcast(L);
  const conv = dailyPick(L.conversations, 7);
  const prog = progress()[L.code];
  root.innerHTML = `
    ${header('Idiomas', { back: '#/' })}
    <main class="page lang">
      <div class="seg">${Object.values(LANGS).map((x) => `<button class="${x.code === L.code ? 'on' : ''}" data-lang="${x.code}">${x.flag} ${x.name.replace(' (Brasil)', '')}</button>`).join('')}</div>

      <section class="card today lang-today">
        <div class="row between"><div><div class="today-k">PRÁCTICA DE HOY</div><b class="today-d">${L.flag} ${esc(L.name)}</b></div><div class="streak">🔥 ${s}<small>${s === 1 ? 'día' : 'días'}</small></div></div>
        <a class="today-row" href="#/lang/ex"><span class="today-i">✍️</span><div class="grow"><b>Ejercicios variados</b><div class="muted small">${t.raw.ex ? `${t.raw.ex} hechos hoy · ${pct(t.raw.ok / t.raw.ex)} acierto` : '10 ejercicios · 5-7 min'}</div></div><span class="pill ${t.ex ? 'ok' : 'go'}">${t.ex ? '✓' : 'Empezar ›'}</span></a>
        <a class="today-row" href="#/lang/pod/${pod.id}"><span class="today-i">🎧</span><div class="grow"><b>Podcast: ${esc(pod.title)}</b><div class="muted small">Escucha y responde · 3-4 min</div></div><span class="pill ${t.pod ? 'ok' : 'go'}">${t.pod ? '✓' : 'Escuchar ›'}</span></a>
        <a class="today-row" href="#/lang/talk/${conv.id}"><span class="today-i">🎙️</span><div class="grow"><b>Habla: ${esc(conv.title)}</b><div class="muted small">Responde en voz alta · 2-3 min</div></div><span class="pill ${t.talk ? 'ok' : 'go'}">${t.talk ? '✓' : 'Hablar ›'}</span></a>
      </section>

      ${!ttsAvailable() || !recAvailable() ? `<div class="card warn-card small">${!ttsAvailable() ? '🔇 Este navegador no puede leer en voz alta. ' : ''}${!recAvailable() ? '🎙️ Aquí no puedo escucharte directamente: cuando toque hablar, usa el <b>micrófono del teclado</b> del móvil para dictar tu respuesta.' : ''}</div>` : ''}

      <h2 class="section">🎧 Podcasts</h2>
      <div class="card quick">${L.podcasts.map((p) => `<a class="quick-row" href="#/lang/pod/${p.id}"><span>${p.icon} ${esc(p.title)} <span class="muted small">· ${esc(p.topic)}</span></span><span>${prog.podcasts[p.id]?.done ? `✓ ${prog.podcasts[p.id].score}/3` : '›'}</span></a>`).join('')}</div>

      <h2 class="section">💬 Conversaciones</h2>
      <div class="card quick">${L.conversations.map((c) => `<a class="quick-row" href="#/lang/talk/${c.id}"><span>${c.icon} ${esc(c.title)}</span><span class="muted small">${prog.convs[c.id] ? `${prog.convs[c.id]}× ›` : '›'}</span></a>`).join('')}</div>
      <button class="btn ghost full" data-claude>🤖 Practicar conversación con Claude (modo voz)</button>

      <h2 class="section">📈 Tu progreso en ${esc(L.name)}</h2>
      <div class="stats-row">
        <div class="stat"><div class="stat-v">${st.daysActive}</div><div class="stat-l">días practicados</div></div>
        <div class="stat"><div class="stat-v">${pct(st.acc)}</div><div class="stat-l">acierto en ejercicios</div></div>
        <div class="stat"><div class="stat-v">${st.learned}/${st.total}</div><div class="stat-l">ejercicios dominados</div></div>
      </div>
      <div class="stats-row">
        <div class="stat"><div class="stat-v">${st.ex}</div><div class="stat-l">ejercicios hechos</div></div>
        <div class="stat"><div class="stat-v">${st.pods}/${L.podcasts.length}</div><div class="stat-l">podcasts</div></div>
        <div class="stat"><div class="stat-v">${st.said}</div><div class="stat-l">respuestas habladas</div></div>
      </div>
    </main>`;
  root.querySelectorAll('[data-lang]').forEach((b) => (b.onclick = () => { setLang(b.dataset.lang); langHome(root); }));
  root.querySelector('[data-claude]').onclick = () => claudeVoiceModal(L);
}

function dailyPodcast(L) {
  const prog = progress()[L.code];
  const pending = L.podcasts.filter((p) => !prog.podcasts[p.id]?.done);
  return dailyPick(pending.length ? pending : L.podcasts, 3);
}

function claudeVoiceModal(L, conv) {
  const lvl = L.code === 'en' ? 'B1-B2 (intermedio-alto)' : 'A2-B1 (básico-intermedio)';
  const text = `Quiero practicar ${L.code === 'en' ? 'inglés' : 'portugués de Brasil'} hablando. Mi nivel es ${lvl} y mi objetivo es hablar con más soltura.
Haz de compañero de conversación${conv ? ` sobre "${conv.title}" (${conv.intro})` : ' sobre temas del día a día (trabajo, gimnasio, viajes, planes)'}.
Reglas:
- Habla solo en ${L.code === 'en' ? 'inglés' : 'portugués de Brasil'}, con frases cortas y naturales, a mi nivel.
- Hazme una pregunta cada vez y espera mi respuesta.
- Si cometo un error importante, corrígemelo en una frase corta y sigue la conversación.
- Cada 5 intercambios, dame 3 expresiones más naturales que podría haber usado.
Empieza tú.`;
  modal(`<h2>🤖 Practicar con Claude</h2>
    <p class="muted small">Copia estas instrucciones, abre la app de Claude, pégalas en un chat nuevo y pulsa el <b>botón de voz</b> para hablar en tiempo real. Incluido en tu suscripción, sin coste extra.</p>
    <textarea class="input mono" rows="9" readonly>${esc(text)}</textarea>
    <div class="row gap end"><button class="btn ghost" data-close>Cerrar</button><button class="btn primary" data-copy>Copiar</button></div>`,
  (el, close) => {
    el.querySelector('[data-close]').onclick = close;
    el.querySelector('[data-copy]').onclick = async () => { const ok = await copyText(text); if (!ok) el.querySelector('textarea').select(); toast(ok ? 'Copiado. Pégalo en Claude 👍' : 'Selecciona el texto y cópialo'); };
  });
}

// ---------- EJERCICIOS ----------
export function exerciseSession(root) {
  stopSpeaking();
  const L = curLang();
  const items = buildSession(L, 10);
  let i = 0, ok = 0;
  const results = [];
  const next = () => { i++; i < items.length ? draw() : finish(); };
  const answer = (good, extra = {}) => {
    recordAnswer(L.code, items[i].id, good);
    logDay(L.code, { ex: 1, ok: good ? 1 : 0 });
    if (good) ok++;
    results.push({ e: items[i], good, ...extra });
  };

  const draw = () => {
    const e = items[i];
    const label = { tr: 'Traduce', cloze: 'Completa', order: 'Ordena la frase', mc: 'Elige la correcta', dict: 'Escucha y escribe', say: 'Dilo en voz alta' }[e.type];
    root.innerHTML = `
      ${header(`${i + 1} / ${items.length}`, { back: '#/lang' })}
      <main class="page lang ex">
        <div class="progress"><div style="width:${(i / items.length) * 100}%"></div></div>
        <div class="ex-type">${L.flag} ${label}</div>
        <div data-body></div>
        <div data-fb></div>
      </main>`;
    const body = root.querySelector('[data-body]');
    const fb = root.querySelector('[data-fb]');
    const feedback = (good, html) => {
      fb.innerHTML = `<div class="card fb ${good ? 'good' : 'bad'}">${good ? '✅ ¡Bien!' : '❌ No del todo'}${html ? `<div class="small">${html}</div>` : ''}</div>
        <button class="btn primary full big" data-next>${i < items.length - 1 ? 'Siguiente' : 'Terminar'}</button>`;
      fb.querySelector('[data-next]').onclick = next;
      fb.querySelector('[data-next]').focus();
    };
    const listenBtn = (t, rate = 1) => `<button class="btn ghost sm" data-play="${esc(t)}" data-rate="${rate}">🔊 Escuchar</button>`;
    const bindPlay = () => root.querySelectorAll('[data-play]').forEach((b) => (b.onclick = () => { stopSpeaking(); speak(b.dataset.play, L.tts, { rate: Number(b.dataset.rate) }); }));

    if (e.type === 'tr') {
      body.innerHTML = `<div class="ex-q">${esc(e.es)}</div><textarea class="input ex-in" rows="2" data-in placeholder="Escribe en ${L.code === 'en' ? 'inglés' : 'portugués'}…" autocapitalize="off"></textarea><button class="btn primary full" data-check>Comprobar</button>`;
      body.querySelector('[data-check]').onclick = () => {
        const v = body.querySelector('[data-in]').value;
        if (!v.trim()) return;
        const best = Math.max(...e.answers.map((a) => (norm(a) === norm(v) ? 1 : similarity(a, v))));
        const good = best >= 0.88;
        answer(good, { given: v });
        body.querySelector('[data-check]').remove();
        feedback(good, `${best < 1 && good ? 'Casi perfecto. ' : ''}Respuesta: <b>${esc(e.answers[0].replace(/^./, (c) => c.toUpperCase()))}</b> ${listenBtn(e.answers[0])}`);
        bindPlay();
      };
    } else if (e.type === 'cloze' || e.type === 'mc') {
      const opts = shuffle(e.options.map((o, k) => ({ o, k })));
      body.innerHTML = `<div class="ex-q">${esc(e.type === 'cloze' ? e.text.replace('___', '_____') : e.q)}</div>
        <div class="opts">${opts.map(({ o, k }) => `<button class="opt" data-k="${k}">${esc(o)}</button>`).join('')}</div>`;
      body.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => {
        const good = Number(b.dataset.k) === e.a;
        answer(good);
        body.querySelectorAll('[data-k]').forEach((x) => { x.disabled = true; if (Number(x.dataset.k) === e.a) x.classList.add('right'); });
        if (!good) b.classList.add('wrong');
        const full = e.type === 'cloze' ? e.text.replace('___', e.options[e.a]) : null;
        feedback(good, `${e.why ? esc(e.why) : ''}${full ? `<b>${esc(full)}</b> ${listenBtn(full)}` : ''}`);
        bindPlay();
      }));
    } else if (e.type === 'order') {
      const words = e.t.split(' ');
      let pool = shuffle(words.map((w, k) => ({ w, k })));
      if (pool.every((p, k) => p.k === k)) pool = pool.reverse();
      const picked = [];
      const render = () => {
        body.innerHTML = `<div class="ex-q small muted">Toca las palabras en orden</div>
          <div class="order-out">${picked.map((p, k) => `<button class="chip on" data-un="${k}">${esc(p.w)}</button>`).join('') || '<span class="muted small">…</span>'}</div>
          <div class="chips">${pool.map((p, k) => `<button class="chip" data-pk="${k}">${esc(p.w)}</button>`).join('')}</div>
          ${!pool.length ? '<button class="btn primary full" data-check>Comprobar</button>' : ''}`;
        body.querySelectorAll('[data-pk]').forEach((b) => (b.onclick = () => { picked.push(pool.splice(Number(b.dataset.pk), 1)[0]); render(); }));
        body.querySelectorAll('[data-un]').forEach((b) => (b.onclick = () => { pool.push(picked.splice(Number(b.dataset.un), 1)[0]); render(); }));
        body.querySelector('[data-check]')?.addEventListener('click', () => {
          const good = norm(picked.map((p) => p.w).join(' ')) === norm(e.t);
          answer(good);
          body.querySelector('[data-check]').remove();
          body.querySelectorAll('button').forEach((x) => (x.disabled = true));
          feedback(good, `<b>${esc(e.t)}</b> ${listenBtn(e.t)}`); bindPlay();
        });
      };
      render();
    } else if (e.type === 'dict') {
      body.innerHTML = `<div class="ex-q small muted">Escucha y escribe lo que oyes</div>
        <div class="row gap"><button class="btn ghost grow" data-p1>🔊 Escuchar</button><button class="btn ghost grow" data-p2>🐢 Más lento</button></div>
        <textarea class="input ex-in" rows="2" data-in autocapitalize="off"></textarea><button class="btn primary full" data-check>Comprobar</button>`;
      body.querySelector('[data-p1]').onclick = () => { stopSpeaking(); speak(e.t, L.tts, { rate: 0.95 }); };
      body.querySelector('[data-p2]').onclick = () => { stopSpeaking(); speak(e.t, L.tts, { rate: 0.65 }); };
      setTimeout(() => speak(e.t, L.tts, { rate: 0.95 }), 300);
      body.querySelector('[data-check]').onclick = () => {
        const v = body.querySelector('[data-in]').value; if (!v.trim()) return;
        const sim = similarity(e.t, v); const good = sim >= 0.9;
        answer(good, { given: v });
        body.querySelector('[data-check]').remove();
        const miss = missingWords(e.t, v);
        feedback(good, `Era: <b>${esc(e.t)}</b>${miss.length && !good ? `<br>Te faltó o cambiaste: ${miss.map(esc).join(', ')}` : ''}`);
      };
    } else if (e.type === 'say') {
      body.innerHTML = `<div class="ex-q">${esc(e.t)}</div>
        <div class="row gap">${listenBtn(e.t)}${listenBtn(e.t, 0.65).replace('🔊 Escuchar', '🐢 Lento')}</div>
        ${micBlock()}`;
      bindPlay();
      bindMic(body, L, (said) => {
        const sim = similarity(e.t, said); const good = sim >= 0.75;
        answer(good, { said });
        logDay(L.code, { said: 1 });
        const miss = missingWords(e.t, said);
        feedback(good, `He entendido: "<i>${esc(said)}</i>" (${Math.round(sim * 100)} % de parecido)${miss.length && !good ? `<br>Repasa estas palabras: <b>${miss.map(esc).join(', ')}</b>` : ''}`);
      }, { allowSkip: true, onSkip: () => { answer(true, { skipped: true }); next(); } });
    }
  };

  const finish = () => {
    const fails = results.filter((r) => !r.good);
    root.innerHTML = `
      ${header('¡Hecho!', { back: '#/lang' })}
      <main class="page lang">
        <div class="card center done-card"><div class="big-emoji">${ok / items.length >= 0.8 ? '🏆' : ok / items.length >= 0.5 ? '💪' : '📚'}</div>
          <b class="big-v">${ok}/${items.length}</b><div class="muted">${ok / items.length >= 0.8 ? '¡Muy bien!' : 'Lo que has fallado te lo volveré a preguntar pronto.'}</div></div>
        ${fails.length ? `<h2 class="section">Para repasar</h2><div class="card quick">${fails.map((r) => `<div class="quick-row"><span>${esc(r.e.es || r.e.q || r.e.text || r.e.t)}</span></div>`).join('')}</div>` : ''}
        <button class="btn primary full big" data-more>Otros 10 ejercicios</button>
        <a class="btn ghost full center" href="#/lang">Volver</a>
      </main>`;
    root.querySelector('[data-more]').onclick = () => exerciseSession(root);
  };
  if (!items.length) { root.innerHTML = `${header('Ejercicios', { back: '#/lang' })}<main class="page"><p class="muted">No hay ejercicios.</p></main>`; return; }
  draw();
  return () => stopSpeaking();
}

// ---------- Micrófono ----------
function micBlock() {
  return recAvailable()
    ? `<button class="btn primary full big mic" data-mic>🎙️ Pulsa y habla</button><div class="muted small center" data-partial></div><button class="btn ghost sm" data-type>⌨️ Prefiero escribir/dictar</button><div data-typebox hidden><textarea class="input ex-in" rows="2" data-in placeholder="Usa el micrófono del teclado o escribe"></textarea><button class="btn primary full" data-send>Enviar</button></div>`
    : `<p class="muted small">Pulsa en el cuadro y usa el <b>🎙️ micrófono del teclado</b> para dictar tu respuesta hablando.</p><textarea class="input ex-in" rows="3" data-in placeholder="Dicta con el micrófono del teclado…"></textarea><button class="btn primary full" data-send>Enviar</button>`;
}
function bindMic(scope, L, onText, { allowSkip = false, onSkip } = {}) {
  const mic = scope.querySelector('[data-mic]');
  const partial = scope.querySelector('[data-partial]');
  const send = () => { const v = scope.querySelector('[data-in]')?.value?.trim(); if (v) onText(v); };
  scope.querySelector('[data-send]')?.addEventListener('click', send);
  scope.querySelector('[data-type]')?.addEventListener('click', (e) => { scope.querySelector('[data-typebox]').hidden = false; e.currentTarget.remove(); scope.querySelector('[data-in]').focus(); });
  if (mic) {
    let busy = false;
    mic.onclick = async () => {
      if (busy) { listen.stop?.(); return; }
      busy = true; stopSpeaking();
      mic.textContent = '⏹️ Escuchando… (toca para parar)'; mic.classList.add('rec');
      const r = await listen(L.rec, { onPartial: (t) => { partial.textContent = t; } });
      busy = false; mic.textContent = '🎙️ Pulsa y habla'; mic.classList.remove('rec');
      if (r.text) { mic.remove(); scope.querySelector('[data-type]')?.remove(); partial.textContent = ''; onText(r.text); }
      else if (r.error === 'not-allowed') toast('Permite el micrófono para que pueda escucharte');
      else toast('No te he oído. Prueba otra vez o usa el teclado');
    };
  }
  if (allowSkip) {
    const b = document.createElement('button'); b.className = 'btn ghost sm'; b.textContent = 'Saltar (no puedo hablar ahora)';
    b.onclick = () => onSkip?.(); scope.appendChild(b);
  }
}

// ---------- PODCAST ----------
export function podcastView(root, { id }) {
  stopSpeaking();
  const L = Object.values(LANGS).find((x) => x.podcasts.some((p) => p.id === id)) || curLang();
  const P = L.podcasts.find((p) => p.id === id);
  if (!P) { location.hash = '#/lang'; return; }
  let rate = 1, playing = false, showText = false, stopFlag = false;
  const voiceOf = Object.fromEntries(Object.keys(P.speakers).map((k, i) => [k, i]));
  const answers = {};
  root.innerHTML = `
    ${header(P.title, { back: '#/lang' })}
    <main class="page lang">
      <div class="card pod-card"><div class="row between"><span>${P.icon} ${esc(P.topic)} · ${L.flag}</span><span class="muted small">${Object.values(P.speakers).join(' · ')}</span></div>
        <div class="row gap"><button class="btn primary grow big" data-play>▶ Escuchar</button><button class="btn ghost" data-rate>1×</button></div>
        <label class="check-item"><input type="checkbox" data-text /> Ver el texto mientras escucho</label>
      </div>
      <div class="card transcript" data-tr hidden>${P.lines.map(([s, t], k) => `<p class="line" data-line="${k}"><b>${esc(P.speakers[s])}:</b> ${esc(t)}</p>`).join('')}</div>
      <p class="muted small">Consejo: escúchalo primero sin texto. Luego, con texto, toca cualquier frase para oírla otra vez.</p>
      <h2 class="section">Vocabulario</h2>
      <div class="card quick">${P.vocab.map(([w, es]) => `<button class="quick-row vocab" data-say="${esc(w)}"><span><b>${esc(w)}</b></span><span class="muted small">${esc(es)}</span></button>`).join('')}</div>
      <h2 class="section">Preguntas</h2>
      ${P.questions.map((q, qi) => `<div class="card"><b>${qi + 1}. ${esc(q.q)}</b><div class="opts">${q.options.map((o, k) => `<button class="opt" data-q="${qi}" data-k="${k}">${esc(o)}</button>`).join('')}</div></div>`).join('')}
      <div data-res></div>
    </main>`;
  const q = (s) => root.querySelector(s);
  const playAll = async () => {
    if (playing) { stopFlag = true; stopSpeaking(); return; }
    playing = true; stopFlag = false; q('[data-play]').textContent = '⏸ Parar';
    for (let k = 0; k < P.lines.length && !stopFlag; k++) {
      root.querySelectorAll('.line').forEach((n) => n.classList.toggle('now', Number(n.dataset.line) === k));
      if (showText) root.querySelector(`[data-line="${k}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      await speak(P.lines[k][1], L.tts, { rate, voiceIdx: voiceOf[P.lines[k][0]] });
      await new Promise((r) => setTimeout(r, 250));
    }
    playing = false; q('[data-play]').textContent = '▶ Escuchar otra vez';
    root.querySelectorAll('.line').forEach((n) => n.classList.remove('now'));
  };
  q('[data-play]').onclick = playAll;
  q('[data-rate]').onclick = (e) => { rate = rate === 1 ? 0.8 : rate === 0.8 ? 0.65 : 1; e.target.textContent = rate === 1 ? '1×' : rate === 0.8 ? '0,8×' : '0,65×'; };
  q('[data-text]').onchange = (e) => { showText = e.target.checked; q('[data-tr]').hidden = !showText; };
  root.querySelectorAll('[data-line]').forEach((n) => (n.onclick = () => { stopFlag = true; stopSpeaking(); const k = Number(n.dataset.line); speak(P.lines[k][1], L.tts, { rate, voiceIdx: voiceOf[P.lines[k][0]] }); }));
  root.querySelectorAll('[data-say]').forEach((b) => (b.onclick = () => { stopSpeaking(); speak(b.dataset.say, L.tts, { rate: 0.85 }); }));
  root.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => {
    const qi = Number(b.dataset.q); if (answers[qi] != null) return;
    answers[qi] = Number(b.dataset.k);
    root.querySelectorAll(`[data-q="${qi}"]`).forEach((x) => { x.disabled = true; if (Number(x.dataset.k) === P.questions[qi].a) x.classList.add('right'); });
    if (answers[qi] !== P.questions[qi].a) b.classList.add('wrong');
    if (Object.keys(answers).length === P.questions.length) {
      const score = P.questions.filter((qq, k) => answers[k] === qq.a).length;
      const p = progress(); const prev = p[L.code].podcasts[P.id];
      p[L.code].podcasts[P.id] = { done: true, score: Math.max(score, prev?.score || 0), times: (prev?.times || 0) + 1 };
      saveProgress(p); logDay(L.code, { pod: 1 });
      q('[data-res]').innerHTML = `<div class="card fb ${score === 3 ? 'good' : ''}"><b>${score}/3 correctas</b> ${score === 3 ? '🎉' : '· Escúchalo otra vez con el texto para pillar lo que se te escapó.'}</div><a class="btn primary full center" href="#/lang">Volver</a>`;
    }
  }));
  return () => { stopFlag = true; stopSpeaking(); };
}

// ---------- CONVERSACIÓN ----------
export function talkView(root, { id }) {
  stopSpeaking();
  const L = Object.values(LANGS).find((x) => x.conversations.some((c) => c.id === id)) || curLang();
  const C = L.conversations.find((c) => c.id === id);
  if (!C) { location.hash = '#/lang'; return; }
  let k = 0; const said = [];
  const intro = () => {
    root.innerHTML = `
      ${header(C.title, { back: '#/lang' })}
      <main class="page lang">
        <div class="card"><b>${C.icon} ${esc(C.title)}</b><p class="muted small">${esc(C.intro)} Te haré ${C.questions.length} preguntas en voz alta; respóndelas hablando, con frases completas. No pasa nada si te equivocas.</p></div>
        <h2 class="section">Frases útiles</h2>
        <div class="card quick">${C.phrases.map((p) => `<button class="quick-row vocab" data-say="${esc(p)}"><span>${esc(p)}</span><span>🔊</span></button>`).join('')}</div>
        <button class="btn primary full big" data-start>Empezar</button>
      </main>`;
    root.querySelectorAll('[data-say]').forEach((b) => (b.onclick = () => { stopSpeaking(); speak(b.dataset.say, L.tts, { rate: 0.9 }); }));
    root.querySelector('[data-start]').onclick = ask;
  };
  const ask = () => {
    const question = C.questions[k];
    root.innerHTML = `
      ${header(`${k + 1} / ${C.questions.length}`, { back: '#/lang' })}
      <main class="page lang">
        <div class="progress"><div style="width:${(k / C.questions.length) * 100}%"></div></div>
        <div class="card bubble"><div class="muted small">${L.flag} Pregunta</div><b class="ex-q">${esc(question)}</b>
          <div class="row gap"><button class="btn ghost sm" data-rep>🔊 Repetir</button><button class="btn ghost sm" data-slow>🐢 Lento</button></div></div>
        <div data-mic-wrap>${micBlock()}</div>
        <button class="btn ghost sm" data-skip>Saltar pregunta</button>
        <details class="card"><summary>Frases que te pueden ayudar</summary><div class="small">${C.phrases.map(esc).join(' · ')}</div></details>
      </main>`;
    speak(question, L.tts, { rate: 0.95 });
    root.querySelector('[data-rep]').onclick = () => { stopSpeaking(); speak(question, L.tts, { rate: 0.95 }); };
    root.querySelector('[data-slow]').onclick = () => { stopSpeaking(); speak(question, L.tts, { rate: 0.65 }); };
    root.querySelector('[data-skip]').onclick = () => { said.push({ q: question, a: '' }); nextQ(); };
    bindMic(root.querySelector('[data-mic-wrap]'), L, (text) => {
      said.push({ q: question, a: text }); logDay(L.code, { said: 1 });
      root.querySelector('[data-mic-wrap]').innerHTML = `<div class="card answer"><div class="muted small">Tu respuesta</div>${esc(text)}</div><button class="btn primary full big" data-n>${k < C.questions.length - 1 ? 'Siguiente pregunta' : 'Terminar'}</button>`;
      root.querySelector('[data-n]').onclick = nextQ;
    });
  };
  const nextQ = () => { k++; k < C.questions.length ? ask() : end(); };
  const end = () => {
    const answered = said.filter((x) => x.a);
    const words = answered.reduce((a, x) => a + x.a.split(/\s+/).length, 0);
    const p = progress(); p[L.code].convs[C.id] = (p[L.code].convs[C.id] || 0) + 1; saveProgress(p);
    if (answered.length) logDay(L.code, { talk: 1 });
    const prompt = `Soy estudiante de ${L.code === 'en' ? 'inglés' : 'portugués de Brasil'} (nivel ${L.code === 'en' ? 'B1-B2' : 'A2-B1'}) y quiero hablar con más soltura. Estas son mis respuestas habladas (transcritas automáticamente, puede haber errores de transcripción) en una conversación sobre "${C.title}".
Para cada respuesta: 1) corrige los errores gramaticales y de vocabulario, 2) dame una versión más natural, como la diría un nativo, 3) explica brevemente en español el error más importante. Al final, dame 3 consejos concretos para sonar más fluido y una nota de fluidez del 1 al 10.

${said.map((x, i) => `${i + 1}. Pregunta: ${x.q}\n   Mi respuesta: ${x.a || '(sin respuesta)'}`).join('\n')}`;
    root.innerHTML = `
      ${header('¡Conversación hecha!', { back: '#/lang' })}
      <main class="page lang">
        <div class="card center done-card"><div class="big-emoji">🎙️</div><b class="big-v">${answered.length}/${C.questions.length}</b><div class="muted">respuestas · unas ${words} palabras habladas</div></div>
        <h2 class="section">Tus respuestas</h2>
        ${said.map((x) => `<div class="card"><div class="muted small">${esc(x.q)}</div><div>${esc(x.a) || '<span class="muted">—</span>'}</div></div>`).join('')}
        <button class="btn primary full big" data-fix>🤖 Que Claude me corrija</button>
        <p class="muted small">Copia tus respuestas y pégalas en Claude: te corrijo los errores y te doy versiones más naturales.</p>
        <button class="btn ghost full" data-voice>🎧 Seguir esta conversación en el modo voz de Claude</button>
        <a class="btn ghost full center" href="#/lang">Volver</a>
      </main>`;
    root.querySelector('[data-fix]').onclick = async () => { const ok = await copyText(prompt); toast(ok ? 'Copiado. Pégalo en Claude 👍' : 'No se pudo copiar'); if (!ok) modal(`<textarea class="input mono" rows="12" readonly>${esc(prompt)}</textarea>`); };
    root.querySelector('[data-voice]').onclick = () => claudeVoiceModal(L, C);
  };
  intro();
  return () => stopSpeaking();
}

export const langRoutes = [
  [/^#\/lang$/, langHome, false],
  [/^#\/lang\/ex$/, exerciseSession, false],
  [/^#\/lang\/pod\/(?<id>[\w-]+)$/, podcastView, false],
  [/^#\/lang\/talk\/(?<id>[\w-]+)$/, talkView, false]
];

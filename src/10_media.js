/* ===== media: text-to-speech, microphone, on-device speech recognition, scoring ===== */
/* ===== recorded natural Spanish (Spain) voice: audio files rendered on this PC by the installer (Piper, offline) ===== */
const AUDIO = {
  ok: false, cur: null, known: null,
  has(t) {
    if (!this.known) {
      const k = new Set(), add = x => x && k.add(this.key(x));
      Object.values(ITEMS).forEach(x => { if (!x.mine) add(x.es); });
      DIALOGS.forEach(d => d.turns.forEach(t => add(t.es)));
      TOPICS.forEach(t => { t.explain.forEach(x => add(x.es)); t.simplify.forEach(x => { add(x.long.es); add(x.short.es); }); });
      GUIDE.difficulties.forEach(c => c.examples.forEach(e => add(e.es))); GUIDE.cognates.forEach(c => add(c.es)); GUIDE.falsefriends.forEach(f => add(f.es)); GUIDE.dialects.forEach(r => r.variants.forEach(v => add(v.es)));
      [...k].forEach(t => t.split(' ').forEach(w => { const c = w.replace(/[¿?¡!,.;:"“”()«»…—–]/g, ''); if (c) k.add(c); }));
      for (let i = 0; i <= 1000; i++) add(TR.numWords(i).join(' '));
      if (typeof allGenSentences === 'function') allGenSentences([...BANKS.flatMap(b => b.items), ...TOPICS.flatMap(t => [...t.core, ...t.extra])]).forEach(add);
      this.known = k;
    }
    return this.known.has(this.key(t));
  },
  key: t => String(t).normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase(),
  url(t) { return 'audio/' + hash8(this.key(t)) + '.wav'; },
  probe() {
    return new Promise(res => {
      const a = new Audio(); let done = false;
      const fin = v => { if (!done) { done = true; this.ok = v; res(v); } };
      a.addEventListener('loadedmetadata', () => fin(true)); a.addEventListener('error', () => fin(false));
      setTimeout(() => fin(false), 2500);
      a.preload = 'metadata'; a.src = this.url('Hola');
    });
  },
  /* resolves true when played, false when that phrase has no recording (then the caller uses the computer voice) */
  play(t, slow) {
    return new Promise(res => {
      const a = new Audio(); let started = false, done = false;
      const fin = v => { if (!done) { done = true; if (this.cur === a) this.cur = null; res(v); } };
      a.addEventListener('playing', () => { started = true; });
      a.addEventListener('ended', () => fin(true));
      a.addEventListener('error', () => fin(started));
      a.addEventListener('pause', () => { if (started) fin(true); });
      a.preservesPitch = true; a.src = this.url(t); a.playbackRate = slow ? 0.72 : clamp(S.settings.rate / 0.85, 0.6, 1.3);
      this.cur = a;
      a.play().catch(() => fin(false));
    });
  },
  stop() { if (this.cur) { try { this.cur.pause(); } catch (e) { /* ignore */ } this.cur = null; } }
};
const useRec = () => AUDIO.ok && S.settings.recVoice;
const TTS = {
  supported: 'speechSynthesis' in window, voices: [], heVoices: [], seq: 0,
  refresh() {
    if (!this.supported) return;
    const all = speechSynthesis.getVoices();
    this.voices = all.filter(v => /^es([-_]|$)/i.test(v.lang));
    this.heVoices = all.filter(v => /^(he|iw)([-_]|$)/i.test(v.lang));
  },
  usable() { return this.voices.filter(v => S.settings.online || v.localService); },
  /* rank: chosen voice > natural/neural quality > Latin-American neutral accents > Spain */
  rank(v) {
    let r = 0; const n = v.name || '', l = (v.lang || '').replace('_', '-');
    if (/natural|neural|enhanced|premium/i.test(n)) r += 40;
    if (/google/i.test(n)) r += 10;
    r += { 'es-MX': 12, 'es-US': 11, 'es-419': 11, 'es-CO': 9, 'es-AR': 7, 'es-CL': 7, 'es-PE': 7, 'es-ES': 6 }[l] || 3;
    if (S.settings.accent === 'es' && l === 'es-ES') r += 20;
    if (v.localService) r += 5;
    return r;
  },
  ranked() { return [...this.usable()].sort((a, b) => this.rank(b) - this.rank(a)); },
  best() {
    const u = this.usable(); if (!u.length) return null;
    return u.find(v => v.voiceURI === S.settings.voiceURI) || this.ranked()[0];
  },
  he(any) { const u = this.heVoices.filter(v => any || S.settings.online || v.localService); return u.find(v => v.localService) || u[0] || null; },
  hasOnlineOnly() { return this.voices.length > 0 && !this.usable().length; },
  /* split long text into short sentence chunks: Chrome cuts utterances that run longer than ~14 seconds */
  chunks(text) {
    const parts = String(text).match(/[^.!?;:¡¿]+[.!?;:]*|[¡¿][^.!?]*[.!?]*/g) || [String(text)];
    const out = []; let cur = '';
    for (const p of parts.map(x => x.trim()).filter(Boolean)) { if ((cur + ' ' + p).length > 140 && cur) { out.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p; }
    if (cur) out.push(cur);
    return out.length ? out : [String(text)];
  },
  say(text, voice, rate) {
    return new Promise(res => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice; u.lang = voice.lang; u.rate = rate; u.pitch = 1;
      let done = false; const fin = () => { if (!done) { done = true; clearTimeout(guard); res(); } };
      const guard = setTimeout(fin, 2500 + text.length * 160 / rate);
      u.onend = fin; u.onerror = fin;
      try { if (speechSynthesis.paused) speechSynthesis.resume(); } catch (e) { /* ignore */ }
      try { speechSynthesis.speak(u); } catch (e) { fin(); }
    });
  },
  async speak(text, opt = {}) {
    if (!opt.he && useRec() && AUDIO.has(text)) {
      const my = ++this.seq; this.cancelSynth(); AUDIO.stop();
      if (await AUDIO.play(text, opt.slow)) return;
      if (my !== this.seq) return;
    }
    if (!this.supported) { toast('הדפדפן לא תומך בהקראה.'); return; }
    const v = opt.he ? this.he(opt.anyVoice) : this.best();
    if (!v) {
      if (opt.he) return;
      toast(this.hasOnlineOnly() ? 'יש רק קול אונליין. אפשר להפעיל אותו בהגדרות (הטקסט נשלח לגוגל), או להתקין קול ספרדי מקומי.' : 'לא נמצא קול ספרדי מקומי. ראה "בדיקת קול ומיקרופון" להוראות התקנה.', 5200);
      return;
    }
    const my = ++this.seq;
    try { speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    await sleep(40);
    const rate = opt.he ? 1 : opt.slow ? 0.55 : S.settings.rate;
    for (const c of this.chunks(text)) { if (my !== this.seq) return; await this.say(c, v, rate); }
  },
  cancelSynth() { try { if (this.supported) speechSynthesis.cancel(); } catch (e) { /* ignore */ } },
  stop() { this.seq++; AUDIO.stop(); try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
};
if (TTS.supported) { TTS.refresh(); speechSynthesis.addEventListener('voiceschanged', () => TTS.refresh()); }

const Mic = {
  supported: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder),
  stream: null, rec: null, chunks: [],
  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.chunks = []; this.rec = new MediaRecorder(this.stream);
    this.rec.ondataavailable = e => { if (e.data && e.data.size) this.chunks.push(e.data); };
    this.rec.start();
  },
  stop() {
    return new Promise(res => {
      if (!this.rec || this.rec.state === 'inactive') { this.release(); return res(null); }
      this.rec.onstop = () => { const blob = new Blob(this.chunks, { type: this.rec.mimeType || 'audio/webm' }); this.release(); res(blob); };
      this.rec.stop();
    });
  },
  release() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); this.stream = null; if (this.ctx) { try { this.ctx.close(); } catch (e) { /* ignore */ } this.ctx = null; } },
  /* live input level 0..1 for the meter (computed locally, nothing stored) */
  level() {
    if (!this.stream) return 0;
    try {
      if (!this.ctx) { this.ctx = new AudioContext(); this.an = this.ctx.createAnalyser(); this.an.fftSize = 512; this.ctx.createMediaStreamSource(this.stream).connect(this.an); this.buf = new Uint8Array(this.an.fftSize); }
      this.an.getByteTimeDomainData(this.buf); let m = 0; for (const x of this.buf) m = Math.max(m, Math.abs(x - 128));
      return Math.min(1, m / 70);
    } catch (e) { return 0; }
  },
  cancel() { try { if (this.rec && this.rec.state !== 'inactive') this.rec.stop(); } catch (e) { /* ignore */ } this.release(); }
};
function micError(e) {
  const n = e && e.name;
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'הדפדפן חסם את המיקרופון. לחץ על סמל המנעול ליד שורת הכתובת, אפשר מיקרופון ונסה שוב.';
  if (n === 'NotFoundError') return 'לא נמצא מיקרופון במחשב.';
  return 'לא הצלחתי להפעיל את המיקרופון.';
}

/* Recorder box: record yourself, play yourself, compare with the model. Recordings live only in memory. */
function recorderBox(text) {
  let blob = null, url = null, live = false, audio = null;
  const status = h('div', { class: 'hint center', text: 'לחץ על המיקרופון, אמור את הביטוי ולחץ שוב כדי לעצור.' });
  const mic = h('button', { class: 'btn mic', 'aria-label': 'הקלט את עצמך', text: '🎙️' });
  const meterI = h('i'), meter = h('div', { class: 'meter', 'aria-hidden': 'true', hidden: true }, meterI);
  let raf = 0; const tick = () => { meterI.style.width = Math.round(100 * Mic.level()) + '%'; if (live) raf = requestAnimationFrame(tick); };
  const play = h('button', { class: 'btn sec', disabled: true, text: '▶ שמע אותי' });
  const cmp = h('button', { class: 'btn sec', disabled: true, text: '🔁 מודל ואז אני' });
  const playMe = () => new Promise(res => {
    if (!url) return res();
    if (audio) audio.pause();
    audio = new Audio(url); audio.onended = () => res(); audio.onerror = () => res(); audio.play().catch(() => res());
  });
  mic.addEventListener('click', async () => {
    if (!Mic.supported) { toast('הדפדפן לא תומך בהקלטה.'); return; }
    if (!live) {
      try { TTS.stop(); await Mic.start(); live = true; mic.classList.add('live'); mic.textContent = '⏹️'; status.textContent = 'מקליט… לחץ שוב כשסיימת.'; meter.hidden = false; tick(); }
      catch (e) { toast(micError(e), 6000); }
    } else {
      live = false; mic.classList.remove('live'); mic.textContent = '🎙️'; cancelAnimationFrame(raf); meter.hidden = true;
      blob = await Mic.stop();
      if (url) URL.revokeObjectURL(url);
      if (blob && blob.size > 600) {
        url = URL.createObjectURL(blob); play.disabled = false; cmp.disabled = false;
        status.textContent = 'ההקלטה מוכנה. האזן ובדוק אם זה נשמע כמו המודל.';
      } else { url = null; status.textContent = 'לא נקלט קול. נסה שוב, קרוב יותר למיקרופון.'; }
    }
  });
  play.addEventListener('click', playMe);
  cmp.addEventListener('click', async () => { await TTS.speak(text); await sleep(250); await playMe(); });
  const btns = h('div', { class: 'row', 'data-rec': '1' }, play, cmp);
  btns.style.justifyContent = 'center';
  const box = h('div', { class: 'stack center' }, mic, meter, status, btns);
  box.cleanup = () => { live = false; cancelAnimationFrame(raf); Mic.cancel(); if (audio) audio.pause(); if (url) URL.revokeObjectURL(url); };
  return box;
}

/* ===== on-device speech recognition (never falls back to cloud) ===== */
const ASR = {
  cls: window.SpeechRecognition || window.webkitSpeechRecognition, status: 'unknown', lang: '', cur: null,
  async check() {
    const C = this.cls;
    if (!C || !('processLocally' in C.prototype) || typeof C.available !== 'function') { this.status = 'unsupported'; return this.status; }
    let best = 'unavailable', bestLang = '';
    for (const l of (S.settings.accent === 'es' ? ['es-ES', 'es-419', 'es-MX', 'es-US'] : ['es-419', 'es-MX', 'es-US', 'es-ES'])) {
      try {
        const r = await C.available({ langs: [l], processLocally: true });
        if (r === 'available') { best = 'ready'; bestLang = l; break; }
        if ((r === 'downloadable' || r === 'downloading') && best !== 'downloadable') { best = 'downloadable'; bestLang = l; }
      } catch (e) { /* try next */ }
    }
    this.status = best; this.lang = bestLang; return best;
  },
  async install() {
    try { const ok = await this.cls.install({ langs: [this.lang], processLocally: true }); await this.check(); return !!ok && this.status === 'ready'; }
    catch (e) { return false; }
  },
  listen(lang) {
    return new Promise((resolve, reject) => {
      const r = new this.cls();
      r.lang = lang || this.lang; r.processLocally = true;
      if (r.processLocally !== true) return reject(new Error('local-only-unavailable'));
      r.interimResults = false; r.continuous = false; r.maxAlternatives = 3;
      let done = false;
      r.onresult = e => { done = true; resolve([...e.results[0]].map(a => a.transcript)); };
      r.onerror = e => { if (!done) { done = true; reject(new Error(e.error || 'error')); } };
      r.onend = () => { if (!done) { done = true; resolve([]); } };
      this.cur = r;
      try { r.start(); } catch (e) { reject(e); }
    });
  },
  stop() { try { this.cur && this.cur.stop(); } catch (e) { /* ignore */ } }
};

/* ===== scoring ===== */
function lev(a, b) {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => { const r = new Array(n + 1).fill(0); r[0] = i; return r; });
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
const sim = (a, b) => (!a && !b) ? 1 : 1 - lev(a, b) / Math.max(a.length, b.length);
function scoreSpeech(target, heardList) {
  const disp = target.replace(/[¿?¡!.,;:"“”()«»…—–]/g, ' ').replace(/-/g, ' ').split(/\s+/).filter(Boolean);
  const T = disp.map(w => flatEs(w));
  let best = { score: 0, words: disp.map(w => ({ w, st: 'miss' })), heard: '' };
  for (const heard of heardList) {
    const H = flatEs(heard).split(' ').filter(Boolean);
    const dp = Array.from({ length: T.length + 1 }, () => new Array(H.length + 1).fill(0));
    for (let i = 1; i <= T.length; i++) for (let j = 1; j <= H.length; j++) {
      const s = sim(T[i - 1], H[j - 1]);
      dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1], s >= 0.5 ? dp[i - 1][j - 1] + s : 0);
    }
    const sims = new Array(T.length).fill(0);
    let i = T.length, j = H.length;
    while (i > 0 && j > 0) {
      const s = sim(T[i - 1], H[j - 1]);
      if (s >= 0.5 && Math.abs(dp[i][j] - (dp[i - 1][j - 1] + s)) < 1e-9) { sims[i - 1] = s; i--; j--; }
      else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
    }
    const wordAvg = avg(sims);
    const full = sim(T.join(' '), H.join(' '));
    const score = 0.6 * wordAvg + 0.4 * full;
    if (score > best.score || !best.heard) best = { score, heard, words: disp.map((w, k) => ({ w, st: sims[k] >= 0.99 ? 'ok' : sims[k] >= 0.7 ? 'close' : 'miss' })) };
  }
  return best;
}
function speechHints(words) {
  const out = [];
  for (const x of words) {
    if (x.st === 'ok') continue;
    const w = flatEs(x.w);
    const add = t => { if (!out.includes(t)) out.push(t); };
    if (/rr|^r/.test(w)) add('R מתגלגלת: אפשר לתרגל "טרררר" עם קצה הלשון.');
    else if (/j|g[ei]/.test(w)) add('J (וגם ge/gi) נשמעת כמו ח׳.');
    else if (/h/.test(w)) add('H שקטה: אל תבטא אותה.');
    else if (/ll|y/.test(w)) add('LL ו-Y נשמעות כמו י׳.');
    else if (/n/.test(w) && /ñ/.test(x.w.toLowerCase())) add('Ñ נשמעת "ני".');
    else if (/ce|ci|z/.test(w)) add('Z / ce / ci נשמעות כמו ס׳ באמריקה הלטינית.');
    else if (/qu/.test(w)) add('QU נשמעת כמו ק׳ (בלי ו׳).');
    else if (/ch/.test(w)) add('CH נשמעת כמו צ׳.');
    if (out.length >= 2) break;
  }
  return out;
}

/* ===== learning engine: spaced repetition, adaptive pace, exercises, flows ===== */
const INTERVALS = [0, 1, 2, 4, 7, 14, 30, 60];
class Exit extends Error { }
const RUN = { reject: null };
function abortRun() { if (RUN.reject) { const r = RUN.reject; RUN.reject = null; r(new Exit()); } Mic.cancel(); ASR.stop(); TTS.stop(); }

function rec(id, q, once) {
  if (!ITEMS[id]) return;
  const now = Date.now();
  const c = S.srs[id] || (S.srs[id] = { b: 0, d: 0, r: 0, l: 0, n: 0, ok: 0, t: 0 });
  const first = !once || !once.has(id);
  if (once) once.add(id);
  c.n++; c.t = now;
  if (q === 0) { c.l++; c.b = Math.max(0, c.b - 1); c.d = now + 10 * MIN; }
  else if (first) { c.ok++; c.r++; if (q === 2) c.b = Math.min(7, c.b + 1); c.d = c.b === 0 ? now + 10 * MIN : now + Math.max(1, INTERVALS[c.b]) * DAY; }
  else { c.ok++; }
  const dk = dayKey(), dd = S.stats.days[dk] || (S.stats.days[dk] = { n: 0, ok: 0 });
  dd.n++; if (q > 0) dd.ok++;
  S.stats.recent.push(q > 0 ? 1 : 0); if (S.stats.recent.length > 40) S.stats.recent.shift();
  S.stats.total.n++; if (q > 0) S.stats.total.ok++;
  save();
}
function touch(id) { if (ITEMS[id] && !S.srs[id]) { S.srs[id] = { b: 0, d: Date.now() + 10 * MIN, r: 0, l: 0, n: 0, ok: 0, t: Date.now() }; save(); } }
const dueIds = () => Object.keys(S.srs).filter(id => ITEMS[id] && S.srs[id].d <= Date.now()).sort((a, b) => S.srs[a].d - S.srs[b].d);
const learnedIds = () => Object.keys(S.srs).filter(id => ITEMS[id]);
function pace() {
  if (S.settings.pace !== 'auto') return S.settings.pace;
  const r = S.stats.recent; if (r.length < 12) return 'normal';
  const a = avg(r.slice(-30));
  return a < 0.65 ? 'slow' : (a > 0.88 && r.length >= 20) ? 'fast' : 'normal';
}
const PACE_LABEL = { slow: 'איטי ובטוח', normal: 'רגיל', fast: 'מהיר' };
const stepSize = () => ({ slow: 3, normal: 4, fast: 5 })[pace()];
const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
const nOpts = () => pace() === 'slow' ? 3 : 4;
const lp = id => S.progress.lessons[id] || (S.progress.lessons[id] = { done: false, steps: 0, best: 0, tries: 0, last: 0, known: false });
const bp = id => S.progress.banks[id] || (S.progress.banks[id] = { done: false, steps: 0, best: 0, tries: 0, last: 0, known: false });
const tp = id => S.progress.topics[id] || (S.progress.topics[id] = { core: false, extra: false, explain: 0, simplify: 0, last: 0, best: 0, tries: 0, steps: 0, done: false });
function nextLesson() { return LESSONS.find(l => !(S.progress.lessons[l.id] && S.progress.lessons[l.id].done)); }

/* ===== run frame & feedback ===== */
function runFrame(fr, extra) {
  const body = h('div', { class: 'stack' });
  $('#nav').hidden = true;
  mount(h('div', { class: 'topbar' },
    h('button', { class: 'btn back iconbtn sec', 'aria-label': 'יציאה', text: '✕', onclick: async () => { if (await confirmBox('לצאת מהתרגול? מה שהתקדמת בו נשמר.', 'צא')) abortRun(); } }),
    h('div', { class: 'grow' }, h('div', { class: 'small muted', text: fr.title || '' }), bar((fr.frac || 0) * 100, true))), body);
  return body;
}
function feedback(kind, title, detail, onNext, label) {
  const btn = h('button', { class: 'btn block big', text: label || 'המשך', onclick: onNext });
  const box = h('div', { class: 'fb ' + kind, role: 'status' }, h('strong', { text: title }), detail, h('div', { style: null }), btn);
  setTimeout(() => btn.focus(), 50);
  return box;
}
const esSpan = t => h('span', { class: 'es', lang: 'es', text: t });

/* distractors */
function distract(x, n, key, scope) {
  const out = [], seen = new Set([x[key]]);
  const add = ids => { for (const i of ids) { const v = ITEMS[i] && ITEMS[i][key]; if (v && !seen.has(v) && out.length < n) { seen.add(v); out.push(i); } } };
  add(shuffle((scope || []).filter(i => i !== x.id)));
  if (out.length < n) add(shuffle(Object.keys(ITEMS)));
  return out;
}

/* ===== exercises (each returns a promise resolving to {q}) ===== */
function choiceEx(fr, { prompt, head, opts, correct, detail, autoPlay }) {
  return new Promise((res, rej) => {
    RUN.reject = rej;
    const body = runFrame(fr);
    const optsEl = h('div', { class: 'opts' }), fb = h('div');
    let answered = false;
    opts.forEach((o, i) => {
      const b = h('button', { class: 'opt', dataset: { ok: i === correct ? '1' : '0' } }, o);
      b.addEventListener('click', () => {
        if (answered) return; answered = true;
        const ok = i === correct;
        b.classList.add(ok ? 'ok' : 'no'); optsEl.children[correct].classList.add('ok');
        $$('.opt', optsEl).forEach(x => x.disabled = true);
        fb.replaceChildren(feedback(ok ? 'ok' : 'no', ok ? 'נכון! 👏' : 'כמעט. התשובה הנכונה מסומנת.', detail(), () => res({ q: ok ? 2 : 0 })));
        if (ok && autoPlay) TTS.speak(autoPlay);
      });
      optsEl.append(b);
    });
    body.append(h('div', { class: 'card stage' }, h('div', { class: 'muted', text: prompt }), head, optsEl), fb);
    if (autoPlay && fr.listen) setTimeout(() => TTS.speak(autoPlay), 250);
  });
}
function exListen(x, scope, fr) {
  const ids = shuffle([x.id, ...distract(x, nOpts() - 1, 'he', scope)]);
  const head = h('div', { class: 'stack' }, centerRow(h('button', { class: 'btn big', text: '🔊 שמע', onclick: () => TTS.speak(x.es) }), h('button', { class: 'btn sec big', text: '🐢 לאט', onclick: () => TTS.speak(x.es, { slow: true }) })));
  return choiceEx({ ...fr, listen: true }, {
    prompt: 'מה זה אומר?', head, opts: ids.map(i => ITEMS[i].he), correct: ids.indexOf(x.id),
    detail: () => h('div', null, esSpan(x.es), trLine(x, true)), autoPlay: x.es
  });
}
function exSee(x, scope, fr) {
  const ids = shuffle([x.id, ...distract(x, nOpts() - 1, 'es', scope)]);
  const head = h('div', { class: 'meaning', text: x.he });
  return choiceEx(fr, {
    prompt: 'איך אומרים בספרדית?', head, opts: ids.map(i => esSpan(ITEMS[i].es)), correct: ids.indexOf(x.id),
    detail: () => h('div', null, esSpan(x.es), trLine(x, true)), autoPlay: x.es
  });
}
function exBuild(x, scope, fr, prompt) {
  return new Promise((res, rej) => {
    RUN.reject = rej;
    const body = runFrame(fr);
    const toks = x.es.split(/\s+/), tgt = toks.map(flatEs).join(' ');
    const extra = [];
    for (const id of shuffle(scope || Object.keys(ITEMS))) {
      const it = ITEMS[id]; if (!it) continue;
      for (const w of shuffle(it.es.split(/\s+/))) {
        const f = flatEs(w);
        if (f.length > 1 && !tgt.split(' ').includes(f) && !extra.some(e => flatEs(e) === f)) { extra.push(w); break; }
      }
      if (extra.length >= 2) break;
    }
    const bank = shuffle([...toks, ...extra]).map((w, i) => ({ w, i }));
    const placed = [];
    const ans = h('div', { class: 'answer', 'aria-label': 'המשפט שלך' }), pool = h('div', { class: 'chips', style: null });
    pool.style.direction = 'ltr';
    const fb = h('div');
    const check = h('button', { class: 'btn block big', text: 'בדוק', disabled: true });
    const chipEls = {};
    const redraw = () => {
      ans.replaceChildren(...placed.map(i => h('button', { class: 'wchip', text: bank[i].w, onclick: () => { placed.splice(placed.indexOf(i), 1); redraw(); } })));
      bank.forEach(b => chipEls[b.i].classList.toggle('used', placed.includes(b.i)));
      check.disabled = placed.length === 0;
    };
    bank.forEach(b => { chipEls[b.i] = h('button', { class: 'wchip', text: b.w, onclick: () => { placed.push(b.i); redraw(); } }); pool.append(chipEls[b.i]); });
    check.addEventListener('click', () => {
      const ok = placed.map(i => flatEs(bank[i].w)).join(' ') === tgt;
      check.hidden = true; ans.style.borderBottomColor = ok ? 'var(--good)' : 'var(--bad)';
      $$('.wchip', body).forEach(c => c.disabled = true);
      fb.replaceChildren(feedback(ok ? 'ok' : 'no', ok ? 'מושלם! 👏' : 'כמעט. כך זה נראה:', h('div', null, esSpan(x.es), trLine(x, true), h('div', { class: 'muted', text: x.he })), () => res({ q: ok ? 2 : 0 })));
      TTS.speak(x.es);
    });
    body.append(h('div', { class: 'card stage' },
      h('div', { class: 'muted', text: prompt || 'בנה את המשפט בספרדית' }), h('div', { class: 'meaning', text: x.he }), ans, pool), check, fb);
    redraw();
  });
}
function exRecall(x, fr) {
  return new Promise((res, rej) => {
    RUN.reject = rej;
    const body = runFrame(fr);
    const rev = h('button', { class: 'btn block big', text: 'הצג תשובה' }), area = h('div', { class: 'stack' });
    rev.addEventListener('click', () => {
      rev.hidden = true;
      area.replaceChildren(esText(x), trLine(x), playBtns(x.es),
        h('div', { class: 'muted', text: 'איך היה?' }),
        h('div', { class: 'grid g3' },
          h('button', { class: 'btn warm', text: 'לא זכרתי', onclick: () => res({ q: 0 }) }),
          h('button', { class: 'btn sec', text: 'בקושי', onclick: () => res({ q: 1 }) }),
          h('button', { class: 'btn', text: 'ידעתי', onclick: () => res({ q: 2 }) })));
      TTS.speak(x.es);
    });
    body.append(h('div', { class: 'card stage stack' }, h('div', { class: 'muted', text: 'אמור בקול בספרדית:' }), h('div', { class: 'meaning', text: x.he }), rev, area));
  });
}
function exSpeak(x, fr, { allowSkip } = {}) {
  return new Promise((res, rej) => {
    RUN.reject = rej;
    const body = runFrame(fr);
    const stage = h('div', { class: 'stack center' }), out = h('div', { class: 'stack' });
    const card = h('div', { class: 'card stage stack' }, h('div', { class: 'muted', text: 'האזן, ואז אמור בקול:' }), esText(x), trLine(x), h('div', { class: 'meaning', text: x.he }), playBtns(x.es), stage, out);
    body.append(card);
    let done = false; const finish = q => { if (done) return; done = true; if (rb) rb.cleanup(); res({ q }); };
    let rb = null;
    const selfGrade = () => {
      stage.replaceChildren(); out.replaceChildren();
      rb = recorderBox(x.es); stage.append(rb);
      out.append(h('div', { class: 'muted center', text: 'איך נשמע?' }), h('div', { class: 'grid g3' },
        h('button', { class: 'btn warm', text: 'צריך עוד תרגול', onclick: () => finish(0) }),
        h('button', { class: 'btn sec', text: 'דומה', onclick: () => finish(1) }),
        h('button', { class: 'btn', text: 'כמו המודל', onclick: () => finish(2) })));
    };
    if (ASR.status === 'ready') {
      const pb = pronBox(x, r => { out.replaceChildren(h('button', { class: 'btn block big', text: 'המשך', onclick: () => finish(r.pct >= 85 ? 2 : r.pct >= 60 ? 1 : 0) })); });
      stage.append(pb, h('button', { class: 'btn ghost sm', text: 'בלי זיהוי אוטומטי: אעריך בעצמי', onclick: selfGrade }));
    } else {
      selfGrade();
      const why = ASR.status === 'downloadable' ? 'כדי שהאפליקציה תשמע ותעריך, אפשר להוריד חבילת זיהוי דיבור מקומית (הגדרות > זיהוי דיבור).' : 'זיהוי דיבור מקומי לא זמין בדפדפן הזה. אפשר להקליט, להשוות ולהעריך בעצמך.';
      card.append(h('div', { class: 'hint', text: why }));
    }
    if (allowSkip) card.append(h('button', { class: 'btn ghost sm', text: 'דלג', onclick: () => finish(1) }));
  });
}

/* ===== pronunciation score: the app listens and gives a 0-100 score ===== */
const pronStars = p => p >= 90 ? 5 : p >= 80 ? 4 : p >= 65 ? 3 : p >= 50 ? 2 : 1;
function pronBox(x, onScore) {
  const status = h('div', { class: 'hint center', text: PLATFORM.android ? 'לחץ על המיקרופון, ובחלון שנפתח אמור את הביטוי.' : 'לחץ על המיקרופון ואמור את הביטוי. האפליקציה תקשיב ותיתן ציון.' });
  const mic = h('button', { class: 'btn mic', 'aria-label': 'דבר וקבל ציון', text: '🎙️' });
  const res = h('div', { class: 'stack' });
  let busy = false;
  mic.addEventListener('click', async () => {
    if (busy) { ASR.stop(); return; }
    busy = true; TTS.stop(); mic.classList.add('live'); status.textContent = 'מקשיב… אמור את הביטוי'; res.replaceChildren();
    try {
      const heard = await ASR.listen();
      mic.classList.remove('live'); busy = false;
      if (!heard.length || !String(heard[0]).trim()) { status.textContent = 'לא שמעתי כלום. נסה שוב, קרוב יותר למיקרופון.'; return; }
      const sc = scoreSpeech(x.es, heard), pct = Math.round(100 * sc.score), stars = pronStars(pct);
      const kind = pct >= 85 ? 'ok' : pct >= 60 ? 'mid' : 'no';
      const verdict = { ok: 'מצוין! נשמע נכון 👏', mid: 'טוב ומובן 👍 אפשר לדייק עוד קצת', no: 'עוד לא ברור. הקשב למודל ונסה שוב' }[kind];
      if (x.id && S.srs[x.id]) { S.srs[x.id].p = Math.max(S.srs[x.id].p || 0, pct); save(); }
      status.textContent = 'לחץ שוב על המיקרופון כדי לנסות לשפר את הציון.';
      res.replaceChildren(h('div', { class: 'fb ' + kind + ' stack' },
        h('div', { class: 'row' }, ring(pct, 'ציון הגייה'), h('div', { class: 'grow' }, h('b', { text: 'ציון הגייה: ' + pct }), h('div', { class: 'stars', 'aria-label': stars + ' כוכבים', text: '★'.repeat(stars) + '☆'.repeat(5 - stars) }), h('div', { text: verdict }))),
        h('div', { class: 'small muted', text: 'ירוק = נשמע נכון · צהוב = קרוב · אדום = לא נשמע ברור' }),
        h('div', { style: null }, ...sc.words.map(w => h('button', { class: 'wd ' + w.st, text: w.w, title: 'שמע את המילה', onclick: () => TTS.speak(w.w, { slow: true }) }))),
        h('div', { class: 'small muted' }, 'מה ששמעתי: ', esSpan(sc.heard)),
        ...speechHints(sc.words).map(t => h('div', { class: 'small', text: '💡 ' + t })),
        h('div', { class: 'small muted', text: 'הציון מבוסס על כמה מהמילים זוהו נכון. הוא הערכה, לא שיפוט סופי.' })));
      if (onScore) onScore({ pct, kind });
    } catch (e) {
      mic.classList.remove('live'); busy = false;
      status.textContent = (e && e.message === 'not-allowed') ? micError({ name: 'NotAllowedError' }) : 'הזיהוי לא הצליח. נסה שוב.';
    }
  });
  return h('div', { class: 'stack center' }, mic, status, res);
}

/* exercise lists */
function exercisesForItem(x, scope) {
  const wc = x.es.split(/\s+/).length;
  return [{ x, f: fr => exListen(x, scope, fr) }, { x, f: fr => wc >= 3 ? exBuild(x, scope, fr) : exSee(x, scope, fr) }];
}
async function runList(list, { title, once } = {}) {
  const results = [], q = [...list], runSet = once || new Set();
  let total = list.length, n = 0;
  while (q.length) {
    const ex = q.shift(); n++;
    const r = await ex.f({ title, frac: (n - 1) / total });
    results.push({ id: ex.x && ex.x.id, q: r.q, first: !ex.retry });
    if (ex.x && ex.x.id) rec(ex.x.id, r.q, runSet);
    if (r.q === 0 && !ex.retry) { q.push({ ...ex, retry: true }); total++; }
  }
  RUN.reject = null;
  return results;
}
function teachItems(items, { title }) {
  return new Promise((res, rej) => {
    RUN.reject = rej;
    let i = 0, rb = null;
    const show = () => {
      if (rb) { rb.cleanup(); rb = null; }
      const x = items[i]; touch(x.id);
      const body = runFrame({ title, frac: i / items.length });
      const recArea = h('div');
      const recBtn = h('button', { class: 'btn sec', text: '🎙️ הקלט והשווה', onclick: () => { if (rb) { rb.cleanup(); rb = null; recArea.replaceChildren(); recBtn.textContent = '🎙️ הקלט והשווה'; } else { rb = recorderBox(x.es); recArea.replaceChildren(rb); recBtn.textContent = 'הסתר הקלטה'; } } });
      const scoreArea = h('div');
      const scoreBtn = ASR.status === 'ready' ? h('button', { class: 'btn sec', text: '🎯 דבר וקבל ציון', onclick: () => { if (rb) { rb.cleanup(); rb = null; recArea.replaceChildren(); recBtn.textContent = '🎙️ הקלט והשווה'; } scoreArea.replaceChildren(pronBox(x)); scoreBtn.hidden = true; } }) : null;
      body.append(h('div', { class: 'small muted center', text: 'מילה ' + (i + 1) + ' מתוך ' + items.length + ' · האזן וחזור אחרי הקול' }), itemCard(x),
        h('div', { class: 'card flat stack' }, centerRow(recBtn, scoreBtn), recArea, scoreArea),
        h('button', { class: 'btn block big', text: i < items.length - 1 ? 'הבנתי, הבא ←' : 'הבנתי, נעבור לתרגול ←', onclick: () => { if (rb) rb.cleanup(); i++; if (i < items.length) show(); else { RUN.reject = null; res(); } } }));
      setTimeout(() => TTS.speak(x.es), 350);
    };
    show();
  });
}
function interstitial(title, text, yes, no) {
  return new Promise((res, rej) => {
    RUN.reject = rej;
    mount(h('div', { class: 'card stage stack' }, h('div', { style: null, class: 'big-es', text: '🌟' }), h('h2', { text: title }), h('p', { text }),
      h('button', { class: 'btn big block', text: yes, onclick: () => { RUN.reject = null; res(true); } }),
      h('button', { class: 'btn sec block', text: no, onclick: () => { RUN.reject = null; res(false); } })));
  });
}

/* ===== lesson flow ===== */
const progOf = L => L.isBank || L.isCustom ? bp(L.id) : lp(L.id);
async function lessonFlow(L) {
  const P = progOf(L), size = stepSize(), chunks = chunk(L.items, size);
  const once = new Set(), wrong = {};
  let k = (P.steps > 0 && P.steps < chunks.length) ? P.steps : 0;
  for (; k < chunks.length; k++) {
    const its = chunks[k].map(i => ITEMS[i]), title = L.title + ' · שלב ' + (k + 1) + ' מתוך ' + chunks.length;
    await teachItems(its, { title });
    /* recognition first, then (for normal/fast pace) say it from memory: the Pimsleur-style "anticipation" step */
    const recall = pace() === 'fast' ? its : pace() === 'normal' ? pick(its, 1) : [];
    const res = await runList([...shuffle(its.flatMap(x => exercisesForItem(x, L.items))), ...recall.map(x => ({ x, f: fr => exRecall(x, fr) }))], { title, once });
    res.forEach(r => { if (r.q === 0) wrong[r.id] = (wrong[r.id] || 0) + 1; });
    P.steps = k + 1; P.last = Date.now(); save();
    if (k < chunks.length - 1) {
      const more = await interstitial('כל הכבוד, סיימת שלב ' + (k + 1), 'נשארו עוד ' + (chunks.length - k - 1) + ' שלבים בשיעור. אפשר להמשיך עכשיו, או לעצור ולחזור מאוחר יותר בדיוק מכאן.', 'ממשיכים לשלב הבא', 'עוצר כאן');
      if (!more) { throw new Exit(); }
    }
  }
  // final check
  const all = L.items.map(i => ITEMS[i]), tests = pick(all, Math.min(8, all.length));
  const tlist = tests.map((x, i) => ({ x, f: fr => (i % 2 ? (x.es.split(/\s+/).length >= 3 ? exBuild(x, L.items, fr) : exSee(x, L.items, fr)) : exListen(x, L.items, fr)) }));
  const tres = await runList(tlist, { title: 'בוחן קצר: ' + L.title, once });
  const firstTry = tres.filter(r => r.first); const pct = Math.round(100 * firstTry.filter(r => r.q > 0).length / Math.max(1, firstTry.length));
  tres.forEach(r => { if (r.q === 0) wrong[r.id] = (wrong[r.id] || 0) + 1; });
  const hard = Object.keys(wrong).sort((a, b) => wrong[b] - wrong[a]);
  // speaking finale: the longest sentence
  const longest = [...all].sort((a, b) => b.es.length - a.es.length)[0];
  await runList([{ x: longest, f: fr => exSpeak(longest, fr, { allowSkip: true }) }], { title: 'דיבור: ' + L.title, once });
  const was = P.done; P.done = P.done || pct >= 60; P.best = Math.max(P.best, pct); P.tries++; P.steps = 0; P.last = Date.now(); save(true);
  let hwMade = false;
  if (pct >= 60 && !S.hw.some(w => w.lesson === L.id && !w.done)) { makeHomework(L, hard); hwMade = true; }
  return { pct, passed: pct >= 60, first: !was && pct >= 60, hwMade };
}
function makeHomework(L, hard) {
  const sp = (hard.length ? hard : L.items).slice(0, 4);
  const tasks = [
    { k: 'speak', t: 'תרגל בקול ובדוק את ההגייה של ' + sp.length + ' ביטויים מהשיעור', done: false, items: sp },
    { k: 'quiz', t: 'חידון חזרה קצר על השיעור (בלי לחץ)', done: false, items: L.items.slice(0, 8) },
    ...(L.hw || []).slice(0, 3).map(t => ({ k: 'mission', t, done: false, items: [] }))
  ];
  S.hw.push({ id: 'hw' + L.id + Date.now().toString(36), lesson: L.id, created: Date.now(), done: false, tasks });
  if (S.hw.length > 200) S.hw.shift();
  save();
}

/* ===== review / free practice ===== */
function reviewExercises(ids) {
  const scope = learnedIds();
  return ids.map(id => {
    const x = ITEMS[id], b = (S.srs[id] || { b: 0 }).b, wc = x.es.split(/\s+/).length;
    if (b <= 2) return { x, f: fr => exListen(x, scope, fr) };
    if (b <= 4) return { x, f: fr => wc >= 3 ? exBuild(x, scope, fr) : exSee(x, scope, fr) };
    return { x, f: fr => exRecall(x, fr) };
  });
}
async function reviewFlow(ids, title) {
  const res = await runList(reviewExercises(ids), { title });
  const ok = res.filter(r => r.first && r.q > 0).length, n = res.filter(r => r.first).length;
  return { n, ok };
}

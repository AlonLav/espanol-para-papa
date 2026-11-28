/* ===== views A: router helpers, home, lessons, practice, topics, driver, dialogs ===== */
const go = p => { if (location.hash === '#' + p) route(); else location.hash = p; };
async function guarded(fn) {
  try { await fn(); }
  catch (e) { if (!(e instanceof Exit)) { console.error(e); toast('משהו השתבש, חוזרים למסך הקודם.'); } route(); }
}
const greeting = () => { const hr = new Date().getHours(); return hr < 5 ? 'לילה טוב' : hr < 12 ? 'בוקר טוב' : hr < 17 ? 'צהריים טובים' : hr < 21 ? 'ערב טוב' : 'לילה טוב'; };
const rowItem = (x, extra) => h('div', { class: 'li' },
  h('div', { class: 'pbtns' }, h('button', { class: 'btn iconbtn sm', 'aria-label': 'שמע', text: '🔊', onclick: () => TTS.speak(x.es) }), slowBtn(x.es)),
  h('div', { class: 'grow' }, h('div', null, esSpan(x.es), ' ', h('span', { class: 'muted', text: '· ' + x.he })), trLine(x, true), extra),
);
function summaryScreen({ title, pct, msg, actions }) {
  $('#nav').hidden = false;
  mount(h('div', { class: 'card stage stack' }, pct != null && centerRow(ring(pct, title)), h('h2', { text: title }), h('p', { text: msg }),
    ...actions.map(a => h('button', { class: 'btn ' + (a.kind || '') + ' big block', text: a.label, onclick: a.fn }))));
}
function dueBadge(n) { return n > 0 ? h('span', { class: 'badge', text: n }) : null; }
function tile(ic, label, sub, onclick, rec, badge) {
  return h('button', { class: 'tile' + (rec ? ' rec' : ''), onclick }, h('div', { class: 'ic', text: ic }), h('b', null, label, badge), sub && h('div', { class: 'sub', text: sub }));
}

function vHome() {
  const due = dueIds().length, nl = nextLesson(), P = nl && lp(nl.id);
  const done = LESSONS.filter(l => lp(l.id).done).length;
  const hwOpen = S.hw.filter(w => !w.done).length;
  const hero = h('div', { class: 'hero stack' },
    h('div', { class: 'row' }, appLogo(44), h('div', { class: 'small', text: greeting() })),
    h('h1', { text: S.profile.name ? 'שלום ' + S.profile.name : 'שלום וברוך הבא' }),
    h('p', { text: 'ספרדית צעד אחר צעד, בקצב שלך. בלי לחץ ובלי למהר.' }),
    nl ? h('button', { class: 'btn main big block', text: (P.steps > 0 ? 'ממשיכים: ' : 'מתחילים: ') + 'שיעור ' + nl.n + ' · ' + nl.title, onclick: () => go('/lesson/' + nl.id) })
      : h('div', { class: 'big', text: '🎉 סיימת את כל השיעורים! אפשר לחזור, לתרגל ולהעמיק בנושאים.' }),
    h('div', { class: 'row' }, due > 0
      ? h('button', { class: 'btn sec', onclick: () => startReview(), text: 'חזרה יומית (' + due + ')' })
      : h('span', { class: 'small', text: 'אין חזרות ממתינות ✓' }),
      h('span', { class: 'small', text: done + ' שיעורים הושלמו מתוך ' + LESSONS.length })));
  const rec = recommendedTopics().slice(0, 1)[0];
  const cards = [hero];
  if (!setupDone()) cards.push(h('div', { class: 'card warm row sb' }, h('div', { class: 'grow' }, h('b', { text: '🔧 הכנה ראשונה של המחשב' }), h('div', { class: 'small', text: S.settings.setupSeen ? 'עוד לא הכול מוכן להקראה ברורה ולבדיקת הגייה.' : '5–10 דקות, פעם אחת: קול ספרדי ברור, מיקרופון וזיהוי דיבור.' })), h('button', { class: 'btn warm', text: 'להכנה', onclick: () => go('/setup') })));
  if (window.__install) cards.push(h('div', { class: 'card tint row sb' }, h('div', { class: 'grow' }, h('b', { text: '🖥️ כפתור על שולחן העבודה' }), h('div', { class: 'small', text: 'התקן את האפליקציה במחשב, ותפתח אותה בלחיצה אחת כמו כל תוכנה.' })), h('button', { class: 'btn', text: 'התקן', onclick: async () => { const p = window.__install; window.__install = null; try { p.prompt(); await p.userChoice; } catch (e) { /* ignore */ } vHome(); } })));
  if (!CLOUD.status().on && CLOUD.canSignIn() && !S.settings.cloudAsked) cards.push(h('div', { class: 'card warm stack' }, h('b', { text: '☁️ סנכרון אוטומטי בין הטלפון למחשב' }), h('div', { class: 'small', text: 'מתחברים פעם אחת עם חשבון הגוגל, וההתקדמות עוברת לבד.' }), h('div', { class: 'row' }, h('button', { class: 'btn warm', text: 'להתחברות', onclick: () => go('/sync') }), h('button', { class: 'btn ghost sm', text: 'לא עכשיו', onclick: () => { S.settings.cloudAsked = true; save(); vHome(); } }))));
  if (!CLOUD.status().on && S.lastSync && Date.now() - S.lastSync > 3 * DAY) cards.push(h('div', { class: 'card tint row sb' }, h('div', { class: 'grow small', text: '🔄 עברו ' + Math.floor((Date.now() - S.lastSync) / DAY) + ' ימים מהסנכרון האחרון עם ה' + (PLATFORM.android ? 'מחשב' : 'טלפון') + '.' }), h('button', { class: 'btn sm', text: 'לסנכרון', onclick: () => go('/sync') })));
  cards.push(pathCard(), goalCard());
  const learnedN = learnedIds().length;
  cards.push(h('div', { class: 'grid g3' },
    tile('🤖', 'שיחה חיה עם AI', 'מדברים עם תייר וירטואלי', () => go('/chat')),
    tile('🎵', 'שירים ומוזיקה', 'לומדים עם קצב', () => go('/music')),
    tile('🗣️', 'תרגם ואמור', 'כתוב או אמור בעברית, שמע בספרדית', () => go('/translate')),
    tile('🔢', 'מספרים עד 1000', 'מחשבון, שמע ובחר, הקלד', () => go('/numbers')),
    tile('🚕', 'מצב נהג', 'ביטויים מהירים לפי מצב', () => go('/driver')),
    tile('📍', 'נושאים ואתרים', rec ? 'מומלץ: ' + rec.title : 'ירושלים, דתות, מורשת', () => go('/topics'), !!rec),
    tile('📚', 'ספריית מילים', BANKS.length + ' נושאים לחיי היום-יום', () => go('/words')),
    tile('⭐', 'הנושאים שלי', S.custom.length ? S.custom.length + ' נושאים שבנית' : 'בנה נושא משלך', () => go('/mine')),
    tile('🎧', 'שיעור שמע', 'לומדים באוזניים, בלי מסך', () => go('/audio')),
    tile('🧩', 'משחק התאמה', learnedN >= 3 ? 'התאם ביטוי לפירוש' : 'אחרי השיעור הראשון', () => learnedN >= 3 ? matchGame(learnedIds().sort((a, b) => S.srs[a].b - S.srs[b].b).slice(0, 15), 'משחק התאמה') : toast('קודם נלמד כמה ביטויים בשיעור הראשון.')),
    tile('🧱', 'בונים משפטים', foundationPct() >= 100 ? 'יסודות + כל מה שלמדת' : 'אחרי מילות היסוד', () => startCombo(learnedIds().length >= 6 ? learnedIds() : BANKS.find(b => b.id === 'b09').items, 'בונים משפטים')),
    tile('💬', 'שיחות', 'תרגול שיחה עם אורחים', () => go('/dialogs')),
    tile('🎙️', 'תרגול הגייה', 'דבר ובדוק את עצמך', () => startSpeakPractice()),
    tile('🧭', 'מדריך קשיים וניבים', 'מה קשה ואיך מתגברים', () => go('/guide')),
    tile('🔎', 'שאל או חפש', 'מילה, ביטוי או שאלה', () => go('/ask')),
    tile('📝', 'שיעורי בית', hwOpen ? hwOpen + ' פתוחים' : 'הכול מסודר', () => go('/homework'), false, dueBadge(hwOpen)),
    tile('📊', 'ההתקדמות שלי', 'קצב, חזרות ונתונים', () => go('/progress'))));
  const pc = pace(), r = S.stats.recent;
  if (r.length >= 12) cards.push(h('div', { class: 'card flat small' }, '🎯 הקצב הנוכחי שלך: ', h('b', { text: PACE_LABEL[pc] }), ' (',
    pc === 'slow' ? 'האפליקציה מקטינה את גודל הצעדים ומוסיפה חזרות' : pc === 'fast' ? 'אתה מתקדם יפה! הצעדים גדלים מעט' : 'ההתקדמות מאוזנת', ')'));
  const old = S.lastBackup ? (Date.now() - S.lastBackup) / DAY : 99;
  if (done > 0 && old > 14) cards.push(h('div', { class: 'card warm row sb' }, h('div', { text: 'כדאי לשמור גיבוי של ההתקדמות לקובץ (פעם בשבועיים), למקרה שמחליפים מחשב או מנקים את הדפדפן.' }), h('button', { class: 'btn warm sm', text: 'שמור גיבוי', onclick: () => { exportData(); route(); } })));
  mount(...cards.map(c => h('div', { style: null }, c)));
  $$('#app > div').forEach(d => d.style.marginBottom = '14px');
}

function vLessons() {
  const nl = nextLesson();
  const sections = UNITS.map(u => {
    const ds = u.lessons.filter(l => lp(l.id).done).length;
    return h('div', { class: 'card stack' },
      h('div', { class: 'row sb' }, h('div', null, h('h3', { text: u.icon + ' ' + u.title }), h('div', { class: 'small muted' }, esSpan(u.es), ' · ', u.desc)), h('span', { class: 'tag ' + (ds === u.lessons.length ? 'good' : 'brand'), text: ds + '/' + u.lessons.length })),
      ...u.lessons.map(l => {
        const P = lp(l.id);
        return h('button', { class: 'node' + (P.done ? ' done' : '') + (nl && nl.id === l.id ? ' next' : ''), onclick: () => go('/lesson/' + l.id) },
          h('div', { class: 'num', text: P.done ? '✓' : l.n }),
          h('div', { class: 'grow' }, h('b', { text: l.title }), h('div', { class: 'small muted', text: P.steps > 0 ? 'באמצע: שלב ' + (P.steps + 1) : P.done ? 'הושלם · ציון ' + P.best + '%' + (P.known ? ' · כבר מכיר' : '') : l.items.length + ' ביטויים' })),
          nl && nl.id === l.id && h('span', { class: 'tag warm', text: 'הבא' }));
      }));
  });
  mount(topbar('השיעורים', () => go('/home')), h('div', { class: 'stack' }, ...sections));
}

function vLesson(id) {
  const L = LESSON[id]; if (!L) return go('/lessons');
  const P = lp(id), step = stepSize(), nSteps = Math.ceil(L.items.length / step);
  const idx = LESSONS.indexOf(L);
  mount(topbar('שיעור ' + L.n, () => go('/lessons')), h('div', { class: 'stack' },
    h('div', { class: 'card stack' }, h('h1', { text: L.title }), h('p', { text: L.intro }), h('div', { class: 'card tint small', text: '🎯 ' + L.goal }),
      h('div', { class: 'small muted', text: L.items.length + ' ביטויים · בערך ' + nSteps + ' שלבים קצרים · אפשר לעצור בכל רגע' + (P.best ? ' · הציון הטוב ביותר: ' + P.best + '%' : '') }),
      h('button', { class: 'btn big block', text: P.steps > 0 ? 'ממשיכים משלב ' + (P.steps + 1) : P.done ? 'חוזרים על השיעור' : 'מתחילים', onclick: () => startLesson(L) }),
      P.steps > 0 && h('button', { class: 'btn sec block', text: 'מתחילים מההתחלה', onclick: () => { P.steps = 0; save(); startLesson(L); } }),
      ['u4', 'u13'].includes(L.unit.id) && h('button', { class: 'btn sec block', text: '🔢 מחשבון ותרגול מספרים', onclick: () => go('/numbers') }),
      idx > 0 && !lp(LESSONS[idx - 1].id).done && !P.done && h('div', { class: 'small muted', text: 'אפשר להתחיל מכל שיעור. הסדר מומלץ אבל לא חובה.' })),
    h('div', { class: 'card' }, h('h3', { text: 'מה נלמד' }), h('div', { class: 'list' }, ...L.items.map(i => rowItem(ITEMS[i]))))));
}
function startLesson(L) {
  guarded(async () => {
    const r = await lessonFlow(L);
    if (r.passed) celebrate();
    const idx = LESSONS.indexOf(L), nxt = LESSONS[idx + 1];
    summaryScreen({
      title: r.passed ? (r.first ? 'כל הכבוד! השיעור הושלם 🎉' : 'שיעור הושלם') : 'עוד קצת תרגול',
      pct: r.pct,
      msg: r.passed ? (r.pct >= 85 ? 'ציון מצוין. אפשר להתקדם, והאפליקציה תחזור על המילים בהמשך כדי שישארו בזיכרון.' : 'עברת. מומלץ לעבור על החזרות בימים הקרובים, והן יסדרו את מה שעוד לא יושב.') : 'זה בסדר גמור, ככה לומדים. כדאי לחזור על השיעור בקצב רגוע, ואז ננסה שוב.',
      actions: [
        r.hwMade && { label: '📝 שיעורי הבית של השיעור', fn: () => go('/homework'), kind: 'warm' },
        r.passed && nxt && { label: 'לשיעור הבא: ' + nxt.title, fn: () => go('/lesson/' + nxt.id) },
        !r.passed && { label: 'חוזרים על השיעור', fn: () => startLesson(L) },
        { label: 'חזרה לרשימת השיעורים', kind: 'sec', fn: () => go('/lessons') }].filter(Boolean)
    });
  });
}

/* ----- practice hub ----- */
function vPractice() {
  const due = dueIds().length, learned = learnedIds().length;
  const asr = ASR.status;
  mount(topbar('תרגול', false), h('div', { class: 'stack' },
    h('div', { class: 'card stack' }, h('h3', { text: 'חזרה יומית' }),
      h('p', { text: due > 0 ? 'יש ' + due + ' ביטויים שהגיע הזמן לרענן. כל סבב מוגבל ל-12 ביטויים כדי שיהיה קל.' : 'אין כרגע חזרות. כשתלמד עוד, האפליקציה תזכיר לך בזמן הנכון.' }),
      h('button', { class: 'btn big block', disabled: due === 0, text: 'מתחילים חזרה', onclick: () => startReview() })),
    h('div', { class: 'card stack' }, h('h3', { text: 'תרגול חופשי' }), h('p', { text: 'סבב של 8 ביטויים שכבר פגשת, עם דגש על אלה שפחות יושבים.' }),
      h('button', { class: 'btn sec big block', disabled: learned < 4, text: learned < 4 ? 'קודם נלמד כמה ביטויים' : 'תרגול חופשי', onclick: () => startFree() })),
    h('div', { class: 'card stack' }, h('h3', { text: 'הגייה ודיבור' }), h('p', { text: 'אמור ביטויים בקול ובדוק אם נשמע נכון.' }),
      h('span', { class: 'tag ' + (asr === 'ready' ? 'good' : 'warm'), text: asr === 'ready' ? 'זיהוי דיבור מקומי פעיל' : asr === 'downloadable' ? 'זיהוי דיבור: אפשר להוריד חבילה מקומית' : 'זיהוי דיבור אוטומטי לא פעיל – הערכה עצמית' }),
      h('button', { class: 'btn sec big block', disabled: learned < 3, text: 'תרגול הגייה', onclick: () => startSpeakPractice() }),
      asr !== 'ready' && h('button', { class: 'btn ghost block', text: 'הגדרות זיהוי דיבור', onclick: () => go('/settings') })),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card stack' }, h('h3', { text: '🧩 משחק התאמה' }), h('p', { text: 'מתאימים ביטוי בספרדית לפירוש. מהיר וכיף.' }), h('button', { class: 'btn sec block', disabled: learned < 3, text: 'שחק', onclick: () => matchGame(learnedIds().sort((a, b) => S.srs[a].b - S.srs[b].b).slice(0, 15), 'משחק התאמה') })),
      h('div', { class: 'card stack' }, h('h3', { text: '💪 ביטויים קשים' }), h('p', { text: weakIds().length ? weakIds().length + ' ביטויים שטעית בהם. נחזק אותם.' : 'אין כרגע ביטויים קשים.' }), h('button', { class: 'btn sec block', disabled: !weakIds().length, text: 'חזק אותם', onclick: startWeak })),
      h('div', { class: 'card stack' }, h('h3', { text: '🔢 מספרים' }), h('p', { text: 'כל מספר עד 1000: שמע ובחר, שמע והקלד, ראה ואמור.' }), h('button', { class: 'btn sec block', text: 'לתרגול מספרים', onclick: () => go('/numbers') })),
      h('div', { class: 'card stack' }, h('h3', { text: '🎧 שיעור שמע' }), h('p', { text: 'שומעים, אומרים בקול וחוזרים, בלי להסתכל.' }), h('button', { class: 'btn sec block', text: 'לשיעור שמע', onclick: () => go('/audio') })),
      h('div', { class: 'card stack' }, h('h3', { text: '💬 שיחות' }), h('p', { text: 'תרגל שיחה עם אורחים: הם שואלים ואתה עונה.' }), h('button', { class: 'btn sec block', text: 'לשיחות', onclick: () => go('/dialogs') }))),
    h('button', { class: 'btn ghost block', text: '🔧 בדיקת קול ומיקרופון', onclick: () => go('/check') })));
}
function startReview() {
  const ids = dueIds().slice(0, 12); if (!ids.length) { toast('אין כרגע חזרות.'); return; }
  guarded(async () => {
    const r = await reviewFlow(ids, 'חזרה יומית');
    summaryScreen({ title: 'סיימת את הסבב', pct: Math.round(100 * r.ok / Math.max(1, r.n)), msg: dueIds().length > 0 ? 'נשארו עוד ' + dueIds().length + ' חזרות. אפשר להמשיך או לעצור כאן.' : 'כל החזרות הושלמו להיום. ✓', actions: [dueIds().length > 0 && { label: 'עוד סבב', fn: startReview }, { label: 'לבית', kind: 'sec', fn: () => go('/home') }].filter(Boolean) });
  });
}
function startFree() {
  const ids = learnedIds().sort((a, b) => S.srs[a].b - S.srs[b].b + (Math.random() - .5) * 2).slice(0, 8);
  guarded(async () => {
    const r = await reviewFlow(shuffle(ids), 'תרגול חופשי');
    summaryScreen({ title: 'כל הכבוד!', pct: Math.round(100 * r.ok / Math.max(1, r.n)), msg: 'עוד סבב תרגול הושלם.', actions: [{ label: 'עוד סבב', fn: startFree }, { label: 'לבית', kind: 'sec', fn: () => go('/home') }] });
  });
}
function startSpeakPractice(ids) {
  const pool = ids || learnedIds().sort((a, b) => S.srs[b].l - S.srs[a].l);
  const pickIds = (ids ? ids : pool.slice(0, 12)).slice(0, 5);
  if (pickIds.length < 1) { toast('קודם נלמד כמה ביטויים.'); return Promise.resolve(); }
  return guarded(async () => {
    const res = await runList(pickIds.map(id => ({ x: ITEMS[id], f: fr => exSpeak(ITEMS[id], fr, { allowSkip: true }) })), { title: 'תרגול הגייה' });
    const ok = res.filter(r => r.q === 2).length;
    summaryScreen({ title: 'תרגול הגייה הושלם', pct: Math.round(100 * ok / res.length), msg: 'ככל שמתרגלים בקול, זה נהיה טבעי יותר. ' + ok + ' מתוך ' + res.length + ' נשמעו כמו המודל.', actions: [{ label: 'עוד סבב', fn: () => startSpeakPractice() }, { label: 'לבית', kind: 'sec', fn: () => go('/home') }] });
  });
}

/* ----- topics ----- */
function recommendedTopics() {
  const ints = S.profile.interests;
  return TOPICS.map(t => ({ t, s: t.tags.filter(g => ints.includes(g)).length * 2 - (tp(t.id).core ? 1 : 0) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.t);
}
function topicDepth(t) { const P = tp(t.id); return Math.round(25 * ((P.core ? 1 : 0) + (P.extra ? 1 : 0) + Math.min(1, P.explain / Math.max(1, t.explain.length)) + Math.min(1, P.simplify / Math.max(1, t.simplify.length)))); }
let topicFilter = '';
function vTopics() {
  const rec = new Set(recommendedTopics().map(t => t.id));
  const list = TOPICS.filter(t => !topicFilter || t.tags.includes(topicFilter)).sort((a, b) => (rec.has(b.id) - rec.has(a.id)) || 0);
  mount(topbar('נושאים ואתרים', () => go('/home')), h('div', { class: 'stack' }, foundationHint(),
    h('p', { class: 'muted', text: 'בחר נושא ולמד אותו לעומק: אוצר מילים, משפטי הסבר, ותרגול של הסבר בעצמך.' }),
    h('div', { class: 'chips', style: null }, h('button', { class: 'chip', 'aria-pressed': String(!topicFilter), text: 'הכול', onclick: () => { topicFilter = ''; vTopics(); } }),
      ...INTERESTS.map(i => h('button', { class: 'chip', 'aria-pressed': String(topicFilter === i.id), text: i.icon + ' ' + i.label, onclick: () => { topicFilter = i.id; vTopics(); } }))),
    h('div', { class: 'grid g2' }, ...list.map(t => {
      const d = topicDepth(t);
      return h('button', { class: 'tile', onclick: () => go('/topic/' + t.id) },
        h('div', { class: 'row sb' }, h('div', { class: 'ic', text: t.icon }), t.id >= 't39' && !tp(t.id).core && h('span', { class: 'tag warm', text: 'חדש' })),
        h('b', { text: t.title }), h('div', { class: 'small muted' }, esSpan(t.es)), h('div', { class: 'sub', text: t.blurb }), bar(d, true));
    }))));
  const cs = $('.chips'); if (cs) cs.style.justifyContent = 'flex-start';
}
function vTopic(id) {
  const t = TOPIC[id]; if (!t) return go('/topics');
  const P = tp(id), d = topicDepth(t);
  const act = (ic, label, sub, ok, fn) => h('button', { class: 'node' + (ok ? ' done' : ''), onclick: fn }, h('div', { class: 'num', text: ok ? '✓' : ic }), h('div', { class: 'grow' }, h('b', { text: label }), h('div', { class: 'small muted', text: sub })));
  mount(topbar(t.title, () => go('/topics')), h('div', { class: 'stack' },
    h('div', { class: 'card stack' }, h('div', { class: 'row' }, ring(d, 'עומק'), h('div', { class: 'grow' }, h('h1', { text: t.icon + ' ' + t.title }), h('div', null, esSpan(t.es)))), h('p', { text: t.blurb }),
      h('button', { class: 'btn big block', text: d === 0 ? 'מסלול מעמיק: מתחילים' : d < 100 ? 'ממשיכים במסלול המעמיק' : 'עוברים שוב על הנושא', onclick: () => deepTopic(t) })),
    h('div', { class: 'card stack' }, h('h3', { text: 'מתרגלים לפי חלקים' }),
      act('1', 'אוצר מילים', t.core.length + ' ביטויים מרכזיים', P.core, () => topicVocab(t, 'core')),
      act('2', 'משפטים להסבר', t.extra.length + ' משפטים שאפשר לומר לאורחים', P.extra, () => topicVocab(t, 'extra')),
      act('3', 'הסבר במילים שלך', 'בנה ואמור משפט בעצמך', P.explain >= t.explain.length, () => topicExplain(t)),
      act('4', 'פשט את המידע', 'מה הרעיון המרכזי בקצרה?', P.simplify >= t.simplify.length, () => topicSimplify(t)),
      act('🧱', 'בונים משפטים', 'מילות היסוד + המילים של האתר: משפטים חדשים', false, () => startCombo([...t.core, ...t.extra], 'בונים משפטים: ' + t.title))),
    h('div', { class: 'card' }, h('h3', { text: 'מילים מרכזיות' }), h('div', { class: 'list' }, ...t.core.map(i => rowItem(ITEMS[i]))))));
}
async function topicVocabRun(t, key) {
  const ids = t[key], size = stepSize(), chunks = chunk(ids, size), once = new Set();
  for (let k = 0; k < chunks.length; k++) {
    const its = chunks[k].map(i => ITEMS[i]), title = t.title + ' · ' + (key === 'core' ? 'אוצר מילים' : 'משפטים') + ' ' + (k + 1) + '/' + chunks.length;
    await teachItems(its, { title });
    await runList(shuffle(its.flatMap(x => exercisesForItem(x, ids))), { title, once });
    if (k < chunks.length - 1) { const more = await interstitial('כל הכבוד!', 'נשארו עוד ' + (chunks.length - k - 1) + ' שלבים. להמשיך?', 'ממשיכים', 'עוצר כאן'); if (!more) throw new Exit(); }
  }
  const P = tp(t.id); P[key] = true; P.last = Date.now(); save();
}
function topicVocab(t, key) { guarded(async () => { await topicVocabRun(t, key); summaryScreen({ title: 'החלק הושלם 🎉', msg: 'מעולה. אפשר להמשיך לחלק הבא או לחזור לנושא.', actions: [{ label: 'חזרה לנושא', fn: () => go('/topic/' + t.id) }] }); }); }
async function topicExplainRun(t) {
  const scope = [...t.core, ...t.extra], P = tp(t.id); let n = 0;
  for (const q of t.explain) {
    const x = { es: q.es, he: q.he, w: q.w };
    await runList([{ x, f: fr => exBuild(x, scope, fr, q.q) }, { x, f: fr => exSpeak(x, fr, { allowSkip: true }) }], { title: t.title + ' · הסבר במילים שלך' });
    n++; P.explain = Math.max(P.explain, n); save();
  }
}
function topicExplain(t) { guarded(async () => { await topicExplainRun(t); summaryScreen({ title: 'כל הכבוד!', msg: 'הסברת ' + t.explain.length + ' דברים בספרדית. זה בדיוק מה שתעשה עם האורחים.', actions: [{ label: 'חזרה לנושא', fn: () => go('/topic/' + t.id) }] }); }); }
function exSimplify(s, allShort, fr) {
  const opts = shuffle([s.short.es, ...pick(allShort.filter(x => x !== s.short.es), 2)]);
  const head = h('div', { class: 'stack' }, esText(s.long, 'big-es'), trLine(s.long, true), h('div', { class: 'muted', text: s.long.he }), playBtns(s.long.es));
  head.querySelector('.big-es').style.fontSize = '1.25rem';
  return choiceEx(fr, { prompt: 'קרא והאזן. איזה משפט קצר מסכם את הרעיון?', head, opts: opts.map(esSpan), correct: opts.indexOf(s.short.es), detail: () => h('div', null, esSpan(s.short.es), h('div', { class: 'muted', text: s.short.he })), autoPlay: s.short.es });
}
async function topicSimplifyRun(t) {
  const allShort = TOPICS.flatMap(x => x.simplify.map(y => y.short.es)), P = tp(t.id); let n = 0;
  for (const s of t.simplify) {
    await runList([{ x: null, f: fr => exSimplify(s, allShort, fr) }, { x: null, f: fr => exSpeak(s.short, fr, { allowSkip: true }) }], { title: t.title + ' · פשט את המידע' });
    n++; P.simplify = Math.max(P.simplify, n); save();
  }
}
function topicSimplify(t) { guarded(async () => { await topicSimplifyRun(t); summaryScreen({ title: 'כל הכבוד!', msg: 'פישטת מידע מורכב לרעיון אחד. כך מסבירים טוב לאורחים.', actions: [{ label: 'חזרה לנושא', fn: () => go('/topic/' + t.id) }] }); }); }
function deepTopic(t) {
  guarded(async () => {
    const P = tp(t.id);
    if (!P.core) await topicVocabRun(t, 'core');
    if (!P.extra) { if (!await interstitial('סיימת את אוצר המילים', 'עכשיו משפטים שאפשר לומר לאורחים. להמשיך?', 'ממשיכים', 'עוצר כאן')) throw new Exit(); await topicVocabRun(t, 'extra'); }
    if (P.explain < t.explain.length) { if (!await interstitial('עכשיו מסבירים בעצמך', 'נבנה ונגיד משפטים שמסבירים את הנושא.', 'ממשיכים', 'עוצר כאן')) throw new Exit(); await topicExplainRun(t); }
    if (P.simplify < t.simplify.length) { if (!await interstitial('השלב האחרון: לפשט', 'נקרא משפטים ארוכים ונמצא את הרעיון המרכזי.', 'ממשיכים', 'עוצר כאן')) throw new Exit(); await topicSimplifyRun(t); }
    summaryScreen({ title: 'הנושא נלמד לעומק 🎉', pct: 100, msg: 'עברת על אוצר מילים, משפטי הסבר, הסבר עצמאי ופישוט. החזרות ימשיכו לרענן את זה בזמן הנכון.', actions: [{ label: 'לנושאים נוספים', fn: () => go('/topics') }, { label: 'חזרה לנושא', kind: 'sec', fn: () => go('/topic/' + t.id) }] });
  });
}

/* ----- driver mode ----- */
let driverTag = 'greet', driverQ = '';
function vDriver() {
  const all = Object.values(ITEMS);
  const q = flatEs(driverQ);
  const list = (q ? all.filter(x => flatEs(x.es).includes(q) || x.he.includes(driverQ)) : all.filter(x => x.tags && x.tags.includes(driverTag))).sort((a, b) => (S.srs[b.id] ? 1 : 0) - (S.srs[a.id] ? 1 : 0)).slice(0, 80);
  const input = h('input', { class: 'field', type: 'search', placeholder: 'חפש ביטוי (בעברית או בספרדית)', value: driverQ, 'aria-label': 'חיפוש' });
  input.addEventListener('input', () => { driverQ = input.value; drawList(); });
  const listEl = h('div', { class: 'stack' });
  const drawList = () => {
    const qq = flatEs(driverQ);
    const l = (qq ? all.filter(x => flatEs(x.es).includes(qq) || x.he.includes(driverQ)) : all.filter(x => x.tags && x.tags.includes(driverTag))).sort((a, b) => (S.srs[b.id] ? 1 : 0) - (S.srs[a.id] ? 1 : 0)).slice(0, 80);
    listEl.replaceChildren(...(l.length ? l.map(x => h('div', { class: 'card flat row sb drv' },
      h('button', { class: 'drv-main grow', onclick: () => TTS.speak(x.es), 'aria-label': 'השמע: ' + x.es }, h('div', { class: 'big-es', style: null }, esSpan(x.es)), trLine(x, true), h('div', { class: 'muted', text: x.he })),
      h('div', { class: 'pbtns col' }, h('button', { class: 'iconbtn btn', 'aria-label': 'שמע', text: '🔊', onclick: () => TTS.speak(x.es) }), slowBtn(x.es, 'iconbtn btn sec')))) : [h('p', { class: 'muted center', text: 'לא נמצאו ביטויים.' })]));
    $$('.big-es', listEl).forEach(e => e.style.fontSize = '1.5rem');
  };
  mount(topbar('מצב נהג', () => go('/home')), h('div', { class: 'stack' }, h('p', { class: 'muted', text: 'לחץ על ביטוי כדי לשמוע אותו מיד. מתאים לשימוש לפני שאתה אומר משהו ללקוח.' }), h('button', { class: 'btn sec block', text: '🗣️ לא מצאת? כתוב או אמור בעברית ושמע בספרדית', onclick: () => go('/translate') }), input,
    h('div', { class: 'chips', id: 'tagchips' }, ...Object.entries(TAGS).map(([k, [ic, lb]]) => h('button', { class: 'chip', 'aria-pressed': String(!driverQ && driverTag === k), text: ic + ' ' + lb, onclick: () => { driverTag = k; driverQ = ''; vDriver(); } }))), listEl));
  $('#tagchips').style.justifyContent = 'flex-start';
  drawList();
}

/* ----- dialogs ----- */
function vDialogs() {
  mount(topbar('שיחות עם אורחים', () => go('/practice')), h('div', { class: 'stack' }, h('p', { class: 'muted', text: 'האורח אומר משהו, ואתה עונה. אפשר לבחור את התשובה או לומר אותה בקול.' }),
    ...UNITS.filter(u => u.dialogs.length).map(u => h('div', { class: 'card stack' }, h('h3', { text: u.icon + ' ' + u.title }),
      ...u.dialogs.map(d => { const P = S.progress.dialogs[d.id]; return h('button', { class: 'node' + (P && P.done ? ' done' : ''), onclick: () => vDialogStart(d) }, h('div', { class: 'num', text: P && P.done ? '✓' : '💬' }), h('div', { class: 'grow' }, h('b', { text: d.title }), h('div', { class: 'small muted', text: d.situation }))); })))));
}
function vDialogStart(d) {
  mount(topbar(d.title, () => go('/dialogs')), h('div', { class: 'card stack' }, h('h2', { text: d.title }), h('p', { text: d.situation }),
    h('button', { class: 'btn big block', text: 'בוחר את התשובות', onclick: () => dialogFlow(d, 'pick') }),
    h('button', { class: 'btn sec big block', text: 'אומר בקול את התשובות', onclick: () => dialogFlow(d, 'speak') })));
}
function dialogFlow(d, mode) {
  guarded(async () => {
    const turns = d.turns, pool = DIALOGS.flatMap(x => x.turns.filter(t => t.r === 'D').map(t => t.es)); let ok = 0, n = 0;
    for (let i = 0; i < turns.length; i++) {
      const t = turns[i], fr = { title: d.title, frac: i / turns.length };
      if (t.r === 'T') {
        await new Promise((res, rej) => {
          RUN.reject = rej; const body = runFrame(fr); let shown = false;
          const he = h('div', { class: 'muted', text: t.he, hidden: true });
          body.append(h('div', { class: 'card stage stack' }, h('div', { class: 'muted', text: 'האורח אומר:' }), esText(t), trLine(t), he, playBtns(t.es),
            h('button', { class: 'btn ghost sm', text: 'הצג תרגום', onclick: () => { shown = !shown; he.hidden = !shown; } }),
            h('button', { class: 'btn block big', text: 'הבנתי, עכשיו התשובה שלי ←', onclick: () => { RUN.reject = null; res(); } })));
          setTimeout(() => TTS.speak(t.es), 300);
        });
      } else {
        n++;
        if (mode === 'speak') { const r = await exSpeak(t, fr, { allowSkip: true }); if (r.q > 0) ok++; }
        else {
          const prev = turns[i - 1], opts = shuffle([t.es, ...pick(pool.filter(x => x !== t.es), 2)]);
          const head = h('div', { class: 'stack' }, h('div', { class: 'muted', text: 'האורח שאל:' }), esText(prev, 'big-es'), h('div', { class: 'muted', text: prev.he }), playBtns(prev.es));
          head.querySelector('.big-es').style.fontSize = '1.3rem';
          const r = await choiceEx(fr, { prompt: 'מה תענה?', head, opts: opts.map(esSpan), correct: opts.indexOf(t.es), detail: () => h('div', null, esSpan(t.es), trLine(t, true), h('div', { class: 'muted', text: t.he })), autoPlay: t.es });
          if (r.q > 0) ok++;
        }
      }
    }
    const P = S.progress.dialogs[d.id] || (S.progress.dialogs[d.id] = { done: false, best: 0, tries: 0, last: 0 });
    P.done = true; P.tries++; P.best = Math.max(P.best, Math.round(100 * ok / Math.max(1, n))); P.last = Date.now(); save(true);
    summaryScreen({ title: 'סיימת את השיחה 🎉', pct: Math.round(100 * ok / Math.max(1, n)), msg: 'בדיוק ככה תדבר עם האורחים. אפשר לחזור ולנסות בצורה אחרת.', actions: [{ label: 'שיחה נוספת', fn: () => go('/dialogs') }, { label: 'לבית', kind: 'sec', fn: () => go('/home') }] });
  });
}

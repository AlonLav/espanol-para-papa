/* ===== views B: guide, ask, homework, progress, settings, onboarding, data ===== */
async function playSeq(arr, slow) { for (const t of arr) { await TTS.speak(t, { slow }); await sleep(350); } }
function vMore() {
  const hwOpen = S.hw.filter(w => !w.done).length;
  mount(topbar('עוד', false), h('div', { class: 'grid g2' },
    tile('🚕', 'מצב נהג', 'ביטויים מהירים', () => go('/driver')), tile('💬', 'שיחות', 'תרגול עם אורחים', () => go('/dialogs')),
    tile('🧭', 'מדריך קשיים וניבים', 'מה קשה ואיך מתגברים', () => go('/guide')), tile('🔎', 'שאל או חפש', 'מילים, ביטויים, שאלות', () => go('/ask')),
    tile('📝', 'שיעורי בית', hwOpen ? hwOpen + ' פתוחים' : 'הכול מסודר', () => go('/homework'), false, dueBadge(hwOpen)),
    tile('📚', 'ספריית מילים', BANKS.length + ' נושאים', () => go('/words')), tile('⭐', 'הנושאים שלי', 'בנה נושא, ייבוא חבילה', () => go('/mine')),
    tile('🎧', 'שיעור שמע', 'לומדים באוזניים', () => go('/audio')), tile('🧰', 'הכנה ראשונה', 'קול, מיקרופון וזיהוי דיבור', () => go('/setup')), tile('🔧', 'בדיקת קול ומיקרופון', 'שיהיה ברור לשמוע ולדבר', () => go('/check')),
    tile('🔄', 'סנכרון מחשב וטלפון', S.lastSync ? 'אחרון: ' + new Date(S.lastSync).toLocaleDateString('he-IL') : 'שתי הגרסאות מעודכנות', () => go('/sync')),
    tile('📊', 'ההתקדמות שלי', 'קצב ונתונים', () => go('/progress')), tile('⚙️', 'הגדרות', 'פרופיל, קול, גיבוי', () => go('/settings'))));
}

/* ----- guide ----- */
let guideTab = 'd';
function vGuide() {
  const tabs = [['d', 'קשיים בספרדית'], ['x', 'ניבים'], ['f', 'חברים מזויפים'], ['c', 'מילים שאתה כבר מכיר']];
  let content;
  if (guideTab === 'd') content = GUIDE.difficulties.map(c => h('div', { class: 'card stack' }, h('h3', { text: c.icon + ' ' + c.title }), h('p', { text: c.body }), h('div', { class: 'card tint small', text: '💡 ' + c.fix }),
    h('div', { class: 'list' }, ...c.examples.map(e => rowItem(e))), h('div', { class: 'row' }, h('button', { class: 'btn sec sm', text: '🔊 שמע את כולם ברצף', onclick: () => playSeq(c.examples.map(e => e.es)) }), h('button', { class: 'btn sec sm', text: '🐢 ברצף ולאט', onclick: () => playSeq(c.examples.map(e => e.es), true) }))));
  else if (guideTab === 'x') content = [h('p', { class: 'muted', text: 'אותה שפה, שמות שונים לאותו דבר. כולם יבינו אותך, וכשתזהה את הווריאציה של האורח תוכל לדבר בשפה שלו.' }),
    ...GUIDE.dialects.map(r => h('div', { class: 'card stack' }, h('h3', { text: r.concept }), h('div', { class: 'list' }, ...r.variants.map(v => rowItem({ es: v.es, he: v.where, w: v.w })))))];
  else if (guideTab === 'f') content = [h('p', { class: 'muted', text: 'מילים שנראות כמו באנגלית אבל משמעותן אחרת. כדאי להכיר לפני שמתביישים.' }),
    ...GUIDE.falsefriends.map(f => h('div', { class: 'card' }, rowItem({ es: f.es, he: f.he, w: f.w }, f.note && h('div', { class: 'small muted', text: f.note }))))];
  else content = [h('p', { class: 'muted', text: 'אתה מכיר אנגלית, וזה נותן יתרון עצום. הרבה מילים דומות מאוד.' }), h('div', { class: 'card' }, h('div', { class: 'list' }, ...GUIDE.cognates.map(c => rowItem(c))))];
  mount(topbar('מדריך קשיים וניבים', () => go('/home')), h('div', { class: 'stack' },
    h('div', { class: 'chips', id: 'gt' }, ...tabs.map(([k, l]) => h('button', { class: 'chip', 'aria-pressed': String(guideTab === k), text: l, onclick: () => { guideTab = k; vGuide(); } }))), ...content));
  $('#gt').style.justifyContent = 'flex-start';
}

/* ----- ask / search ----- */
let askQ = '';
function searchAll(q) {
  const t = q.trim(), f = flatEs(t); if (!t) return { items: [], guide: [], topics: [], banks: [] };
  const items = Object.values(ITEMS).filter(x => flatEs(x.es).includes(f) || x.he.includes(t) || (x.tip && x.tip.includes(t))).slice(0, 20);
  const guide = GUIDE.difficulties.filter(c => c.title.includes(t) || c.body.includes(t));
  const topics = TOPICS.filter(x => x.title.includes(t) || flatEs(x.es).includes(f) || x.blurb.includes(t));
  const banks = BANKS.filter(b => b.title.includes(t) || flatEs(b.es).includes(f) || b.kw.some(k => k.includes(t)));
  return { items, guide, topics, banks };
}
function vAsk() {
  const input = h('input', { class: 'field', type: 'search', placeholder: 'מה מעניין אותך? מילה, ביטוי או שאלה', value: askQ, 'aria-label': 'חיפוש' });
  const out = h('div', { class: 'stack' }), saved = h('div');
  const drawSaved = () => saved.replaceChildren(S.questions.length ? h('div', { class: 'card stack' }, h('h3', { text: 'השאלות ששמרתי' }), h('p', { class: 'small muted', text: 'שאלות שלא קיבלו תשובה כאן. אפשר להראות אותן למי שעוזר לך ללמוד.' }),
    h('div', { class: 'list' }, ...S.questions.map((q, i) => h('div', { class: 'li' }, h('div', { class: 'grow', text: q.q }), h('button', { class: 'btn ghost sm', text: 'מחק', onclick: () => { S.questions.splice(i, 1); save(); drawSaved(); } }))))) : h('div'));
  const draw = () => {
    askQ = input.value; const r = searchAll(askQ);
    if (!askQ.trim()) { out.replaceChildren(h('p', { class: 'muted', text: 'אפשר לחפש בעברית ("איך אומרים תודה"), או בספרדית ("gracias"). מחפש בכל השיעורים, הנושאים והמדריך.' })); return; }
    const total = r.items.length + r.guide.length + r.topics.length + r.banks.length;
    const parts = [];
    if (r.items.length) parts.push(h('div', { class: 'card' }, h('h3', { text: 'ביטויים' }), h('div', { class: 'list' }, ...r.items.map(x => rowItem(x)))));
    r.guide.forEach(c => parts.push(h('button', { class: 'node', onclick: () => { guideTab = 'd'; go('/guide'); } }, h('div', { class: 'num', text: c.icon }), h('div', { class: 'grow' }, h('b', { text: c.title }), h('div', { class: 'small muted', text: 'במדריך הקשיים' })))));
    r.banks.forEach(x => parts.push(h('button', { class: 'node', onclick: () => go('/bank/' + x.id) }, h('div', { class: 'num', text: x.icon }), h('div', { class: 'grow' }, h('b', { text: x.title }), h('div', { class: 'small muted', text: 'בספריית המילים' })))));
    r.topics.forEach(x => parts.push(h('button', { class: 'node', onclick: () => go('/topic/' + x.id) }, h('div', { class: 'num', text: x.icon }), h('div', { class: 'grow' }, h('b', { text: x.title }), h('div', { class: 'small muted', text: 'נושא' })))));
    if (!total) parts.push(h('div', { class: 'card stack' }, h('p', { text: 'לא מצאתי תשובה לזה בחומר שבאפליקציה. אפשר לשמור את השאלה ולהביא אותה לשיחה הבאה עם מי שעוזר לך.' }), h('button', { class: 'btn', text: 'שמור את השאלה', onclick: () => { S.questions.push({ q: askQ.trim().slice(0, 200), ts: Date.now() }); save(); toast('השאלה נשמרה'); drawSaved(); } })));
    out.replaceChildren(...parts);
  };
  input.addEventListener('input', draw);
  mount(topbar('שאל או חפש', () => go('/home')), h('div', { class: 'stack' }, input, out, saved)); draw(); drawSaved();
}

/* ----- homework ----- */
function hwDone(w) { w.done = w.tasks.every(t => t.done); save(); }
function runHwTask(w, t) {
  guarded(async () => {
    if (t.k === 'speak') { const res = await runList(t.items.map(id => ({ x: ITEMS[id], f: fr => exSpeak(ITEMS[id], fr, { allowSkip: true }) })), { title: 'שיעורי בית: הגייה' }); }
    else if (t.k === 'quiz') { await reviewFlow(t.items, 'שיעורי בית: חידון'); }
    t.done = true; hwDone(w);
    summaryScreen({ title: 'משימה הושלמה ✓', msg: 'כל הכבוד על ההתמדה.', actions: [{ label: 'חזרה לשיעורי הבית', fn: () => go('/homework') }] });
  });
}
function vHomework() {
  const open = S.hw.filter(w => !w.done).reverse(), done = S.hw.filter(w => w.done).reverse().slice(0, 5);
  const card = w => {
    return h('div', { class: 'card stack' }, h('div', { class: 'row sb' }, h('h3', { text: 'שיעורי בית: ' + srcTitle(w.lesson) }), h('span', { class: 'tag ' + (w.done ? 'good' : 'warm'), text: w.tasks.filter(t => t.done).length + '/' + w.tasks.length })),
      ...w.tasks.map(t => h('div', { class: 'li' },
        t.k === 'mission' ? h('button', { class: 'check' + (t.done ? ' on' : ''), 'aria-label': 'סמן כבוצע', 'aria-pressed': String(t.done), text: t.done ? '✓' : '', onclick: () => { t.done = !t.done; hwDone(w); vHomework(); } }) : h('div', { class: 'check' + (t.done ? ' on' : ''), text: t.done ? '✓' : '' }),
        h('div', { class: 'grow' }, h('div', { text: t.t }), t.items.length && t.k === 'speak' && h('div', { class: 'small muted' }, ...t.items.map(i => esSpan(ITEMS[i].es + '  ')))),
        t.k !== 'mission' && !t.done && h('button', { class: 'btn sm', text: t.k === 'speak' ? 'תרגל' : 'התחל', onclick: () => runHwTask(w, t) }))));
  };
  mount(topbar('שיעורי בית', () => go('/home')), h('div', { class: 'stack' },
    open.length ? open.map(card) : h('div', { class: 'card center stack' }, h('div', { class: 'big-es', text: '🎉' }), h('p', { text: 'אין שיעורי בית פתוחים. אחרי השלמת שיעור יופיעו כאן משימות קצרות.' })),
    done.length > 0 && h('h3', { text: 'הושלמו לאחרונה' }), ...done.map(card)));
}

/* ----- progress ----- */
function vProgress() {
  const nl = LESSONS.filter(l => lp(l.id).done).length, ids = learnedIds(), mastered = ids.filter(i => S.srs[i].b >= 4).length;
  const days = [...Array(7)].map((_, k) => { const d = new Date(Date.now() - (6 - k) * DAY); return { k: dayKey(d.getTime()), lbl: ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'][d.getDay()] }; });
  const maxN = Math.max(1, ...days.map(d => (S.stats.days[d.k] || { n: 0 }).n));
  const practiced = days.filter(d => (S.stats.days[d.k] || { n: 0 }).n > 0).length;
  const hard = ids.filter(i => S.srs[i].l > 0).sort((a, b) => S.srs[b].l - S.srs[a].l).slice(0, 5);
  const acc = S.stats.recent.length ? Math.round(100 * avg(S.stats.recent)) : null, pc = pace();
  const stat = (n, l) => h('div', { class: 'card flat center' }, h('div', { class: 'big-es', style: null, text: String(n) }), h('div', { class: 'small muted', text: l }));
  mount(topbar('ההתקדמות שלי', () => go('/home')), h('div', { class: 'stack' },
    h('div', { class: 'card row' }, ring(100 * nl / LESSONS.length, 'שיעורים'), h('div', { class: 'grow' }, h('h3', { text: nl + ' מתוך ' + LESSONS.length + ' שיעורים' }), h('div', { class: 'muted small', text: 'התקדמות בקצב שלך. אין מירוץ.' }))),
    h('div', { class: 'grid g3' }, stat(ids.length, 'ביטויים שפגשתי'), stat(mastered, 'ביטויים שיושבים טוב'), stat(dueIds().length, 'ממתינים לחזרה'), stat(acc == null ? '–' : acc + '%', 'דיוק אחרון'), stat(practiced + '/7', 'ימי תרגול השבוע'), stat(TOPICS.filter(t => topicDepth(t) >= 50).length, 'נושאים שהעמקתי בהם')),
    h('div', { class: 'card stack' }, h('h3', { text: 'תשובות בשבוע האחרון' }), (() => { const b = h('div', { class: 'bars' }); days.forEach(d => { const n = (S.stats.days[d.k] || { n: 0 }).n, i = h('i'); i.style.height = Math.max(3, 100 * n / maxN * 0.7) + '%'; b.append(h('div', null, h('span', { class: 'tiny small muted', text: n || '' }), i, h('span', { class: 'small muted', text: d.lbl }))); }); return b; })()),
    h('div', { class: 'card stack' }, h('h3', { text: '🎯 קצב הלמידה' }), h('p', { text: 'הקצב הנוכחי: ' + PACE_LABEL[pc] + '. האפליקציה מתאימה את גודל הצעדים ואת מספר החזרות לפי הדיוק שלך. כך אין מאמץ מיותר ואין הצפה.' }),
      h('div', { class: 'chips', id: 'pc' }, ...[['auto', 'אוטומטי'], ['slow', 'איטי'], ['normal', 'רגיל'], ['fast', 'מהיר']].map(([k, l]) => h('button', { class: 'chip', 'aria-pressed': String(S.settings.pace === k), text: l, onclick: () => { S.settings.pace = k; save(); vProgress(); } })))),
    hard.length > 0 && h('div', { class: 'card' }, h('h3', { text: 'ביטויים שכדאי לחזק' }), h('div', { class: 'list' }, ...hard.map(i => rowItem(ITEMS[i])))),
    h('div', { class: 'card stack' }, h('h3', { text: 'גיבוי' }), h('p', { class: 'muted small', text: S.lastBackup ? 'גיבוי אחרון: ' + new Date(S.lastBackup).toLocaleDateString('he-IL') : 'עוד לא נשמר גיבוי.' }), h('button', { class: 'btn sec', text: '💾 שמור גיבוי לקובץ', onclick: () => { exportData(); vProgress(); } }))));
  $('#pc').style.justifyContent = 'flex-start';
}

/* ----- data: export / import / merge ----- */
function exportData() {
  S.lastBackup = Date.now(); save(true);
  const o = Object.assign({}, S, { exportedAt: Date.now(), contentVersion: CONTENT_VERSION, appVersion: APP_VERSION, platform: PLATFORM.android ? 'android' : 'windows-web' });
  saveOrShare('espanol-para-papa-' + dayKey() + '.json', JSON.stringify(o, null, 1));
  toast(PLATFORM.android ? 'בחר איפה לשמור או למי לשלוח את הגיבוי' : 'הגיבוי נשמר בתיקיית ההורדות');
}
function mergeInto(local, inc) {
  const m = sanitize(JSON.parse(JSON.stringify(local)));
  /* profile and learning settings follow whichever device was used last; display/voice settings stay per device */
  if (!local.profile.onboarded || (inc.profile.onboarded && inc.updated > local.updated)) {
    m.profile = Object.assign({}, inc.profile);
    for (const k of ['pace', 'showTr']) m.settings[k] = inc.settings[k];
  }
  if (inc.updated > local.updated) m.stats.recent = inc.stats.recent.slice();
  for (const id in inc.mine) if (!m.mine[id]) { m.mine[id] = inc.mine[id]; registerMine(id, inc.mine[id]); }
  /* same topic id, or the same title made separately on each device (e.g. 'התרגומים שלי'): join them */
  for (const c of inc.custom) { const a = m.custom.find(x => x.id === c.id) || m.custom.find(x => x.title === c.title); if (a) a.items = [...new Set([...a.items, ...c.items])].slice(0, 120); else if (m.custom.length < 60) m.custom.push(c); }
  for (const g of ['lessons', 'topics', 'dialogs', 'banks']) for (const id in inc.progress[g]) {
    const a = m.progress[g][id], b = inc.progress[g][id];
    m.progress[g][id] = a ? Object.assign({}, a, { done: a.done || b.done, best: Math.max(a.best, b.best), tries: Math.max(a.tries, b.tries), last: Math.max(a.last, b.last), core: a.core || b.core, extra: a.extra || b.extra, explain: Math.max(a.explain, b.explain), simplify: Math.max(a.simplify, b.simplify), known: a.known || b.known }) : b;
  }
  for (const id in inc.srs) { const a = m.srs[id], b = inc.srs[id]; if (!a || b.t > a.t) m.srs[id] = b; }
  for (const k in inc.stats.days) { const a = m.stats.days[k], b = inc.stats.days[k]; m.stats.days[k] = a ? { n: Math.max(a.n, b.n), ok: Math.max(a.ok, b.ok) } : b; }
  m.stats.total = { n: Math.max(m.stats.total.n, inc.stats.total.n), ok: Math.max(m.stats.total.ok, inc.stats.total.ok) };
  /* homework: one card per lesson; keep the version with more tasks done */
  const hid = new Set(m.hw.map(w => w.id));
  inc.hw.forEach(w => {
    if (hid.has(w.id)) { const a = m.hw.find(x => x.id === w.id); w.tasks.forEach((t, i) => { if (t.done && a.tasks[i]) a.tasks[i].done = true; }); a.done = a.tasks.every(t => t.done); return; }
    const twin = m.hw.find(x => x.lesson === w.lesson && !x.done);
    const doneN = x => x.tasks.filter(t => t.done).length;
    if (twin && !w.done) { if (doneN(w) > doneN(twin)) m.hw[m.hw.indexOf(twin)] = w; return; }
    m.hw.push(w);
  });
  const qs = new Set(m.questions.map(q => q.q)); inc.questions.forEach(q => { if (!qs.has(q.q)) m.questions.push(q); });
  m.lastBackup = Math.max(local.lastBackup, inc.lastBackup);
  return m;
}
function importFile(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { toast('הקובץ גדול מדי.'); return; }
  const fr = new FileReader();
  fr.onerror = () => toast('לא הצלחתי לקרוא את הקובץ.');
  fr.onload = () => {
    let raw; try { raw = JSON.parse(String(fr.result)); } catch (e) { toast('הקובץ אינו קובץ תקין של האפליקציה.', 4500); return; }
    if (raw && raw.app === APP_ID && raw.kind === 'pack') { importPack(raw); return; }
    if (raw && raw.app === APP_ID && raw.kind === 'sync') { let inc2; try { inc2 = sanitize(raw); } catch (e) { toast('קובץ הסנכרון אינו תקין.', 4500); return; } syncMerge(inc2, raw.syncFrom); return; }
    let inc; try { inc = sanitize(raw); } catch (e) { toast('הקובץ אינו גיבוי תקין של האפליקציה.', 4500); return; }
    const n = Object.keys(inc.srs).length;
    modal({ title: 'שחזור מגיבוי', body: h('div', { class: 'stack' }, h('p', { text: 'נמצא גיבוי עם ' + n + ' ביטויים ו-' + Object.values(inc.progress.lessons).filter(x => x.done).length + ' שיעורים שהושלמו.' }), h('p', { class: 'small muted', text: 'מיזוג: משלב את הגיבוי עם מה שיש כאן (מומלץ). החלפה: מוחק את מה שיש כאן ומשחזר את הגיבוי.' })),
      actions: [{ label: 'ביטול' }, { label: 'מיזוג', kind: '', fn: () => { S = mergeInto(S, inc); save(true); applyTheme(); toast('הנתונים מוזגו'); route(); } }, { label: 'החלפה', kind: 'warm', fn: () => { S = inc; save(true); applyTheme(); toast('הגיבוי שוחזר'); go('/home'); } }] });
  };
  fr.readAsText(file);
}

/* ----- settings ----- */
function vSettings() {
  const P = S.profile, T = S.settings;
  const name = h('input', { class: 'field', value: P.name, maxlength: '30', 'aria-label': 'שם', placeholder: 'שם פרטי או כינוי (לא חובה)' });
  name.addEventListener('change', () => { const v = name.value.trim(); if (looksPersonal(v) || /\d/.test(v)) { toast('בלי מספרים או פרטים אישיים, רק שם או כינוי.'); name.value = P.name; return; } P.name = v.replace(/[<>&"]/g, ''); save(); toast('נשמר'); });
  const age = h('input', { class: 'field', type: 'number', min: '5', max: '110', value: P.age == null ? '' : P.age, 'aria-label': 'גיל', placeholder: 'גיל (לא חובה)' });
  age.addEventListener('change', () => { const v = parseInt(age.value, 10); P.age = Number.isFinite(v) && v >= 5 && v <= 110 ? v : null; if (P.age == null) age.value = ''; save(); toast('נשמר'); });
  const voices = TTS.voices.filter(v => T.online || v.localService);
  const vsel = h('select', { class: 'field', 'aria-label': 'קול' }, h('option', { value: '', text: 'בחירה אוטומטית' }), ...voices.map(v => h('option', { value: v.voiceURI, text: v.name + ' (' + v.lang + (v.localService ? ', מקומי' : ', אונליין') + ')' })));
  vsel.value = T.voiceURI; vsel.addEventListener('change', () => { T.voiceURI = vsel.value; save(); });
  const rate = h('input', { type: 'range', min: '0.5', max: '1.1', step: '0.05', value: String(T.rate), 'aria-label': 'מהירות הקראה', class: 'field' });
  rate.addEventListener('change', () => { T.rate = parseFloat(rate.value); save(); });
  const font = h('input', { type: 'range', min: '0.9', max: '1.5', step: '0.05', value: String(T.font), 'aria-label': 'גודל כתב', class: 'field' });
  font.addEventListener('input', () => { T.font = parseFloat(font.value); applyTheme(); }); font.addEventListener('change', save);
  const theme = h('select', { class: 'field', 'aria-label': 'ערכת צבעים' }, ...[['auto', 'לפי המערכת'], ['light', 'בהיר'], ['dark', 'כהה']].map(([v, l]) => h('option', { value: v, text: l })));
  theme.value = T.theme; theme.addEventListener('change', () => { T.theme = theme.value; save(); applyTheme(); });
  const fileIn = h('input', { type: 'file', accept: '.json,application/json', hidden: true }); fileIn.addEventListener('change', () => { importFile(fileIn.files[0]); fileIn.value = ''; });
  const asrTxt = { ready: 'פעיל: הדיבור שלך מזוהה במחשב בלבד.', downloadable: 'זמין להורדה: חבילת זיהוי דיבור מקומית (הורדה חד-פעמית, בלי שליחת הקלטות).', unsupported: 'לא נתמך בכרום הזה (נדרש כרום עדכני). אפשר להקליט ולהשוות בעצמך.', unavailable: 'השפה הספרדית לא זמינה כרגע לזיהוי מקומי.', unknown: 'בודק…' };
  const asrStat = h('div', { class: 'small', text: asrTxt[ASR.status] || asrTxt.unknown });
  const asrBtns = h('div', { class: 'row' }, h('button', { class: 'btn sec sm', text: 'בדוק שוב', onclick: async () => { asrStat.textContent = 'בודק…'; await ASR.check(); vSettings(); } }),
    ASR.status === 'downloadable' && h('button', { class: 'btn sm', text: 'הורד חבילה מקומית', onclick: async () => { asrStat.textContent = 'מוריד…'; const ok = await ASR.install(); toast(ok ? 'החבילה הותקנה' : 'ההורדה לא הצליחה'); vSettings(); } }));
  const nLocal = TTS.voices.filter(v => v.localService).length;
  mount(topbar('הגדרות', () => go('/home')), h('div', { class: 'stack' },
    h('div', { class: 'card' }, h('h3', { text: 'פרופיל' }), h('p', { class: 'small muted', text: 'הכול נשמר רק במחשב הזה. אין צורך בפרטים אישיים, ולא נבקש כאלה.' }), h('label', { class: 'lbl', text: 'שם' }), name, h('label', { class: 'lbl', text: 'גיל' }), age,
      h('label', { class: 'lbl', text: 'תחומי עניין (מתאימים את הנושאים שמומלצים)' }),
      h('div', { class: 'chips', id: 'ints' }, ...INTERESTS.map(i => h('button', { class: 'chip', 'aria-pressed': String(P.interests.includes(i.id)), text: i.icon + ' ' + i.label, onclick: e => { const on = !P.interests.includes(i.id); P.interests = on ? [...P.interests, i.id] : P.interests.filter(x => x !== i.id); e.currentTarget.setAttribute('aria-pressed', String(on)); save(); } }))),
      h('label', { class: 'lbl', text: 'זמן לימוד יומי מועדף' }), h('div', { class: 'chips', id: 'mins' }, ...[5, 10, 15, 20, 30].map(m => h('button', { class: 'chip', 'aria-pressed': String(P.dailyMin === m), text: m + ' דקות', onclick: () => { P.dailyMin = m; save(); vSettings(); } })))),
    h('div', { class: 'card' }, h('h3', { text: 'תצוגה' }), h('label', { class: 'lbl', text: 'ערכת צבעים' }), theme, h('label', { class: 'lbl', text: 'גודל כתב' }), font,
      toggleRow('להציג תעתיק בעברית', T.showTr, v => { T.showTr = v; save(); }, 'האותיות העבריות עם ההטעמה המודגשת. אפשר להסתיר כשמרגישים בטוחים.')),
    h('div', { class: 'card stack' }, h('h3', { text: 'קול והקראה' }), h('div', { class: 'small', text: nLocal ? 'נמצאו ' + nLocal + ' קולות ספרדיים מקומיים.' : 'לא נמצא קול ספרדי מקומי.' }),
      !nLocal && h('div', { class: 'tip', text: 'התקנת קול ספרדי ב-Windows: הגדרות > זמן ושפה > דיבור > הוסף קולות > ספרדית (מקסיקו או ספרד). אחר כך סגור ופתח את כרום.' }),
      AUDIO.ok && toggleRow('קול טבעי מוקלט (ספרד)', T.recVoice, v => { T.recVoice = v; save(); }, 'הותקן במחשב בזמן ההתקנה. עובד בלי אינטרנט.'),
      accentRow(), vsel, h('label', { class: 'lbl', text: 'מהירות הקראה' }), rate,
      toggleRow('לאפשר קולות אונליין', T.online, async v => { if (v && !(await confirmBox('קולות אונליין (של גוגל) שולחים את הטקסט להקראה לשרתים של גוגל. ההקלטות שלך לא נשלחות. להפעיל?', 'הפעל'))) { vSettings(); return; } T.online = v; save(); vSettings(); }, 'כבוי כברירת מחדל כדי שלא יישלח שום דבר החוצה.'),
      h('div', { class: 'row' }, h('button', { class: 'btn sec', text: '🔊 בדיקת קול', onclick: () => TTS.speak('Hola, bienvenidos a Jerusalén.') }), h('button', { class: 'btn sec', text: '🔧 בדיקת קול ומיקרופון מלאה', onclick: () => go('/check') }))),
    h('div', { class: 'card stack' }, h('h3', { text: 'זיהוי דיבור (בדיקת הגייה)' }), asrStat, asrBtns, h('div', { class: 'small muted', text: 'הזיהוי רץ במחשב שלך בלבד. האפליקציה לעולם לא תשתמש בזיהוי דיבור בענן.' })),
    h('div', { class: 'card stack' }, h('h3', { text: 'נתונים וגיבוי' }), h('p', { class: 'small muted', text: 'ההתקדמות נשמרת בדפדפן במחשב הזה. קובץ הגיבוי מתאים גם לאפליקציה בטלפון בעתיד.' }),
      h('button', { class: 'btn', text: '🔄 סנכרון בין המחשב לטלפון', onclick: () => go('/sync') }),
      h('button', { class: 'btn sec', text: '💾 שמור גיבוי לקובץ', onclick: () => { exportData(); vSettings(); } }), fileIn, h('button', { class: 'btn sec', text: '📂 שחזר מקובץ גיבוי', onclick: () => fileIn.click() }),
      h('button', { class: 'btn danger', text: '🗑️ מחק את כל הנתונים', onclick: async () => { if (await confirmBox('למחוק את כל ההתקדמות והפרופיל? אי אפשר לבטל. כדאי לשמור גיבוי קודם.', 'מחק הכול', 'danger')) { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } S = freshState(); applyTheme(); go('/welcome'); } } })),
    h('div', { class: 'card small muted stack' }, h('b', { text: 'פרטיות ואבטחה' }), h('div', { text: '• הכול נשמר במחשב שלך בלבד. אין שרת, אין חשבון ואין ענן.' }), h('div', { text: '• האפליקציה חסומה מלשלוח או לקבל מידע מהאינטרנט (מדיניות אבטחה בקובץ עצמו).' }), h('div', { text: '• הקלטות קול נשמרות רק בזיכרון ונמחקות כשעוזבים את המסך.' }), h('div', { text: 'גרסה ' + APP_VERSION + ' · תוכן ' + CONTENT_VERSION }))));
  $('#ints').style.justifyContent = 'flex-start'; $('#mins').style.justifyContent = 'flex-start';
}

/* ----- onboarding ----- */
const OB = { step: 0, name: '', age: '', interests: [], dailyMin: 10, start: 'zero' };
function vOnboard() {
  $('#nav').hidden = true;
  const steps = [
    () => h('div', { class: 'stack' }, h('div', { class: 'hero stack' }, appLogo(84), h('h1', { text: '¡Hola! ברוך הבא' }), h('p', { text: 'ספרדית קלה וברורה לנהג ולמדריך. לומדים צעד אחר צעד: שומעים, חוזרים אחרי הקול, מתרגלים ומדברים.' })),
      h('div', { class: 'card stack' }, h('h3', { text: 'מה חשוב לדעת' }), h('div', { text: '🔒 הכול נשמר רק במחשב הזה. שום דבר לא נשלח לענן ואין חשבון.' }), h('div', { text: '🙈 לא נשאל טלפון, כתובת, חשבון בנק או כל פרט אישי רגיש.' }), h('div', { text: '🐢 בלי לחץ: אפשר לעצור בכל רגע, לחזור על מה שרוצים ולשנות הכול בהגדרות.' }))),
    () => h('div', { class: 'card stack' }, h('h2', { text: 'איך נקרא לך?' }), h('p', { class: 'muted', text: 'שם פרטי או כינוי בלבד. אפשר לדלג.' }), h('input', { class: 'field', id: 'ob-name', maxlength: '30', value: OB.name, 'aria-label': 'שם', placeholder: 'לדוגמה: דוד' }), h('label', { class: 'lbl', text: 'גיל (לא חובה)' }), h('input', { class: 'field', id: 'ob-age', type: 'number', min: '5', max: '110', value: OB.age, 'aria-label': 'גיל' })),
    () => h('div', { class: 'card stack' }, h('h2', { text: 'מה מעניין אותך?' }), h('p', { class: 'muted', text: 'נתאים את הנושאים המומלצים. אפשר לשנות בכל עת.' }), h('div', { class: 'chips', id: 'ob-ints' }, ...INTERESTS.map(i => h('button', { class: 'chip', 'aria-pressed': String(OB.interests.includes(i.id)), text: i.icon + ' ' + i.label, onclick: e => { const on = !OB.interests.includes(i.id); OB.interests = on ? [...OB.interests, i.id] : OB.interests.filter(x => x !== i.id); e.currentTarget.setAttribute('aria-pressed', String(on)); } })))),
    () => h('div', { class: 'card stack' }, h('h2', { text: 'כמה זמן ביום נוח לך?' }), h('div', { class: 'chips', id: 'ob-mins' }, ...[5, 10, 15, 20, 30].map(m => h('button', { class: 'chip', 'aria-pressed': String(OB.dailyMin === m), text: m + ' דקות', onclick: () => { OB.dailyMin = m; vOnboard(); } }))),
      h('h2', { text: 'איפה אתה עם הספרדית?' }), h('div', { class: 'stack', id: 'ob-start' }, ...[['zero', 'מתחיל לגמרי, מאפס'], ['some', 'מכיר כמה מילים וביטויים'], ['more', 'מבין קצת ורוצה להתקדם מהר יותר']].map(([k, l]) => h('button', { class: 'opt', 'aria-pressed': String(OB.start === k), text: (OB.start === k ? '✓ ' : '') + l, onclick: () => { OB.start = k; vOnboard(); } }))), h('p', { class: 'small muted', text: 'אם מכיר כבר משהו, נעשה בוחן קצר כדי לדלג על מה שבטוח ידוע. האפליקציה תתאים את הקצב לפי איך שתתקדם.' }))
  ];
  const last = OB.step === steps.length - 1;
  const next = h('button', { class: 'btn big block', text: last ? (OB.start === 'zero' ? 'מתחילים ללמוד' : 'לבוחן הקצר') : 'המשך', onclick: () => {
    if (OB.step === 1) { const n = ($('#ob-name').value || '').trim(), a = parseInt($('#ob-age').value, 10); if (looksPersonal(n) || /\d/.test(n)) { toast('בלי מספרים או פרטים אישיים, רק שם או כינוי.'); return; } OB.name = n.replace(/[<>&"]/g, ''); OB.age = Number.isFinite(a) && a >= 5 && a <= 110 ? String(a) : ''; }
    if (!last) { OB.step++; vOnboard(); return; }
    Object.assign(S.profile, { name: OB.name, age: OB.age ? parseInt(OB.age, 10) : null, interests: OB.interests, dailyMin: OB.dailyMin, start: OB.start, onboarded: true }); save(true);
    if (OB.start === 'zero') go('/setup'); else placement();
  } });
  mount(h('div', { class: 'stack' }, h('div', { class: 'bar thin' }, (() => { const i = h('i'); i.style.width = (100 * (OB.step + 1) / steps.length) + '%'; return i; })()), steps[OB.step](), next, OB.step > 0 && h('button', { class: 'btn ghost block', text: 'חזרה', onclick: () => { OB.step--; vOnboard(); } })));
}
function placement() {
  const cand = LESSONS.slice(0, 8);
  guarded(async () => {
    const list = [], byLesson = {};
    cand.forEach(L => pick(L.items, 2).forEach(id => { const x = ITEMS[id]; byLesson[L.id] = byLesson[L.id] || []; byLesson[L.id].push(id); list.push({ x, L, f: fr => (list.length % 2 ? exSee(x, L.items, fr) : exListen(x, L.items, fr)) }); }));
    const ex = shuffle(list).map((e, i) => ({ x: e.x, f: fr => (i % 2 ? (e.x.es.split(/\s+/).length >= 3 ? exBuild(e.x, e.L.items, fr) : exSee(e.x, e.L.items, fr)) : exListen(e.x, e.L.items, fr)) }));
    const res = await runList(ex, { title: 'בוחן היכרות קצר' });
    let known = 0;
    cand.forEach(L => { const rs = res.filter(r => r.first && byLesson[L.id].includes(r.id)); if (rs.length && rs.every(r => r.q > 0)) { const P = lp(L.id); P.done = true; P.known = true; P.best = 100; known++; L.items.forEach(i => { S.srs[i] = S.srs[i] || { b: 2, d: Date.now() + 3 * DAY, r: 1, l: 0, n: 1, ok: 1, t: Date.now() }; }); } });
    save(true);
    summaryScreen({ title: 'הבוחן הסתיים', msg: known ? 'סימנתי ' + known + ' שיעורים כמוכרים לך, ונתחיל מהמקום המתאים. אפשר תמיד לחזור אליהם.' : 'נתחיל מההתחלה, ובקצב מהיר ככל שתצליח.', actions: [{ label: 'עכשיו: הכנה קצרה של המחשב', fn: () => go('/setup') }, { label: 'ישר ללמידה', kind: 'sec', fn: () => go('/home') }] });
  });
}

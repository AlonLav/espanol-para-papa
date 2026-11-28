/* ===== views C: word library, my topics & packs, audio lesson, matching game, sound check, daily goal ===== */

/* ----- daily goal, streak, celebration ----- */
const goalTarget = () => Math.max(10, S.profile.dailyMin * 3);
const dayN = t => (S.stats.days[dayKey(t)] || { n: 0 }).n;
function streak() {
  const d = new Date(); d.setHours(12, 0, 0, 0);
  if (!dayN(d.getTime())) d.setDate(d.getDate() - 1);
  let k = 0; while (dayN(d.getTime()) > 0 && k < 999) { k++; d.setDate(d.getDate() - 1); }
  return k;
}
function bumpDay() { const dk = dayKey(), dd = S.stats.days[dk] || (S.stats.days[dk] = { n: 0, ok: 0 }); dd.n++; save(); }
function goalCard() {
  const n = dayN(), tg = goalTarget(), pct = Math.min(100, Math.round(100 * n / tg)), st = streak();
  return h('div', { class: 'card row goal' }, ring(pct, 'מטרה יומית'),
    h('div', { class: 'grow' },
      h('b', { text: pct >= 100 ? 'השלמת את המטרה של היום! 🎉' : 'המטרה של היום: ' + tg + ' תרגולים (כ-' + S.profile.dailyMin + ' דקות)' }),
      h('div', { class: 'small muted', text: 'היום: ' + n + ' · ' + (st > 1 ? '🔥 ' + st + ' ימים ברצף' : st === 1 ? '🔥 יום ראשון ברצף' : 'כל יום קטן נחשב') }),
      bar(pct, true)));
}
function celebrate() {
  try { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) { /* ignore */ }
  const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  const em = ['🎉', '⭐', '✨', '🌟', '🎊', '👏'];
  for (let i = 0; i < 26; i++) {
    const p = h('span', { text: em[i % em.length] });
    p.style.left = Math.round(Math.random() * 96) + '%'; p.style.animationDelay = (Math.random() * 0.6).toFixed(2) + 's'; p.style.animationDuration = (1.6 + Math.random() * 1.1).toFixed(2) + 's';
    box.append(p);
  }
  document.body.append(box); setTimeout(() => box.remove(), 3200);
}
const srcTitle = id => (LESSON[id] && LESSON[id].title) || (BANK[id] && BANK[id].title) || ((S.custom.find(c => c.id === id) || {}).title) || id;

/* ----- word library (themed banks, learnable like lessons) ----- */
let wordsQ = '';
function vWords() {
  const input = h('input', { class: 'field', type: 'search', placeholder: 'חפש נושא (לדוגמה: אוכל, מלון, דת)', value: wordsQ, 'aria-label': 'חיפוש נושא' });
  const grid = h('div', { class: 'grid g2' });
  const draw = () => {
    const q = wordsQ.trim(), f = flatEs(q);
    const list = BANKS.filter(b => !q || b.title.includes(q) || flatEs(b.es).includes(f) || b.kw.some(k => k.includes(q) || q.includes(k)));
    grid.replaceChildren(...(list.length ? list.map(b => { const P = bp(b.id); return h('button', { class: 'tile', onclick: () => go('/bank/' + b.id) },
      h('div', { class: 'row sb' }, h('div', { class: 'ic', text: b.icon }), P.done ? h('span', { class: 'tag good', text: '✓ ' + P.best + '%' }) : P.steps > 0 ? h('span', { class: 'tag warm', text: 'באמצע' }) : h('span', { class: 'tag', text: b.items.length + ' מילים' })),
      h('b', { text: b.title }), h('div', { class: 'small muted' }, esSpan(b.es))); }) : [h('p', { class: 'muted', text: 'לא נמצא. אפשר ליצור נושא משלך ב"הנושאים שלי".' })]));
  };
  input.addEventListener('input', () => { wordsQ = input.value; draw(); });
  const done = BANKS.filter(b => bp(b.id).done).length;
  mount(topbar('ספריית מילים', () => go('/home')), h('div', { class: 'stack' }, foundationHint(),
    h('p', { class: 'muted', text: BANKS.length + ' נושאים עם אוצר מילים לחיי היום-יום ולעבודה עם אורחים. כל נושא נלמד בשלבים קצרים, כמו שיעור. הושלמו: ' + done + '.' }),
    input, grid, h('button', { class: 'btn sec block', text: '⭐ לנושאים שלי: בנה נושא משלך', onclick: () => go('/mine') })));
  draw();
}
function vBank(id) {
  const b = BANK[id]; if (!b) return go('/words');
  const P = bp(id), nSteps = Math.ceil(b.items.length / stepSize());
  mount(topbar(b.icon + ' ' + b.title, () => go('/words')), h('div', { class: 'stack' },
    h('div', { class: 'card stack' }, h('h1', { text: b.title }), h('div', null, esSpan(b.es)),
      h('div', { class: 'small muted', text: b.items.length + ' מילים וביטויים · בערך ' + nSteps + ' שלבים קצרים' + (P.best ? ' · הציון הטוב ביותר: ' + P.best + '%' : '') }),
      h('button', { class: 'btn big block', text: P.steps > 0 ? 'ממשיכים משלב ' + (P.steps + 1) : P.done ? 'חוזרים על הנושא' : 'מתחילים ללמוד', onclick: () => startSet(b) }),
      h('div', { class: 'grid g3' },
        h('button', { class: 'btn sec', text: '🧩 משחק התאמה', onclick: () => matchGame(b.items, 'התאמה: ' + b.title) }),
        h('button', { class: 'btn sec', text: '🎧 שיעור שמע', onclick: () => audioStart(b.items, 'שמע: ' + b.title) }),
        h('button', { class: 'btn sec', text: '🎙️ הגייה', onclick: () => startSpeakPractice(pick(b.items, 5)) }),
        h('button', { class: 'btn sec', text: '🧱 בונים משפטים', onclick: () => startCombo(b.items, 'בונים משפטים: ' + b.title) }))),
    h('div', { class: 'card' }, h('h3', { text: 'המילים בנושא' }), h('div', { class: 'list' }, ...b.items.map(i => rowItem(ITEMS[i]))))));
}
function startSet(L, back) {
  guarded(async () => {
    const r = await lessonFlow(L);
    if (r.passed) celebrate();
    summaryScreen({
      title: r.passed ? 'כל הכבוד! הנושא נלמד 🎉' : 'עוד קצת תרגול', pct: r.pct,
      msg: r.passed ? 'המילים נכנסו לחזרות, והאפליקציה תרענן אותן בזמן הנכון.' : 'זה בסדר גמור. כדאי לחזור על הנושא בקצב רגוע.',
      actions: [r.hwMade && { label: '📝 שיעורי הבית', kind: 'warm', fn: () => go('/homework') },
        { label: '🧩 משחק התאמה על הנושא', fn: () => matchGame(L.items, 'התאמה: ' + L.title) },
        genSentences(L.items, 2).length >= 2 && { label: '🧱 בונים משפטים עם המילים האלה', fn: () => startCombo(L.items, 'בונים משפטים: ' + L.title) },
        !r.passed && { label: 'חוזרים על הנושא', fn: () => startSet(L, back) },
        { label: 'חזרה', kind: 'sec', fn: () => go(back || (L.isBank ? '/bank/' + L.id : '/minet/' + L.id)) }].filter(Boolean)
    });
  });
}

/* ----- my topics: build from the app's phrases, add own phrases, import packs ----- */
const customOf = id => S.custom.find(c => c.id === id);
function newCid() { let id; do { id = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); } while (S.custom.some(c => c.id === id)); return id; }
const asSet = c => ({ id: c.id, title: c.title, items: c.items.filter(i => ITEMS[i]), isCustom: true, hw: [] });
const PACK_PROMPT = 'צור קובץ JSON לאפליקציה "Español para Papá" (ספרדית לנהג ומדריך טיולים בירושלים, מתחיל).\n' +
  'הנושא: ______\n' +
  'המבנה המדויק:\n{"app":"espanol-para-papa","kind":"pack","v":1,"topics":[{"title":"שם הנושא בעברית","icon":"🕍","items":[{"es":"Frase en español","he":"התרגום לעברית","tip":"טיפ קצר בעברית (לא חובה)"}]}]}\n' +
  'כללים: ספרדית כללית ונייטרלית שמובנת בכל אמריקה הלטינית ובספרד; 15 עד 40 ביטויים לנושא; מהקל לקשה; משפטים קצרים (עד 10 מילים) שנהג או מדריך באמת אומר; הניקוד בספרדית מלא (á é í ó ú ñ ¿ ¡); עובדות מדויקות בלבד וניסוח ניטרלי; בלי מספרי טלפון, כתובות או פרטים אישיים; בלי התווים < ו->. החזר רק את ה-JSON.';
function vMine() {
  const fileIn = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
  fileIn.addEventListener('change', () => { importFile(fileIn.files[0]); fileIn.value = ''; });
  const nMine = Object.keys(S.mine).length;
  mount(topbar('הנושאים שלי', () => go('/home')), h('div', { class: 'stack' }, foundationHint(),
    h('p', { class: 'muted', text: 'כאן בונים נושא משלך: האפליקציה מחפשת ביטויים מתאימים מכל החומר שבה (שיעורים, אתרים וספריית המילים), ואפשר להוסיף גם ביטויים משלך. מכל נושא נבנים שלבי לימוד, משחק, שיעור שמע ותרגול דיבור.' }),
    h('button', { class: 'btn big block', text: '✨ נושא חדש עם בינה מלאכותית', onclick: () => go('/aitopic') }),
    h('button', { class: 'btn sec block', text: '➕ נושא חדש מהחומר שבאפליקציה', onclick: () => { ED = null; go('/mineedit/new'); } }),
    S.custom.length ? h('div', { class: 'grid g2' }, ...S.custom.map(c => { const P = bp(c.id); return h('button', { class: 'tile', onclick: () => go('/minet/' + c.id) },
      h('div', { class: 'row sb' }, h('div', { class: 'ic', text: c.icon }), h('span', { class: 'tag ' + (P.done ? 'good' : ''), text: P.done ? '✓ ' + P.best + '%' : c.items.length + ' ביטויים' })),
      h('b', { text: c.title }), h('div', { class: 'sub', text: c.src === 'pack' ? 'מחבילה שיובאה' : c.src === 'ai' ? '✨ נבנה עם בינה מלאכותית' : 'נבנה על ידך' })); }))
      : h('div', { class: 'card tint center', text: 'עוד אין נושאים משלך. לחץ "נושא חדש" ונסה למשל: שוק, רפואה, כדורגל, יין, קניות.' }),
    h('div', { class: 'card stack' }, h('h3', { text: '📦 חבילות נושאים מוכנות' }),
      h('p', { class: 'small', text: 'אפשר להכין "חבילת נושא" (קובץ) על כל נושא שתרצה, בעזרת עוזר בינה מלאכותית כמו Claude, ולייבא אותה לכאן. הקובץ נבדק ומסונן לפני שהוא נכנס, והכול נשאר במחשב.' }),
      h('div', { class: 'row' }, fileIn, h('button', { class: 'btn sec', text: '📂 ייבוא חבילה מקובץ', onclick: () => fileIn.click() }),
        h('button', { class: 'btn ghost', text: '📋 איך מכינים חבילה?', onclick: packHelp }))),
    nMine > 0 && h('div', { class: 'small muted', text: 'ביטויים שהוספת או ייבאת: ' + nMine + '. הם נכללים בחזרות ובגיבוי.' })));
}
function copyText(t) {
  try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(() => true, () => false); } catch (e) { /* ignore */ }
  return Promise.resolve(false);
}
function packHelp() {
  const ta = h('textarea', { class: 'field', rows: '9', readonly: true, 'aria-label': 'הנחיה להכנת חבילה' }); ta.value = PACK_PROMPT; ta.style.direction = 'rtl';
  modal({ title: 'איך מכינים חבילת נושא', body: h('div', { class: 'stack' },
    h('p', { class: 'small', text: '1. העתק את ההנחיה ושלח אותה ל-Claude (או לעוזר אחר), עם שם הנושא במקום הקו.' }),
    h('p', { class: 'small', text: '2. שמור את התשובה כקובץ עם סיומת .json (או בקש מהעוזר קובץ להורדה).' }),
    h('p', { class: 'small', text: '3. כאן: "ייבוא חבילה מקובץ". כדאי לבקש ממי שמבין ספרדית לעבור על התוכן.' }), ta),
    actions: [{ label: 'סגור' }, { label: '📋 העתק את ההנחיה', kind: '', fn: () => { copyText(PACK_PROMPT).then(ok => toast(ok ? 'ההנחיה הועתקה' : 'סמן את הטקסט והעתק ידנית (Ctrl+C)')); } }] });
}
function importPack(o) {
  const topics = Array.isArray(o.topics) ? o.topics.slice(0, 20) : [];
  let bad = 0; const made = [];
  for (const t of topics) {
    const items = [];
    for (const it of (Array.isArray(t && t.items) ? t.items : []).slice(0, 120)) {
      const es = cleanTxt(it && it.es, 130), he = cleanTxt(it && it.he, 170), tip = cleanTxt(it && it.tip, 240);
      if (!validPhrase(es, he) || looksPersonal(es) || looksPersonal(tip)) { bad++; continue; }
      items.push({ es, he, tip });
    }
    if (items.length) made.push({ title: cleanTxt(t.title, 40) || 'נושא מיובא', icon: typeof t.icon === 'string' && /^\p{Extended_Pictographic}/u.test(t.icon) ? [...t.icon].slice(0, 2).join('') : '📦', items });
  }
  if (!made.length) { toast('לא נמצאו בחבילה ביטויים תקינים.', 4500); return; }
  const n = made.reduce((a, t) => a + t.items.length, 0);
  modal({ title: 'ייבוא חבילת נושאים', body: h('div', { class: 'stack' },
    h('p', { text: 'נמצאו ' + made.length + ' נושאים עם ' + n + ' ביטויים' + (bad ? ' (' + bad + ' ביטויים לא תקינים סוננו)' : '') + '.' }),
    h('div', { class: 'list' }, ...made.map(t => h('div', { class: 'li' }, h('span', { class: 'ic', text: t.icon }), h('div', { class: 'grow' }, h('b', { text: t.title }), h('div', { class: 'small muted', text: t.items.slice(0, 3).map(x => x.es).join(' · ') })))))),
    actions: [{ label: 'ביטול' }, { label: 'הוסף לנושאים שלי', kind: '', fn: () => {
      for (const t of made) {
        const ids = t.items.map(x => { const id = mineId(x.es, x.he); S.mine[id] = S.mine[id] || { es: x.es, he: x.he, tip: x.tip, src: 'pack', t: Date.now() }; registerMine(id, S.mine[id]); return id; });
        S.custom.push({ id: newCid(), title: S.custom.some(c => c.title === t.title) ? t.title + ' (2)' : t.title, icon: t.icon, items: [...new Set(ids)], created: Date.now(), src: 'pack' });
      }
      S.custom = S.custom.slice(-60); save(true); toast('החבילה נוספה'); go('/mine');
    } }] });
}
function suggest(q) {
  const toks = q.split(/[\s,]+/).map(t => t.trim()).filter(t => t.length >= 2);
  const sc = {}; const add = (id, v) => { if (ITEMS[id]) sc[id] = (sc[id] || 0) + v; };
  const forms = t => { const o = [t]; if (/^[֐-׿]/.test(t) && t.length > 3 && 'הבלמוכש'.includes(t[0])) o.push(t.slice(1)); return o; };
  for (const tok of toks) for (const t of forms(tok)) {
    const f = flatEs(t), re = /^[a-z]/.test(f) ? new RegExp('(^|\\s)' + f.replace(/[^a-z\s]/g, '')) : null;
    for (const id in ITEMS) { const x = ITEMS[id]; if (x.he.includes(t)) add(id, 3); if (re && re.test(flatEs(x.es))) add(id, 3); if (x.tip && x.tip.includes(t)) add(id, 1); }
    for (const b of BANKS) if (b.title.includes(t) || b.kw.some(k => k.includes(t) || (t.length > 2 && t.includes(k)))) b.items.forEach(i => add(i, 2));
    for (const tt of TOPICS) if (tt.title.includes(t) || tt.blurb.includes(t) || (re && re.test(flatEs(tt.es)))) [...tt.core, ...tt.extra].forEach(i => add(i, 2));
  }
  return Object.keys(sc).sort((a, b) => sc[b] - sc[a] || ITEMS[a].es.length - ITEMS[b].es.length).slice(0, 60);
}
let ED = null;
const ICONS = ['⭐', '🕍', '⛪', '🕌', '🍽️', '🛍️', '🏥', '⚽', '🍷', '🎵', '🌿', '🏖️', '🚗', '📸', '❤️', '🎓'];
function vMineEdit(id) {
  const c = id && id !== 'new' ? customOf(id) : null;
  if (!ED || ED.id !== (c ? c.id : 'new')) ED = { id: c ? c.id : 'new', title: c ? c.title : '', icon: c ? c.icon : '⭐', sel: c ? [...c.items] : [], q: c ? '' : '', sug: [] };
  const title = h('input', { class: 'field', maxlength: '40', value: ED.title, placeholder: 'שם הנושא, לדוגמה: שוק מחנה יהודה', 'aria-label': 'שם הנושא' });
  title.addEventListener('input', () => { ED.title = title.value; });
  const icons = h('div', { class: 'chips', id: 'icons' }, ...ICONS.map(ic => h('button', { class: 'chip', 'aria-pressed': String(ED.icon === ic), 'aria-label': 'סמל ' + ic, text: ic, onclick: () => { ED.icon = ic; $$('#icons .chip').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === ic))); } })));
  const q = h('input', { class: 'field', type: 'search', value: ED.q, placeholder: 'מילות חיפוש: למשל "שוק פירות מחיר" או "iglesia"', 'aria-label': 'חיפוש ביטויים' });
  const sugEl = h('div', { class: 'list' }), selEl = h('div', { class: 'list' }), selHead = h('h3');
  const row = (iid, inSel) => { const x = ITEMS[iid]; const on = ED.sel.includes(iid);
    return h('div', { class: 'li' }, h('button', { class: 'check' + (on ? ' on' : ''), 'aria-pressed': String(on), 'aria-label': on ? 'הסר' : 'הוסף', text: on ? '✓' : '+', onclick: () => { ED.sel = on ? ED.sel.filter(i => i !== iid) : [...ED.sel, iid].slice(0, 120); drawSel(); drawSug(); } }),
      h('button', { class: 'btn iconbtn sm sec', 'aria-label': 'שמע', text: '🔊', onclick: () => TTS.speak(x.es) }), slowBtn(x.es),
      h('div', { class: 'grow' }, h('div', null, esSpan(x.es), ' ', h('span', { class: 'muted', text: '· ' + x.he })), x.mine && h('span', { class: 'tag brand', text: 'שלי' }))); };
  const drawSug = () => { sugEl.replaceChildren(...(ED.q.trim() ? (ED.sug.length ? ED.sug.slice(0, 40).map(i => row(i)) : [h('p', { class: 'muted', text: 'לא נמצאו ביטויים. נסה מילה אחרת, או הוסף ביטוי משלך למטה.' })]) : [h('p', { class: 'muted small', text: 'כתוב מילות חיפוש בעברית או בספרדית, והאפליקציה תציע ביטויים מכל החומר שלה.' })])); };
  const drawSel = () => { selHead.textContent = 'נבחרו ' + ED.sel.length + ' ביטויים' + (ED.sel.length && ED.sel.length < 6 ? ' (מומלץ לפחות 6)' : ''); selEl.replaceChildren(...ED.sel.map(i => row(i, true))); };
  q.addEventListener('input', () => { ED.q = q.value; ED.sug = suggest(ED.q); drawSug(); });
  /* own phrase */
  const es = h('input', { class: 'field', dir: 'ltr', lang: 'es', maxlength: '130', placeholder: 'בספרדית, לדוגמה: ¿Quiere probar el café?', 'aria-label': 'ביטוי בספרדית' });
  const he = h('input', { class: 'field', maxlength: '170', placeholder: 'התרגום בעברית', 'aria-label': 'תרגום בעברית' });
  const prev = h('div', { class: 'stack' });
  const drawPrev = () => { const t = cleanTxt(es.value, 130); prev.replaceChildren(...(t && /[a-záéíóúñ]/i.test(t) ? [trLine({ es: t, w: TR.compact(t) }, true), h('div', { class: 'row' }, h('button', { class: 'btn sec sm', text: '🔊 שמע איך זה נשמע', onclick: () => TTS.speak(t) }), h('button', { class: 'btn sec sm', text: '🐢 לאט', onclick: () => TTS.speak(t, { slow: true }) }))] : [])); };
  es.addEventListener('input', drawPrev);
  const addOwn = () => {
    const a = cleanTxt(es.value, 130), b = cleanTxt(he.value, 170);
    if (!validPhrase(a, b)) { toast('צריך ביטוי בספרדית (אותיות לטיניות בלבד) ותרגום בעברית.', 4200); return; }
    if (looksPersonal(a) || looksPersonal(b)) { toast('בלי מספרי טלפון, כתובות או פרטים אישיים.', 4200); return; }
    const nid = mineId(a, b); S.mine[nid] = S.mine[nid] || { es: a, he: b, tip: '', src: 'me', t: Date.now() }; registerMine(nid, S.mine[nid]);
    if (!ED.sel.includes(nid)) ED.sel.push(nid); save(); es.value = ''; he.value = ''; drawPrev(); drawSel(); toast('הביטוי נוסף');
  };
  const saveBtn = h('button', { class: 'btn big block', text: '💾 שמור את הנושא', onclick: () => {
    const t = cleanTxt(ED.title, 40);
    if (!t) { toast('תן שם לנושא.'); title.focus(); return; }
    if (!ED.sel.length) { toast('בחר לפחות ביטוי אחד.'); return; }
    if (c) Object.assign(c, { title: t, icon: ED.icon, items: [...ED.sel] });
    else { if (S.custom.length >= 60) { toast('אפשר עד 60 נושאים. מחק נושא ישן קודם.'); return; } S.custom.push({ id: newCid(), title: t, icon: ED.icon, items: [...ED.sel], created: Date.now(), src: 'me' }); }
    const nid = c ? c.id : S.custom[S.custom.length - 1].id; ED = null; save(true); toast('הנושא נשמר'); go('/minet/' + nid);
  } });
  mount(topbar(c ? 'עריכת נושא' : 'נושא חדש', () => { ED = null; go(c ? '/minet/' + c.id : '/mine'); }), h('div', { class: 'stack' },
    h('div', { class: 'card stack' }, h('label', { class: 'lbl', text: 'שם הנושא' }), title, h('label', { class: 'lbl', text: 'סמל' }), icons),
    h('div', { class: 'card stack' }, h('h3', { text: '🔎 מצא ביטויים מתאימים' }), q, sugEl),
    h('div', { class: 'card stack' }, h('h3', { text: '✍️ הוסף ביטוי משלך' }), h('p', { class: 'small muted', text: 'אפשר להיעזר במי שמבין ספרדית או במתרגם. התעתיק והשמע נוצרים אוטומטית.' }), es, prev, he, h('button', { class: 'btn sec', text: '➕ הוסף את הביטוי', onclick: addOwn })),
    h('div', { class: 'card stack' }, selHead, selEl), saveBtn));
  $('#icons').style.justifyContent = 'flex-start';
  ED.sug = ED.q ? suggest(ED.q) : []; drawSug(); drawSel();
}
function vMineTopic(id) {
  const c = customOf(id); if (!c) return go('/mine');
  const L = asSet(c), P = bp(c.id);
  mount(topbar(c.icon + ' ' + c.title, () => go('/mine')), h('div', { class: 'stack' },
    h('div', { class: 'card stack' }, h('h1', { text: c.title }),
      h('div', { class: 'small muted', text: L.items.length + ' ביטויים' + (P.best ? ' · הציון הטוב ביותר: ' + P.best + '%' : '') }),
      h('button', { class: 'btn big block', disabled: !L.items.length, text: P.steps > 0 ? 'ממשיכים משלב ' + (P.steps + 1) : P.done ? 'חוזרים על הנושא' : 'מתחילים ללמוד', onclick: () => startSet(L, '/minet/' + c.id) }),
      h('div', { class: 'grid g3' },
        h('button', { class: 'btn sec', text: '🧩 משחק התאמה', onclick: () => matchGame(L.items, 'התאמה: ' + c.title) }),
        h('button', { class: 'btn sec', text: '🎧 שיעור שמע', onclick: () => audioStart(L.items, 'שמע: ' + c.title) }),
        h('button', { class: 'btn sec', text: '🎙️ הגייה', onclick: () => startSpeakPractice(pick(L.items, 5)) }),
        h('button', { class: 'btn sec', text: '🧱 בונים משפטים', onclick: () => startCombo(L.items, 'בונים משפטים: ' + c.title) }))),
    h('div', { class: 'card' }, h('h3', { text: 'הביטויים בנושא' }), h('div', { class: 'list' }, ...L.items.map(i => rowItem(ITEMS[i])))),
    h('div', { class: 'row' }, h('button', { class: 'btn sec', text: '✏️ עריכה והוספת ביטויים', onclick: () => { ED = null; go('/mineedit/' + c.id); } }),
      h('button', { class: 'btn ghost', text: '🗑️ מחק נושא', onclick: async () => { if (await confirmBox('למחוק את הנושא "' + c.title + '"? הביטויים יישארו בחזרות.', 'מחק', 'danger')) { S.custom = S.custom.filter(x => x.id !== c.id); delete S.progress.banks[c.id]; save(true); go('/mine'); } } }))));
}

/* ----- matching game (tap a Spanish phrase, then its meaning) ----- */
function matchRound(its, fr) {
  return new Promise((res, rej) => {
    RUN.reject = rej;
    const body = runFrame(fr);
    const wrong = {}; let sel = null, left = its.length;
    const fb = h('div', { class: 'hint center', text: 'בחר ביטוי בספרדית ואז את הפירוש שלו (או להפך). לחיצה על ספרדית משמיעה אותה.' });
    const mk = (x, k, side) => h('button', { class: 'mt', dataset: { k: String(k), side }, lang: side === 'es' ? 'es' : null }, side === 'es' ? esSpan(x.es) : x.he);
    const esCol = shuffle(its.map((x, k) => mk(x, k, 'es'))), heCol = shuffle(its.map((x, k) => mk(x, k, 'he')));
    const all = [...esCol, ...heCol];
    const onTap = b => {
      if (b.disabled) return;
      if (b.dataset.side === 'es') TTS.speak(its[+b.dataset.k].es);
      if (!sel || sel.dataset.side === b.dataset.side) { if (sel) sel.classList.remove('sel'); sel = b; b.classList.add('sel'); return; }
      const a = sel; sel = null; a.classList.remove('sel');
      if (a.dataset.k === b.dataset.k) {
        [a, b].forEach(x => { x.classList.add('ok'); x.disabled = true; }); left--;
        if (!left) { fb.textContent = 'כל הכבוד! 👏'; setTimeout(() => { RUN.reject = null; res(wrong); }, 650); }
      } else {
        [a, b].forEach(x => x.classList.add('no')); setTimeout(() => [a, b].forEach(x => x.classList.remove('no')), 650);
        const id = its[+a.dataset.k].id; wrong[id] = (wrong[id] || 0) + 1;
        const id2 = its[+b.dataset.k].id; wrong[id2] = (wrong[id2] || 0) + 1;
      }
    };
    all.forEach(b => b.addEventListener('click', () => onTap(b)));
    const grid = h('div', { class: 'match' }, h('div', { class: 'stack' }, ...esCol), h('div', { class: 'stack' }, ...heCol));
    body.append(h('div', { class: 'card stage stack' }, h('div', { class: 'muted', text: 'התאם בין הביטוי לפירוש' }), grid, fb));
  });
}
function matchGame(ids, title) {
  const seenEs = new Set(), seenHe = new Set();
  const pool = shuffle(ids.filter(i => ITEMS[i])).filter(i => { const x = ITEMS[i]; if (seenEs.has(x.es) || seenHe.has(x.he)) return false; seenEs.add(x.es); seenHe.add(x.he); return true; }).slice(0, 15);
  if (pool.length < 3) { toast('צריך לפחות 3 ביטויים למשחק.'); return; }
  guarded(async () => {
    const rounds = chunk(pool, pool.length <= 6 ? pool.length : 5); let mistakes = 0;
    for (let r = 0; r < rounds.length; r++) {
      const its = rounds[r].map(i => ITEMS[i]);
      const wrong = await matchRound(its, { title: (title || 'משחק התאמה') + ' · סבב ' + (r + 1) + ' מתוך ' + rounds.length, frac: r / rounds.length });
      const once = new Set();
      its.forEach(x => { rec(x.id, wrong[x.id] ? 1 : 2, once); mistakes += wrong[x.id] || 0; });
    }
    const pct = Math.round(100 * pool.length / (pool.length + mistakes));
    if (pct >= 80) celebrate();
    summaryScreen({ title: mistakes === 0 ? 'מושלם! בלי אף טעות 🎉' : 'המשחק הסתיים', pct, msg: pool.length + ' ביטויים הותאמו' + (mistakes ? ', עם ' + mistakes + ' ניסיונות שגויים. זה חלק מהלמידה.' : '.'),
      actions: [{ label: 'עוד משחק', fn: () => matchGame(ids, title) }, { label: 'לבית', kind: 'sec', fn: () => go('/home') }] });
  });
}

/* ----- audio lesson: hands-free, Pimsleur-style anticipation + graduated recall ----- */
function audioPlan(ids) {
  const order = [];
  ids.forEach((id, k) => { order.push({ id, isNew: true }); if (k >= 1) order.push({ id: ids[k - 1] }); if (k >= 3) order.push({ id: ids[k - 3] }); });
  shuffle(ids).slice(0, Math.min(5, ids.length)).forEach(id => order.push({ id }));
  return order;
}
function audioStart(ids, title) {
  const list = ids.filter(i => ITEMS[i]).slice(0, 10);
  if (!list.length) { toast('אין ביטויים לשיעור שמע.'); return; }
  guarded(async () => {
    const n = await audioFlow(list, title || 'שיעור שמע');
    summaryScreen({ title: 'שיעור השמע הסתיים 🎧', pct: null, msg: 'שמעת ואמרת ' + n + ' פעמים ביטויים בספרדית. שיעור שמע הוא דרך מצוינת לחזור כשהעיניים עסוקות.',
      actions: [{ label: 'עוד שיעור שמע', fn: () => go('/audio') }, { label: 'לבית', kind: 'sec', fn: () => go('/home') }] });
  });
}
function audioFlow(ids, title) {
  return new Promise((res, rej) => {
    const ctl = { paused: false, skip: false, dead: false };
    RUN.reject = e => { ctl.dead = true; rej(e); };
    const plan = audioPlan(ids); let count = 0;
    const wait = async ms => { let t = 0; while (t < ms) { if (ctl.dead) throw new Exit(); if (ctl.skip) return; await sleep(100); if (!ctl.paused) t += 100; } };
    const say = async (text, opt) => { if (ctl.dead) throw new Exit(); if (ctl.skip) return; await TTS.speak(text, opt); while (ctl.paused && !ctl.dead && !ctl.skip) await sleep(100); };
    const hasHe = !!TTS.he();
    (async () => {
      for (let k = 0; k < plan.length; k++) {
        if (ctl.dead) return;
        ctl.skip = false;
        const st = plan[k], x = ITEMS[st.id]; if (st.isNew) touch(x.id);
        const body = runFrame({ title, frac: k / plan.length });
        const status = h('div', { class: 'aud-st', text: hasHe ? '🎧 הקשב…' : '👀 קרא את המשפט בעברית' });
        const es = h('div', { class: 'stack', hidden: true }, esText(x), trLine(x));
        const pause = h('button', { class: 'btn sec big', text: '⏸ השהה', onclick: () => { ctl.paused = !ctl.paused; pause.textContent = ctl.paused ? '▶ המשך' : '⏸ השהה'; if (ctl.paused) TTS.stop(); } });
        body.append(h('div', { class: 'card stage stack' }, h('div', { class: 'small muted', text: (st.isNew ? 'ביטוי חדש' : 'חזרה') + ' · ' + (k + 1) + '/' + plan.length }),
          h('div', { class: 'muted', text: 'איך אומרים בספרדית:' }), h('div', { class: 'meaning big-he', text: x.he }), status, es,
          centerRow(pause, h('button', { class: 'btn sec big', text: '⏭ הבא', onclick: () => { ctl.skip = true; TTS.stop(); } }))),
          k === 0 && h('div', { class: 'tip', text: '🚗 בזמן נהיגה: רק מקשיבים ואומרים בקול. לא מסתכלים על המסך ולא נוגעים בו.' }));
        if (hasHe) await say(x.he, { he: true }); else await wait(1800);
        status.textContent = '🗣️ נסה לומר בספרדית…'; await wait(st.isNew ? 3800 : 3200);
        es.hidden = false; status.textContent = '👂 כך אומרים:'; await say(x.es);
        status.textContent = '🔁 חזור אחרי הקול'; await wait(2600);
        if (st.isNew) { await say(x.es, { slow: true }); await wait(2400); }
        count++; bumpDay();
      }
    })().then(() => { if (!ctl.dead) { RUN.reject = null; res(count); } }, e => { if (!ctl.dead) { RUN.reject = null; rej(e); } });
  });
}
function vAudio() {
  const due = dueIds(), learned = learnedIds().sort((a, b) => S.srs[b].t - S.srs[a].t), nl = nextLesson();
  const opt = (ic, label, sub, ids, t) => h('button', { class: 'node', disabled: !ids.length, onclick: () => audioStart(ids, t) }, h('div', { class: 'num', text: ic }), h('div', { class: 'grow' }, h('b', { text: label }), h('div', { class: 'small muted', text: sub })));
  mount(topbar('שיעור שמע', () => go('/home')), h('div', { class: 'stack' },
    h('div', { class: 'card tint stack' }, h('b', { text: '🎧 לומדים באוזניים, כמו בשיטת פימסלר' }), h('p', { class: 'small', text: 'האפליקציה אומרת משפט בעברית (או מציגה אותו), נותנת לך כמה שניות לנסות לומר אותו בספרדית, ואז משמיעה את התשובה פעמיים. ביטויים חוזרים במרווחים הולכים וגדלים, וכך נשארים בזיכרון.' }),
      !TTS.he() && h('div', { class: 'small', text: 'אין במחשב קול עברי, ולכן המשפט בעברית יוצג על המסך. להוספת קול עברי: "בדיקת קול ומיקרופון".' })),
    h('div', { class: 'card stack' }, h('h3', { text: 'מה נשמע היום?' }),
      opt('🔁', 'החזרות של היום', due.length ? due.length + ' ביטויים ממתינים' : 'אין חזרות ממתינות', due.slice(0, 10), 'שמע: חזרה יומית'),
      opt('🆕', 'מה שלמדתי לאחרונה', learned.length ? Math.min(10, learned.length) + ' ביטויים אחרונים' : 'עוד לא למדת ביטויים', learned.slice(0, 10), 'שמע: מה שלמדתי לאחרונה'),
      nl && opt('📘', 'השיעור הבא: ' + nl.title, 'הכנה באוזניים לפני השיעור', nl.items.slice(0, 10), 'שמע: ' + nl.title),
      h('button', { class: 'node', onclick: () => go('/words') }, h('div', { class: 'num', text: '📚' }), h('div', { class: 'grow' }, h('b', { text: 'נושא מספריית המילים' }), h('div', { class: 'small muted', text: 'בחר נושא, ושם לחץ "שיעור שמע"' }))),
      S.custom.length > 0 && h('button', { class: 'node', onclick: () => go('/mine') }, h('div', { class: 'num', text: '⭐' }), h('div', { class: 'grow' }, h('b', { text: 'מהנושאים שלי' }), h('div', { class: 'small muted', text: 'בחר נושא, ושם לחץ "שיעור שמע"' }))))));
}

/* ----- weak words ----- */
const weakIds = () => learnedIds().filter(i => S.srs[i].l > 0).sort((a, b) => (S.srs[b].l / Math.max(1, S.srs[b].n)) - (S.srs[a].l / Math.max(1, S.srs[a].n)) || S.srs[b].l - S.srs[a].l);
function startWeak() {
  const ids = weakIds().slice(0, 10); if (!ids.length) { toast('אין כרגע ביטויים חלשים. יפה מאוד!'); return; }
  guarded(async () => {
    const r = await reviewFlow(ids, 'חיזוק ביטויים קשים');
    summaryScreen({ title: 'חיזוק הושלם 💪', pct: Math.round(100 * r.ok / Math.max(1, r.n)), msg: 'תרגלת את הביטויים שהיו לך הכי קשים. כל חזרה כזאת מחזקת אותם.', actions: [{ label: '🧩 משחק התאמה עליהם', fn: () => matchGame(ids, 'התאמה: ביטויים קשים') }, { label: 'לבית', kind: 'sec', fn: () => go('/home') }] });
  });
}

/* ----- sound & microphone check ----- */
function vCheck() {
  const chrome = (navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1];
  const loc = TTS.voices.filter(v => v.localService), best = TTS.best(), heV = TTS.he();
  const ok = (good, t) => h('div', { class: 'row' }, h('span', { class: 'check' + (good ? ' on' : ''), text: good ? '✓' : '!' }), h('b', { text: t }));
  const voiceList = h('div', { class: 'list' }, ...TTS.ranked().map(v => h('div', { class: 'li' },
    h('button', { class: 'btn iconbtn sm sec', 'aria-label': 'שמע את הקול ' + v.name, text: '🔊', onclick: () => { const keep = S.settings.voiceURI; S.settings.voiceURI = v.voiceURI; TTS.speak('Hola, bienvenidos a Jerusalén. ¿Cómo están?').then(() => { S.settings.voiceURI = keep; }); } }),
    h('div', { class: 'grow' }, h('div', { text: v.name }), h('div', { class: 'small muted', text: v.lang + (v.localService ? ' · במחשב' : ' · אונליין') })),
    h('button', { class: 'btn sm ' + (S.settings.voiceURI === v.voiceURI ? '' : 'sec'), text: S.settings.voiceURI === v.voiceURI ? '✓ נבחר' : 'בחר', onclick: () => { S.settings.voiceURI = v.voiceURI; save(); vCheck(); } }))));
  const asrOut = h('div', { class: 'stack' });
  const asrTest = h('button', { class: 'btn sec', text: '🎙️ בדיקה: לחץ ואמור "Buenos días"', onclick: async () => {
    asrOut.replaceChildren(h('div', { class: 'hint', text: 'מקשיב…' }));
    try { const heard = await ASR.listen(); const sc = scoreSpeech('Buenos días', heard); asrOut.replaceChildren(h('div', { class: 'fb ' + (sc.score >= 0.85 ? 'ok' : sc.score >= 0.6 ? 'mid' : 'no') }, h('div', null, 'שמעתי: ', esSpan(heard[0] || '—')), h('div', { class: 'small', text: 'התאמה: ' + Math.round(100 * sc.score) + '%' }))); }
    catch (e) { asrOut.replaceChildren(h('div', { class: 'hint', text: 'הזיהוי לא הצליח (' + ((e && e.message) || 'שגיאה') + ').' })); }
  } });
  const rb = recorderBox('Hola, ¿cómo está?');
  mount(topbar('בדיקת קול ומיקרופון', () => history.back()), h('div', { class: 'stack' },
    h('div', { class: 'card stack' }, ok(AUDIO.ok, AUDIO.ok ? 'קול טבעי מוקלט (ספרד): מותקן' : 'קול טבעי מוקלט (ספרד): לא מותקן'),
      h('p', { class: 'small muted', text: AUDIO.ok ? 'כל הביטויים באפליקציה מושמעים בקול ספרדי טבעי שהוקלט במחשב בזמן ההתקנה. ביטויים שהוספת בעצמך מושמעים בקול של המחשב.' : 'אפשר להוסיף קול ספרדי טבעי מספרד שעובד בלי אינטרנט: מריצים את INSTALL מחבילת ההתקנה ומאשרים "קול טבעי".' }),
      AUDIO.ok && toggleRow('להשתמש בקול הטבעי המוקלט', S.settings.recVoice, v => { S.settings.recVoice = v; save(); }, 'כבוי = קול המחשב.'),
      AUDIO.ok && h('div', { class: 'row' }, h('button', { class: 'btn sec', text: '🔊 שמע דוגמה', onclick: () => TTS.speak('Hola') }), h('button', { class: 'btn sec', text: '🐢 לאט', onclick: () => TTS.speak('Hola', { slow: true }) }))),
    h('div', { class: 'card stack' }, ok(!!best, best ? 'קול ספרדי של המחשב: ' + best.name : 'לא נמצא קול ספרדי במחשב'), accentRow(),
      h('p', { class: 'small muted', text: 'נמצאו ' + loc.length + ' קולות ספרדיים במחשב' + (TTS.voices.length > loc.length ? ' ועוד ' + (TTS.voices.length - loc.length) + ' אונליין (כבויים אלא אם הפעלת אותם בהגדרות)' : '') + '. האפליקציה בוחרת אוטומטית את הקול הברור ביותר, ואפשר לבחור ידנית.' }),
      voiceList.children.length ? voiceList : null,
      PLATFORM.android ? h('div', { class: 'stack' }, h('div', { class: 'tip', text: 'להוספת קול ספרדי בטלפון: הגדרות ← מערכת ← שפות ← המרת טקסט לדיבור ← מנוע Google ← ⚙️ ← התקנת נתוני קול ← ספרדית (ספרד).' }), ttsSettingsBtn()) : h('div', { class: 'tip', text: 'להוספת קולות ספרדיים ב-Windows 11: הגדרות ← זמן ושפה ← שפה ואזור ← הוסף שפה ← ספרדית (מקסיקו) וגם ספרדית (ספרד), וסמן "המרת טקסט לדיבור". ב-Windows 10: הגדרות ← זמן ושפה ← דיבור ← הוסף קולות. אחרי ההתקנה סגור את כרום לגמרי ופתח מחדש.' }),
      h('div', { class: 'small muted', text: 'לשמע ברור: עוצמת רמקול בינונית-גבוהה, ומהירות הקראה 0.8–0.9 (בהגדרות). כפתור 🐢 משמיע לאט, ולחיצה על מילה משמיעה רק אותה.' })),
    h('div', { class: 'card stack' }, ok(!!heV, heV ? 'קול עברי (לשיעור שמע): ' + heV.name : 'אין קול עברי (לא חובה)'),
      !heV && h('div', { class: 'small muted', text: 'בלי קול עברי, שיעור השמע מציג את המשפט בעברית על המסך. להוספה: הגדרות Windows ← זמן ושפה ← שפה ואזור ← הוסף שפה ← עברית, עם "המרת טקסט לדיבור".' })),
    h('div', { class: 'card stack' }, ok(Mic.supported, Mic.supported ? 'מיקרופון: אפשר לבדוק כאן' : 'הדפדפן לא תומך בהקלטה'), h('p', { class: 'small muted' }, 'לחץ, אמור ', esSpan('Hola, ¿cómo está?'), ' ועצור. הפס הירוק מראה שהמיקרופון שומע אותך. ההקלטה נשארת רק בזיכרון.'), rb),
    h('div', { class: 'card stack' }, ok(ASR.status === 'ready', 'זיהוי דיבור מקומי: ' + ({ ready: 'פעיל', downloadable: 'אפשר להוריד', unsupported: 'לא נתמך בגרסה הזאת', unavailable: 'לא זמין', unknown: 'בודק…' }[ASR.status] || ASR.status)),
      h('p', { class: 'small muted', text: 'בדיקת ההגייה האוטומטית עובדת בכרום עדכני למחשב (גרסה 139 ומעלה בערך), עם חבילת זיהוי ספרדית שמורידים פעם אחת (בערך 60MB). הזיהוי נעשה במחשב בלבד, ולעולם לא בענן.' + (chrome ? ' הגרסה שלך: ' + chrome + '.' : '') }),
      ASR.status === 'downloadable' && h('button', { class: 'btn', text: '⬇️ הורד חבילת זיהוי ספרדית', onclick: async () => { toast('מוריד… זה עשוי לקחת דקה או שתיים'); const r = await ASR.install(); toast(r ? 'החבילה הותקנה' : 'ההורדה לא הצליחה'); vCheck(); } }),
      ASR.status === 'ready' && asrTest, asrOut,
      h('button', { class: 'btn ghost sm', text: 'בדוק שוב', onclick: async () => { await ASR.check(); TTS.refresh(); vCheck(); } }))));
}

/* ----- first-time setup wizard: everything the computer needs for clear speech and listening ----- */
const ttsSettingsBtn = label => h('button', { class: 'btn', text: label || '⚙️ פתח את הגדרות הקול של הטלפון', onclick: () => { try { window.AndroidBridge.openTtsSettings(); } catch (e) { toast('פתח: הגדרות ← מערכת ← שפות ← המרת טקסט לדיבור'); } } });
const chromeVer = () => +((navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1] || 0);
async function micState() { try { const p = await navigator.permissions.query({ name: 'microphone' }); return p.state; } catch (e) { return 'prompt'; } }
function setupStatus() {
  return { es: useRec() || TTS.usable().some(v => v.localService) || (S.settings.online && TTS.usable().length > 0), he: !!TTS.he(), asr: ASR.status === 'ready' };
}
const setupDone = () => { const st = setupStatus(); return st.es && st.asr; };
const accentRow = () => h('div', { class: 'stack' }, h('label', { class: 'lbl', text: 'מבטא ההקראה' }), h('div', { class: 'chips', id: 'acc' },
  ...[['es', '🇪🇸 ספרד'], ['latam', '🌎 אמריקה הלטינית']].map(([k, l]) => h('button', { class: 'chip', 'aria-pressed': String(S.settings.accent === k), text: l, onclick: () => { S.settings.accent = k; save(); ASR.check(); route(); } }))));
let setupWatch = false;
async function vSetup() {
  TTS.refresh();
  const at = location.hash;
  const st = setupStatus(), mic = await micState(), cv = chromeVer();
  if (location.hash !== at) return; /* the person moved on while we were checking */
  if (!setupWatch) { setupWatch = true; window.addEventListener('focus', () => { if (location.hash === '#/setup') { TTS.refresh(); ASR.check().then(() => { if (location.hash === '#/setup') vSetup(); }); } }); }
  const step = (n, ok, title, body) => h('div', { class: 'card stack setup' + (ok ? ' ok' : '') },
    h('div', { class: 'row' }, h('span', { class: 'check' + (ok ? ' on' : ''), text: ok ? '✓' : String(n) }), h('h3', { class: 'grow', text: title }), ok && h('span', { class: 'tag good', text: 'מוכן' })), ...body);
  const winLink = (uri, label) => h('a', { class: 'btn', href: uri, text: label });
  const done = [st.es, mic === 'granted', st.asr].filter(Boolean).length;
  mount(topbar('הכנה ראשונה של המחשב', () => go('/home')), h('div', { class: 'stack' },
    h('div', { class: 'card tint stack' }, h('b', { text: 'כמה צעדים חד-פעמיים, בערך 5–10 דקות, כדי שההקראה תהיה ברורה והאפליקציה תשמע אותך.' }),
      h('div', { class: 'small', text: 'כשחוזרים למסך הזה אחרי כל צעד, הוא בודק מחדש לבד ומסמן ✓. הושלמו ' + done + ' מתוך 3 הצעדים החשובים.' }), bar(100 * done / 3, true)),
    step(1, st.es, 'קול ספרדי ברור (הקראה)', st.es ? [h('p', { class: 'small', text: useRec() ? '🎧 קול טבעי מוקלט מספרד פעיל (הותקן במחשב, עובד בלי אינטרנט).' : 'נמצא קול: ' + (TTS.best() ? TTS.best().name : '') + '.' }), accentRow(), h('button', { class: 'btn sec', text: '🔊 שמע דוגמה', onclick: () => TTS.speak('Hola, bienvenidos a Jerusalén. Es un placer conocerlos.') })] : [
      ...(PLATFORM.android ? [h('p', { class: 'small', text: 'בהגדרות שייפתחו: מנוע "Google" ← ⚙️ ← "התקנת נתוני קול" ← ספרדית (ספרד) ← הורדה. ואז חזור לכאן.' }), ttsSettingsBtn()] : [
      h('p', { class: 'small', text: 'לחץ על הכפתור. כרום ישאל "לפתוח את ההגדרות?" ← אשר. ב-Windows: "הוסף שפה" ← בחר ספרדית (מקסיקו) ← סמן "המרת טקסט לדיבור" ← התקן. אפשר להוסיף גם ספרדית (ספרד).' }),
      h('div', { class: 'row' }, winLink('ms-settings:regionlanguage', '⚙️ פתח את הגדרות השפה של Windows'), winLink('ms-settings:speech', '🗣️ הגדרות דיבור')),
      h('div', { class: 'tip', text: 'חשוב: אחרי ההתקנה סגור את כרום לגמרי (כל החלונות) ופתח שוב את הקובץ. רק כך כרום רואה את הקול החדש.' }),
      h('details', null, h('summary', { text: 'אי אפשר להתקין? יש חלופה' }), h('p', { class: 'small', text: 'אפשר להשתמש בקול הספרדי של גוגל (ברור מאוד, דורש אינטרנט). הטקסט להקראה נשלח לגוגל. ההקלטות שלך לא נשלחות.' }),
        h('button', { class: 'btn sec sm', text: 'הפעל קולות אונליין', onclick: async () => { if (await confirmBox('הטקסט שמוקרא יישלח לשרתי גוגל כדי להפיק את הקול. ההקלטות שלך לא נשלחות. להפעיל?', 'הפעל')) { S.settings.online = true; save(true); vSetup(); } } }))])]),
    step(2, mic === 'granted', 'מיקרופון', mic === 'granted' ? [h('p', { class: 'small', text: 'כרום מאשר את המיקרופון.' })] : [
      h('p', { class: 'small', text: PLATFORM.android ? 'לחץ, וכשהטלפון שואל בחר "בזמן השימוש באפליקציה".' : mic === 'denied' ? 'המיקרופון חסום. לחץ על סמל המנעול או ההגדרות ליד שורת הכתובת ← מיקרופון ← "אפשר", ואז רענן (F5).' : 'לחץ, וכשכרום ישאל אם לאפשר את המיקרופון בחר "אפשר". ייתכן שכרום ישאל שוב בפעם הבאה, וזה תקין.' }),
      h('button', { class: 'btn', text: '🎙️ אפשר מיקרופון', onclick: async () => { try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(t => t.stop()); toast('המיקרופון מאושר'); } catch (e) { toast(micError(e), 6000); } vSetup(); } })]),
    step(3, st.asr, 'זיהוי דיבור במחשב (בדיקת הגייה)', st.asr ? [h('p', { class: 'small', text: 'מוכן. האפליקציה תשמע אותך ותגיד אם זה נשמע נכון. הכול נעשה במחשב בלבד.' })] :
      ASR.status === 'downloadable' ? [h('p', { class: 'small', text: 'לחץ כדי שכרום יוריד חבילת זיהוי ספרדית (בערך 60MB, פעם אחת). אם כרום שואל, אשר.' }),
        h('button', { class: 'btn', text: '⬇️ הורד חבילת זיהוי ספרדית', onclick: async e => { e.currentTarget.disabled = true; e.currentTarget.textContent = 'מוריד… (דקה או שתיים)'; const ok = await ASR.install(); toast(ok ? 'החבילה הותקנה ✓' : 'ההורדה לא הושלמה. נסה שוב מאוחר יותר.', 4500); vSetup(); } })]
      : PLATFORM.android ? [h('p', { class: 'small', text: 'זיהוי דיבור לא זמין בטלפון הזה. התקן או עדכן את אפליקציית Google מחנות Play, ואז חזור לכאן.' })]
      : [h('p', { class: 'small', text: 'הגרסה הזאת של כרום' + (cv ? ' (' + cv + ')' : '') + ' עדיין לא תומכת בזיהוי דיבור במחשב. עדכן את כרום: תפריט ⋮ ← עזרה ← מידע על Google Chrome ← הפעל מחדש. אחר כך פתח שוב את הקובץ.' }),
        h('p', { class: 'small muted', text: 'עד אז אפשר ללמוד הכול. בתרגול דיבור מקליטים, משווים ומעריכים לבד.' })]),
    step(4, st.he, 'קול עברי לשיעור שמע (לא חובה)', st.he ? [h('p', { class: 'small', text: 'נמצא קול עברי. בשיעור שמע המשפט בעברית יוקרא בקול.' })] : [
      h('p', { class: 'small', text: 'בלי קול עברי, בשיעור שמע המשפט בעברית מוצג על המסך. להוספה: הגדרות שפה ← הוסף שפה ← עברית ← "המרת טקסט לדיבור".' }), PLATFORM.android ? ttsSettingsBtn('⚙️ פתח את הגדרות הקול') : winLink('ms-settings:regionlanguage', '⚙️ פתח את הגדרות השפה')]),
    !PLATFORM.android && step(5, false, 'גישה מהירה לאפליקציה', [h('p', { class: 'small', text: 'כדי לפתוח בקלות כל יום: גרור את הקובץ לשולחן העבודה, או סמן את הדף כמועדף בכרום (Ctrl+D). ההתקדמות נשמרת בכרום במחשב הזה, אז פותחים תמיד את אותו קובץ ובאותו כרום.' })]),
    h('div', { class: 'row' }, h('button', { class: 'btn sec', text: '🔄 בדוק שוב', onclick: async () => { TTS.refresh(); await ASR.check(); vSetup(); } }),
      h('button', { class: 'btn', text: done >= 3 ? 'מעולה, מתחילים ללמוד ←' : 'אמשיך אחר כך ←', onclick: () => { S.settings.setupSeen = true; save(); go('/home'); } }))));
}

/* ----- learning path: foundation first, everything else builds on it ----- */
const STAGES = [
  { ic: '🧱', t: 'יסודות', d: 'המילים הבסיסיות שעליהן נבנה הכול', units: ['u12'] },
  { ic: '👋', t: 'שיחה ראשונה', d: 'צלילים, ברכות, להבין ולהציג, מספרים', units: ['u0', 'u1', 'u2', 'u3', 'u4', 'u13'] },
  { ic: '🚕', t: 'עם האורחים', d: 'מונית, כיוונים, תיאור, שיחה, אוכל ומלון', units: ['u5', 'u6', 'u7', 'u8', 'u9'] },
  { ic: '📜', t: 'להסביר ולהעמיק', d: 'היסטוריה, כבוד באתרים, ואז הנושאים לעומק', units: ['u10', 'u11'] }
];
const unitLessons = ids => UNITS.filter(u => ids.includes(u.id)).flatMap(u => u.lessons);
const stagePct = st => { const ls = unitLessons(st.units); return ls.length ? Math.round(100 * ls.filter(l => lp(l.id).done).length / ls.length) : 0; };
const foundationPct = () => stagePct(STAGES[0]);
function pathCard() {
  const cur = STAGES.findIndex(st => stagePct(st) < 100);
  return h('div', { class: 'card stack path' }, h('div', { class: 'row sb' }, h('h3', { text: '🗺️ דרך הלמידה שלך' }), h('span', { class: 'small muted', text: 'שלב אחרי שלב, בקצב שלך' })),
    ...STAGES.map((st, i) => { const p = stagePct(st), here = i === cur;
      const first = unitLessons(st.units).find(l => !lp(l.id).done) || unitLessons(st.units)[0];
      return h('button', { class: 'node' + (p >= 100 ? ' done' : '') + (here ? ' next' : ''), onclick: () => go(first ? '/lesson/' + first.id : '/lessons') },
        h('div', { class: 'num', text: p >= 100 ? '✓' : st.ic }),
        h('div', { class: 'grow' }, h('div', { class: 'row sb' }, h('b', { text: (i + 1) + '. ' + st.t }), here && h('span', { class: 'tag warm', text: 'אתה כאן' })), h('div', { class: 'small muted', text: st.d }), bar(p, true))); }),
    h('div', { class: 'small muted', text: foundationPct() < 100 ? 'אחרי מילות היסוד אפשר לבנות מהן משפטים חדשים עם כל נושא: אתרים, ספריית המילים והנושאים שלך.' : '✓ היסודות מוכנים: בכל נושא יש עכשיו "בונים משפטים" שמשלב אותם עם המילים של הנושא.' }));
}
function foundationHint() {
  const p = foundationPct(); if (p >= 100) return null;
  const nxt = unitLessons(['u12']).find(l => !lp(l.id).done);
  return h('div', { class: 'card warm row sb' }, h('div', { class: 'grow' }, h('b', { text: '🧱 מומלץ להתחיל במילות היסוד (' + p + '%)' }), h('div', { class: 'small', text: 'כל מה שכאן נבנה עליהן. אפשר גם לדלג ולחזור, אין נעילה.' })),
    nxt && h('button', { class: 'btn warm sm', text: 'ליסודות', onclick: () => go('/lesson/' + nxt.id) }));
}

/* ----- sentence builder: foundation patterns x the vocabulary of any topic ----- */
/* concrete nouns only (by head word), so generated sentences always make sense */
const NOUN_SETS = {
  sight: 'mercado museo parque plaza calle ciudad centro barrio iglesia sinagoga mezquita monasterio muro muralla puerta torre cúpula arco columna ruinas mosaico cueva tumba fortaleza palacio patio desierto montaña monte valle mar lago río arroyo manantial cascada playa árbol olivo palmera flor paisaje cráter puente jardín basílica capilla catedral castillo fuente templo santuario tienda',
  service: 'baño farmacia hospital banco cajero estación parada salida entrada ascensor recepción gasolinera estacionamiento aeropuerto terminal restaurante supermercado hotel piscina',
  food: 'fruta naranja limón manzana uva higo granada dátil sandía plátano tomate pepino aceituna berenjena pan queso huevo pollo pescado arroz ensalada sopa postre café té vino cerveza',
  thing: 'pasaporte cargador llave paraguas maleta mochila bolso cartera celular mapa toalla sombrero gorra chaqueta taxi carro',
  animal: 'camello burro caballo cabra oveja gato perro pájaro paloma zorro'
};
const NOUN_CAT = {}; for (const c in NOUN_SETS) NOUN_SETS[c].split(' ').forEach(w => { NOUN_CAT[w] = c; });
const NO_INDEF = /^(agua|águila|área|alma|hambre|arma|aula|hacha)$/i;
function nounOf(id) {
  const x = ITEMS[id]; if (!x) return null;
  const m = x.es.match(/^(el|la|los|las) ([A-Za-záéíóúüñÁÉÍÓÚÑ]+(?: [A-Za-záéíóúüñÁÉÍÓÚÑ]+)?)$/);
  if (!m) return null;
  const heDef = x.he.split(/[,(]/)[0].trim();
  if (!/^ה[א-ת]/.test(heDef)) return null;
  const art = m[1], noun = m[2], pl = art === 'los' || art === 'las', fem = art === 'la' || art === 'las';
  const single = !heDef.includes(' ');
  const head = noun.split(' ')[0].toLowerCase(), cat = NOUN_CAT[head];
  if (!cat) return null;
  return { id, es: x.es, art, noun, pl, fem, he: heDef, heIndef: single ? heDef.slice(1) : null, cat, bad: NO_INDEF.test(head) };
}
const capFirst = s => s.charAt(0).toUpperCase() + s.slice(1);
const TEMPLATES = [
  { cats: ['sight', 'service', 'thing'], f: n => n.pl ? { es: '¿Dónde están ' + n.es + '?', he: 'איפה ' + n.he + '?' } : { es: '¿Dónde está ' + n.es + '?', he: 'איפה ' + n.he + '?' } },
  { cats: ['sight', 'animal'], f: n => ({ es: 'Vamos a ver ' + n.es + '.', he: 'בואו נראה את ' + n.he + '.' }) },
  { cats: ['sight'], f: n => ({ es: 'Quiero ver ' + n.es + '.', he: 'אני רוצה לראות את ' + n.he + '.' }) },
  { cats: ['sight', 'service', 'animal', 'food'], f: n => (n.pl || !n.heIndef || n.bad) ? null : { es: 'Aquí hay ' + (n.fem ? 'una ' : 'un ') + n.noun + '.', he: 'כאן יש ' + n.heIndef + '.' } },
  { cats: ['thing'], f: n => (n.pl || !n.heIndef || n.bad) ? null : { es: 'Necesito ' + (n.fem ? 'una ' : 'un ') + n.noun + '.', he: 'אני צריך ' + n.heIndef + '.' } },
  { cats: ['food', 'animal', 'sight'], f: n => /^(tumba|ruinas)$/.test(n.noun.split(' ')[0].toLowerCase()) ? null : { es: (n.pl ? 'Me gustan ' : 'Me gusta ') + n.es + '.', he: 'אני אוהב את ' + n.he + '.' } },
  { cats: ['sight'], f: n => (n.pl || n.bad || /^(tumba|ruinas|cueva)$/.test(n.noun.split(' ')[0].toLowerCase())) ? null : { es: capFirst(n.es) + ' es muy ' + (n.fem ? 'bonita' : 'bonito') + '.', he: n.he + ' יפה מאוד.' } },
  { cats: ['food'], f: n => (n.pl || !n.heIndef || n.bad) ? null : { es: '¿Quiere ' + (n.fem ? 'una ' : 'un ') + n.noun + '?', he: 'אתה רוצה ' + n.heIndef + '?' } }
];
function allGenSentences(ids) { const out = []; for (const nn of [...new Set(ids)].map(nounOf).filter(Boolean)) for (const t of TEMPLATES) if (t.cats.includes(nn.cat)) { const x = t.f(nn); if (x) out.push(x.es); } return out; }
function genSentences(ids, n = 6) {
  const nouns = shuffle([...new Set(ids)].map(nounOf).filter(Boolean)), out = [], seen = new Set();
  for (let round = 0; round < 3 && out.length < n; round++) for (const nn of nouns) {
    if (out.length >= n) break;
    const ts = shuffle(TEMPLATES.filter(t => t.cats.includes(nn.cat)));
    for (const t of ts) { const s = t.f(nn); if (s && !seen.has(s.es)) { seen.add(s.es); out.push(Object.assign(s, { gen: true, from: nn.id })); break; } }
  }
  return out;
}
function startCombo(ids, title) {
  const sents = genSentences(ids, 6); window.COMBO_LAST = sents;
  if (sents.length < 2) { toast('בנושא הזה אין מספיק שמות עצם לבניית משפטים. נסה נושא אחר או את ספריית המילים.', 4500); return; }
  const scope = [...new Set([...ids, ...unitLessons(['u12']).flatMap(l => l.items)])].filter(i => ITEMS[i]);
  guarded(async () => {
    const list = sents.map(x => ({ x, f: fr => exBuild(x, scope, fr, 'בנה את המשפט (יסודות + מילה מהנושא)') }));
    list.push({ x: sents[0], f: fr => exSpeak(sents[0], fr, { allowSkip: true }) });
    const res = await runList(list, { title: title || 'בונים משפטים' });
    res.forEach(r => { if (r.q > 0) bumpDay(); });
    const first = res.filter(r => r.first), ok = first.filter(r => r.q > 0).length, pct = Math.round(100 * ok / Math.max(1, first.length));
    if (pct >= 80) celebrate();
    summaryScreen({ title: 'בנית משפטים חדשים 🧱', pct, msg: 'המשפטים האלה לא נכתבו מראש: האפליקציה חיברה את מילות היסוד שלמדת עם המילים של הנושא. ככה לומדים לדבר באמת, ולא רק לשנן.',
      actions: [{ label: 'עוד משפטים', fn: () => startCombo(ids, title) }, { label: 'לבית', kind: 'sec', fn: () => go('/home') }] });
  });
}

/* ----- translate & say: type or speak Hebrew, hear it in Spanish (Chrome's on-device translator + the app's checked phrases) ----- */
const MT = {
  status: 'unknown', tr: null,
  async check() {
    if (!('Translator' in self)) return (this.status = 'unsupported');
    try { this.status = await Promise.race([Translator.availability({ sourceLanguage: 'he', targetLanguage: 'es' }), sleep(3000).then(() => 'unavailable')]); } catch (e) { this.status = 'unsupported'; }
    return this.status;
  },
  async get(onProg) {
    if (this.tr) return this.tr;
    this.tr = await Translator.create({ sourceLanguage: 'he', targetLanguage: 'es', monitor(m) { m.addEventListener('downloadprogress', e => { if (onProg) onProg(e.loaded); }); } });
    this.status = 'available'; return this.tr;
  }
};
const HEASR = {
  status: 'unknown',
  async check() {
    const C = ASR.cls;
    if (!C || typeof C.available !== 'function') return (this.status = 'unsupported');
    try { const r = await Promise.race([C.available({ langs: ['he-IL'], processLocally: true }), sleep(3000).then(() => 'unavailable')]); this.status = r === 'available' ? 'ready' : (r === 'downloadable' || r === 'downloading') ? 'downloadable' : 'unavailable'; } catch (e) { this.status = 'unsupported'; }
    return this.status;
  },
  async install() { try { const ok = await ASR.cls.install({ langs: ['he-IL'], processLocally: true }); await this.check(); return ok && this.status === 'ready'; } catch (e) { return false; } }
};
const heNorm = s => String(s).replace(/[֑-ׇ]/g, '').replace(/[^א-ת\s]/g, ' ').replace(/\s+/g, ' ').trim();
const heToks = s => heNorm(s).split(' ').filter(w => w.length > 1).map(w => (w.length > 3 && 'הבלמוכש'.includes(w[0])) ? w.slice(1) : w);
function matchHe(q) {
  const qt = heToks(q); if (!qt.length) return [];
  const qn = heNorm(q), same = (a, b) => a === b || (Math.min(a.length, b.length) >= 3 && Math.min(a.length, b.length) / Math.max(a.length, b.length) >= 0.7 && (a.startsWith(b) || b.startsWith(a)));
  const out = [];
  for (const id in ITEMS) {
    const x = ITEMS[id], it = heToks(x.he); if (!it.length) continue;
    const hit = qt.filter(t => it.some(u => same(t, u))).length; if (!hit) continue;
    let sc = hit / Math.max(qt.length, it.length); if (heNorm(x.he) === qn) sc += 1; else if (heNorm(x.he).includes(qn) || qn.includes(heNorm(x.he))) sc += 0.3;
    out.push({ id, sc });
  }
  return out.filter(o => o.sc >= 0.34).sort((a, b) => b.sc - a.sc || ITEMS[a.id].es.length - ITEMS[b.id].es.length).slice(0, 6).map(o => o.id);
}
function saveMine(es, he, topicTitle) {
  const a = cleanTxt(es, 130), b = cleanTxt(he, 170);
  if (!validPhrase(a, b) || looksPersonal(a) || looksPersonal(b)) { toast('אי אפשר לשמור את הביטוי הזה (בלי מספרים ארוכים או פרטים אישיים).', 4200); return null; }
  const id = mineId(a, b); S.mine[id] = S.mine[id] || { es: a, he: b, tip: '', src: 'me', t: Date.now() }; registerMine(id, S.mine[id]);
  let c = S.custom.find(x => x.title === topicTitle);
  if (!c) { c = { id: newCid(), title: topicTitle, icon: '💬', items: [], created: Date.now(), src: 'me' }; S.custom.push(c); }
  if (!c.items.includes(id)) c.items.push(id);
  c.items = c.items.slice(-120); touch(id); save(true); return id;
}
let trQ = '';
async function vTranslate() {
  const at = location.hash;
  await Promise.all([MT.check(), HEASR.check()]);
  if (location.hash !== at) return; /* the person moved on while we were checking */
  const ta = h('textarea', { class: 'field', rows: '3', maxlength: '170', 'aria-label': 'משפט בעברית', placeholder: 'כתוב בעברית מה אתה רוצה לומר. למשל: איפה אפשר לקנות מים?' });
  ta.value = trQ; ta.addEventListener('input', () => { trQ = ta.value; });
  const out = h('div', { class: 'stack' });
  const mtNote = PLATFORM.android ? { available: 'תרגום חופשי: פעיל בטלפון (בלי אינטרנט).', downloadable: 'בתרגום הראשון הטלפון מוריד פעם אחת מודל תרגום של Google (כ-30MB, דרוש אינטרנט). אחר כך התרגום נעשה בטלפון בלי לשלוח את הטקסט.' }[MT.status] || '' : { available: 'תרגום חופשי: פעיל במחשב (בלי אינטרנט).', downloadable: 'בתרגום הראשון כרום יוריד פעם אחת את מודל התרגום עברית→ספרדית. אחר כך התרגום נעשה במחשב, בלי לשלוח את הטקסט.', downloading: 'כרום מוריד את מודל התרגום…', unavailable: 'תרגום חופשי לא זמין בכרום הזה. יוצגו ביטויים קרובים מהאפליקציה.', unsupported: 'תרגום חופשי דורש כרום עדכני למחשב (גרסה 138 ומעלה). עד אז יוצגו ביטויים קרובים מהאפליקציה.' }[MT.status] || '';
  const micBtn = HEASR.status === 'ready' ? h('button', { class: 'btn sec', text: '🎙️ אמור בעברית', onclick: async e => {
      const b = e.currentTarget; b.disabled = true; b.textContent = '👂 מקשיב…';
      try { const heard = await ASR.listen('he-IL'); if (heard[0]) { ta.value = trQ = heard[0]; doTr(); } else toast('לא שמעתי. נסה שוב, קרוב יותר למיקרופון.'); }
      catch (err) { toast('הזיהוי לא הצליח. אפשר לכתוב, או להכתיב עם Win+H.', 4200); }
      b.disabled = false; b.textContent = '🎙️ אמור בעברית';
    } })
    : HEASR.status === 'downloadable' ? h('button', { class: 'btn sec', text: '⬇️ הפעל דיבור בעברית (הורדה חד-פעמית)', onclick: async () => { toast('מוריד…'); const ok = await HEASR.install(); toast(ok ? 'אפשר לדבר בעברית ✓' : 'ההורדה לא הצליחה. אפשר להכתיב עם Win+H.', 4200); vTranslate(); } })
    : null;
  let trSeq = 0;
  const doTr = async () => {
    const q = cleanTxt(ta.value, 170);
    if (!/[\u0590-\u05FF]/.test(q)) { toast('כתוב משפט בעברית.'); return; }
    const my = ++trSeq;
    const mtBox = h('div', { class: 'stack' });
    const ms = matchHe(q);
    const matches = ms.length ? h('div', { class: 'card' }, h('h3', { text: 'ביטויים מוכנים מהאפליקציה (נבדקו)' }), h('div', { class: 'list' }, ...ms.map(i => rowItem(ITEMS[i])))) : null;
    out.replaceChildren(mtBox, matches || h('div'));
    const none = () => { if (!ms.length) out.append(h('div', { class: 'card stack' }, h('p', { text: 'לא מצאתי ביטוי מתאים. נסה לנסח קצר יותר (למשל "איפה השירותים"), או שמור את השאלה.' }), h('button', { class: 'btn sec', text: 'שמור את השאלה', onclick: () => { S.questions.push({ q: q.slice(0, 200), ts: Date.now() }); save(); toast('השאלה נשמרה'); } }))); };
    if (MT.status === 'unsupported' || MT.status === 'unavailable') { none(); if (ms.length) TTS.speak(ITEMS[ms[0]].es); return; }
    const prog = h('div', { class: 'card tint small', text: MT.tr ? 'מתרגם…' : '⏳ מכין תרגום חופשי. בפעם הראשונה כרום מוריד מודל תרגום (פעם אחת, יכול לקחת כמה דקות). בינתיים אפשר להשתמש בביטויים המוכנים למטה.' });
    mtBox.replaceChildren(prog);
    let es = '';
    try {
      const tr = await Promise.race([MT.get(p => { prog.textContent = '⏳ מוריד את מודל התרגום… ' + Math.round(100 * (p || 0)) + '%'; }), sleep(180000).then(() => { throw new Error('timeout'); })]);
      es = cleanTxt(await Promise.race([tr.translate(q), sleep(20000).then(() => '')]), 160);
    } catch (e) { es = ''; }
    if (my !== trSeq) return;
    if (!es) { mtBox.replaceChildren(h('div', { class: 'hint', text: 'התרגום החופשי לא הצליח כרגע. אפשר להשתמש בביטויים המוכנים.' })); none(); return; }
    const x = { es, he: q, w: TR.compact(es) };
    mtBox.replaceChildren(h('div', { class: 'card stage stack' }, h('div', { class: 'small muted', text: 'בספרדית:' }), esText(x), trLine(x), playBtns(es),
      h('div', { class: 'hint', text: 'תרגום אוטומטי של כרום, במחשב שלך. בדרך כלל טוב, אבל ייתכנו טעויות. הביטויים המוכנים מהאפליקציה נבדקו.' }),
      h('div', { class: 'row', style: null }, h('button', { class: 'btn', text: '⭐ שמור ל"התרגומים שלי"', onclick: e => { if (saveMine(es, q, 'התרגומים שלי')) { e.currentTarget.disabled = true; e.currentTarget.textContent = '✓ נשמר'; toast('נשמר. תמצא אותו ב"הנושאים שלי" ובחזרות.'); } } }),
        h('button', { class: 'btn sec', text: '🎙️ תרגל לומר את זה', onclick: () => { const id = saveMine(es, q, 'התרגומים שלי'); if (id) startSpeakPractice([id]); } }))));
    setTimeout(() => TTS.speak(es), 200);
  };
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doTr(); } });
  mount(topbar('תרגם ואמור', () => history.back()), h('div', { class: 'stack' },
    h('div', { class: 'card stack' }, h('p', { class: 'small', text: 'כתוב או אמור בעברית מה תרצה להגיד לאורחים, ושמע איך אומרים את זה בספרדית.' }), ta,
      h('div', { class: 'row' }, h('button', { class: 'btn big', text: '🔁 תרגם לספרדית', onclick: doTr }), micBtn),
      h('div', { class: 'hint', text: mtNote + (PLATFORM.android ? ' דיבור בעברית: שירות הדיבור של Google בטלפון (אם חבילת העברית לא מותקנת בטלפון, הוא עובר דרך השרתים של Google).' : HEASR.status === 'ready' ? '' : ' אפשר גם להכתיב בקול: לוחצים בתיבה ואז Win+H (הכתבה של Windows, עוברת דרך מיקרוסופט).') })),
    out));
  if (trQ.trim()) doTr();
}

/* ----- numbers up to 1000: calculator + listening / typing / speaking practice ----- */
const numEs = n => TR.numWords(n).join(' ');
function numParts(n) {
  const out = [], th = Math.floor(n / 1000), hu = Math.floor((n % 1000) / 100), rest = n % 100;
  if (th) out.push([th * 1000, (th === 1 ? ['mil'] : TR.numWords(th).concat('mil')).join(' ')]);
  if (hu) out.push([hu * 100, hu === 1 && !rest ? 'cien' : TR.numWords(hu * 100 + (hu === 1 ? 1 : 0)).join(' ').split(' ')[0]]);
  if (rest || !out.length) out.push([rest, numEs(rest)]);
  return out;
}
let numRange = 'h', numVal = '360';
const NUM_RANGES = { s: [0, 20, '0–20'], t: [20, 100, '20–100'], h: [100, 1000, '100–1000'], a: [0, 1000, 'הכול עד 1000'] };
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
function nearNums(n, k) {
  const [a, b] = NUM_RANGES[numRange], set = new Set([n]);
  const cands = [n + 10, n - 10, n + 100, n - 100, n + 1, n - 1, n + 20, n - 20, (n % 10) * 10 + Math.floor(n / 10) % 10 + Math.floor(n / 100) * 100];
  for (const c of shuffle(cands)) { if (set.size > k) break; if (c >= a && c <= b && c >= 0) set.add(c); }
  while (set.size <= k) set.add(rnd(a, b));
  return shuffle([...set]);
}
function exNumListen(n, fr) {
  const es = numEs(n), opts = nearNums(n, 3);
  const head = centerRow(h('button', { class: 'btn big', text: '🔊 שמע', onclick: () => TTS.speak(es) }), h('button', { class: 'btn sec big', text: '🐢 לאט', onclick: () => TTS.speak(es, { slow: true }) }));
  return choiceEx({ ...fr, listen: true }, { prompt: 'איזה מספר שמעת?', head, opts: opts.map(String), correct: opts.indexOf(n), detail: () => h('div', null, h('b', { text: n + ' = ' }), esSpan(es), trLine({ es }, true)), autoPlay: es });
}
function exNumType(n, fr) {
  return new Promise((res, rej) => {
    RUN.reject = rej;
    const es = numEs(n), body = runFrame(fr), fb = h('div');
    const inp = h('input', { class: 'field numin', type: 'text', inputmode: 'numeric', maxlength: '4', 'aria-label': 'המספר בספרות', placeholder: 'ספרות' });
    const chk = h('button', { class: 'btn block big', text: 'בדוק' });
    const check = () => {
      const v = parseInt(inp.value.replace(/\D/g, ''), 10); if (!Number.isFinite(v)) { inp.focus(); return; }
      const ok = v === n; chk.hidden = true; inp.disabled = true;
      fb.replaceChildren(feedback(ok ? 'ok' : 'no', ok ? 'נכון! 👏' : 'כמעט. התשובה: ' + n, h('div', null, esSpan(es), trLine({ es }, true)), () => res({ q: ok ? 2 : 0 })));
    };
    chk.addEventListener('click', check); inp.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
    body.append(h('div', { class: 'card stage stack' }, h('div', { class: 'muted', text: 'הקשב וכתוב את המספר בספרות' }),
      centerRow(h('button', { class: 'btn big', text: '🔊 שמע', onclick: () => TTS.speak(es) }), h('button', { class: 'btn sec big', text: '🐢 לאט', onclick: () => TTS.speak(es, { slow: true }) })), inp), chk, fb);
    setTimeout(() => { TTS.speak(es); inp.focus(); }, 250);
  });
}
function numGame(kind) {
  const [a, b] = NUM_RANGES[numRange], N = kind === 'say' ? 5 : 8, seen = new Set(), list = [];
  while (list.length < N) { const n = rnd(a, b); if (!seen.has(n) || seen.size > b - a) { seen.add(n); list.push(n); } }
  const title = { listen: 'מספרים: שמע ובחר', type: 'מספרים: שמע והקלד', say: 'מספרים: ראה ואמור' }[kind] + ' (' + NUM_RANGES[numRange][2] + ')';
  guarded(async () => {
    const ex = list.map(n => ({ x: null, f: fr => kind === 'listen' ? exNumListen(n, fr) : kind === 'type' ? exNumType(n, fr) : exSpeak({ es: numEs(n), he: String(n) }, fr, { allowSkip: true }) }));
    const res = await runList(ex, { title });
    res.forEach(() => bumpDay());
    const first = res.filter(r => r.first), ok = first.filter(r => r.q > 0).length, pct = Math.round(100 * ok / Math.max(1, first.length));
    if (pct >= 80) celebrate();
    summaryScreen({ title: pct >= 80 ? 'מצוין במספרים! 🔢' : 'תרגול מספרים הושלם', pct, msg: ok + ' מתוך ' + first.length + ' נכונים בניסיון הראשון.' + (pct < 60 ? ' כדאי לחזור על השיעורים "העשרות" ו"המאות", ולנסות טווח קטן יותר.' : ''),
      actions: [{ label: 'עוד סבב', fn: () => numGame(kind) }, { label: 'למחשבון המספרים', kind: 'sec', fn: () => go('/numbers') }] });
  });
}
function vNumbers() {
  const inp = h('input', { class: 'field numin', type: 'text', inputmode: 'numeric', maxlength: '4', value: numVal, 'aria-label': 'מספר', placeholder: 'כתוב מספר, למשל 520' });
  const out = h('div', { class: 'stack' });
  const draw = () => {
    const v = parseInt(String(inp.value).replace(/\D/g, ''), 10); numVal = inp.value;
    if (!Number.isFinite(v) || v > 9999) { out.replaceChildren(h('p', { class: 'muted center', text: 'כתוב מספר בין 0 ל-9999.' })); return; }
    const es = numEs(v), x = { es };
    out.replaceChildren(h('div', { class: 'num-big', text: v.toLocaleString('he-IL') }), esText(x), trLine(x), playBtns(es),
      numParts(v).length > 1 && h('div', { class: 'stack' }, h('div', { class: 'small muted', text: 'איך זה בנוי:' }),
        h('div', { class: 'chips' }, ...numParts(v).map(([n, w], i) => h('button', { class: 'chip', onclick: () => TTS.speak(w, { slow: true }) }, h('b', { text: String(n) }), ' = ', esSpan(w))))),
      v % 100 && v > 100 ? h('div', { class: 'hint', text: 'בין המאות לעשרות אין y. ה-y בא רק בין העשרות ליחידות (treinta y cinco).' }) : null);
  };
  inp.addEventListener('input', draw);
  const quick = h('div', { class: 'chips', id: 'nq' }, ...[20, 100, 200, 360, 520, 999, 1000].map(n => h('button', { class: 'chip', text: String(n), onclick: () => { inp.value = String(n); draw(); TTS.speak(numEs(n)); } })));
  const ranges = h('div', { class: 'chips', id: 'nr' }, ...Object.entries(NUM_RANGES).map(([k, r]) => h('button', { class: 'chip', 'aria-pressed': String(numRange === k), text: r[2], onclick: () => { numRange = k; $$('#nr .chip').forEach(c => c.setAttribute('aria-pressed', String(c.textContent === r[2]))); } })));
  mount(topbar('מספרים עד 1000', () => go('/home')), h('div', { class: 'stack' },
    h('div', { class: 'card stage stack' }, h('div', { class: 'muted', text: 'כתוב כל מספר ושמע איך אומרים אותו בספרדית' }), inp, quick, out),
    h('div', { class: 'card stack' }, h('h3', { text: '🎯 תרגול' }), h('div', { class: 'small muted', text: 'בחר טווח:' }), ranges,
      h('div', { class: 'grid g3' },
        h('button', { class: 'btn', text: '🎧 שמע ובחר', onclick: () => numGame('listen') }),
        h('button', { class: 'btn sec', text: '⌨️ שמע והקלד', onclick: () => numGame('type') }),
        h('button', { class: 'btn sec', text: '🗣️ ראה ואמור', onclick: () => numGame('say') }))),
    h('div', { class: 'card stack' }, h('h3', { text: '📘 השיעורים על מספרים' }),
      ...unitLessons(['u4', 'u13']).map(l => h('button', { class: 'node' + (lp(l.id).done ? ' done' : ''), onclick: () => go('/lesson/' + l.id) }, h('div', { class: 'num', text: lp(l.id).done ? '✓' : l.n }), h('div', { class: 'grow' }, h('b', { text: l.title }), h('div', { class: 'small muted', text: l.items.length + ' ביטויים' })))))));
  $('#nq').style.justifyContent = 'center'; $('#nr').style.justifyContent = 'flex-start';
  draw();
}

/* ----- sync between computer and phone: a small file sent by the person (WhatsApp, Quick Share, email). No cloud, no server. ----- */
const other = () => PLATFORM.android ? 'המחשב' : 'הטלפון';
const toOther = () => PLATFORM.android ? 'למחשב' : 'לטלפון';
function syncSend() {
  S.lastSync = Date.now(); save(true);
  const o = Object.assign({}, S, { kind: 'sync', syncFrom: PLATFORM.label, exportedAt: Date.now(), contentVersion: CONTENT_VERSION, appVersion: APP_VERSION });
  saveOrShare('sync-' + (PLATFORM.android ? 'phone' : 'pc') + '-' + dayKey() + '.json', JSON.stringify(o));
  toast(PLATFORM.android ? 'בחר איך לשלוח למחשב (וואטסאפ, שיתוף מהיר, מייל…)' : 'קובץ הסנכרון נשמר בהורדות. שלח אותו לטלפון.', 5000);
}
function syncMerge(inc, from) {
  const before = { l: LESSONS.filter(l => lp(l.id).done).length, w: learnedIds().length, c: S.custom.length };
  S = mergeInto(S, inc); S.lastSync = Date.now(); save(true); applyTheme();
  const after = { l: LESSONS.filter(l => lp(l.id).done).length, w: learnedIds().length, c: S.custom.length };
  const diff = [after.l - before.l && ('שיעורים שהושלמו: +' + (after.l - before.l)), after.w - before.w && ('ביטויים: +' + (after.w - before.w)), after.c - before.c && ('נושאים שלי: +' + (after.c - before.c))].filter(Boolean);
  modal({ title: 'הסנכרון הושלם ✓', body: h('div', { class: 'stack' },
    h('p', { text: 'ההתקדמות מ' + (from === 'טלפון' ? 'הטלפון' : from === 'מחשב' ? 'המחשב' : 'המכשיר השני') + ' מוזגה לכאן. ' + (diff.length ? diff.join(' · ') : 'הכול כבר היה מעודכן.') }),
    h('p', { class: 'small muted', text: 'כדי ששני המכשירים יהיו זהים לגמרי, שלח עכשיו קובץ סנכרון גם בחזרה ' + toOther() + '.' })),
    actions: [{ label: 'אחר כך' }, { label: '📤 שלח בחזרה ' + toOther(), kind: '', fn: syncSend }] });
  route();
}
function vSync() {
  const fileIn = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
  fileIn.addEventListener('change', () => { importFile(fileIn.files[0]); fileIn.value = ''; });
  const steps = PLATFORM.android
    ? ['בטלפון: "שלח" ← בחר וואטסאפ (לעצמך), שיתוף מהיר (Quick Share) או מייל.', 'במחשב: שמור את הקובץ, פתח באפליקציה "סנכרון" ← "קבל" ובחר אותו.', 'במחשב: "שלח בחזרה", ובטלפון "קבל". עכשיו שניהם זהים.']
    : ['במחשב: "שלח". הקובץ נשמר בהורדות. שלח אותו לטלפון בוואטסאפ ווב, בשיתוף מהיר או במייל.', 'בטלפון: באפליקציה "סנכרון" ← "קבל" ובחר את הקובץ (מהוואטסאפ, מההורדות או מהמייל).', 'בטלפון: "שלח בחזרה", ובמחשב "קבל". עכשיו שניהם זהים.'];
  mount(topbar('סנכרון מחשב וטלפון', () => go('/home')), h('div', { class: 'stack' },
    cloudCard(false),
    h('h3', { text: CLOUD.status().on ? 'גיבוי בקובץ (לא חובה)' : 'או: סנכרון בקובץ, בלי חשבון' }),
    h('div', { class: 'card tint stack' }, h('b', { text: 'מה מסתנכרן?' }), h('div', { class: 'small', text: 'הכול: שלבים ושיעורים שעברת, חזרות וקצב הלמידה, נושאים שבנית או ייבאת, ביטויים שהוספת, שיעורי בית ושאלות. המיזוג חכם: שום התקדמות לא נמחקת, ומכל מכשיר נלקח המצב המתקדם יותר.' }),
      h('div', { class: 'small muted', text: '🔒 בדרך הזאת אין ענן: אתה שולח קובץ קטן בעצמך, כמו תמונה.' })),
    h('div', { class: 'grid g2' },
      h('button', { class: 'tile', onclick: syncSend }, h('div', { class: 'ic', text: '📤' }), h('b', { text: 'שלח ' + toOther() }), h('div', { class: 'sub', text: 'יוצר קובץ סנכרון עם כל ההתקדמות מכאן' })),
      h('button', { class: 'tile', onclick: () => fileIn.click() }, h('div', { class: 'ic', text: '📥' }), h('b', { text: 'קבל מ' + other() }), h('div', { class: 'sub', text: 'בחר את קובץ הסנכרון שקיבלת, והוא ימוזג אוטומטית' }))),
    fileIn,
    h('div', { class: 'card stack' }, h('h3', { text: 'איך עושים את זה (פעם בכמה ימים)' }), ...steps.map((t, i) => h('div', { class: 'li' }, h('span', { class: 'check on', text: String(i + 1) }), h('div', { class: 'grow small', text: t })))),
    h('div', { class: 'small muted center', text: S.lastSync ? 'סנכרון אחרון: ' + new Date(S.lastSync).toLocaleString('he-IL') : 'עוד לא בוצע סנכרון.' })));
}

/* ----- ✨ AI topic builder: write a subject, get a full topic (words, sentences, conversation lines) ----- */
const AI_IDEAS = ['מסעדה כשרה', 'מזג האוויר בישראל', 'קניות בשוק', 'רכבת קלה בירושלים', 'יין ישראלי', 'חגי תשרי', 'חוף הים בתל אביב', 'בתי חולים ועזרה ראשונה'];
let aiQ = '', aiRes = null, aiBusy = false;
function vAiTopic() {
  const at = location.hash;
  const inp = h('input', { class: 'field', maxlength: '120', value: aiQ, placeholder: 'לדוגמה: היין בגולן, חנוכה, שעות פתיחה של אתרים', 'aria-label': 'נושא חדש' });
  inp.addEventListener('input', () => { aiQ = inp.value; });
  const run = async () => {
    aiQ = inp.value.trim();
    if (aiQ.length < 2) { toast('כתוב נושא, אפילו כמה מילים.'); return; }
    if (!AI.online()) { toast('צריך חיבור לאינטרנט כדי לבנות נושא חדש.'); return; }
    aiBusy = true; aiRes = null; draw();
    try { aiRes = await AI.buildTopic(aiQ); }
    catch (e) {
      const m = String(e && e.message || '');
      toast(m === 'refused' ? 'על הנושא הזה לא נבנה שיעור. נסה נושא אחר שקשור לעבודה עם תיירים.' : m === 'personal' ? 'בלי מספרים ארוכים או פרטים אישיים בנושא.' : m === 'thin' ? 'לא יצא מספיק חומר טוב. נסה לנסח את הנושא אחרת.' : 'הבנייה לא הצליחה כרגע (אולי אין אינטרנט). נסה שוב בעוד דקה.', 5000);
    }
    aiBusy = false;
    if (location.hash === at) draw();
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
  const saveIt = () => {
    if (!aiRes) return;
    if (S.custom.length >= 60) { toast('אפשר עד 60 נושאים. מחק נושא ישן קודם.'); return; }
    const ids = [];
    for (const p of [...aiRes.phrases, ...aiRes.talk]) {
      const id = mineId(p.es, p.he);
      S.mine[id] = S.mine[id] || { es: p.es, he: p.he, tip: p.tip || '', src: 'pack', t: Date.now() };
      registerMine(id, S.mine[id]); ids.push(id);
    }
    const title = aiRes.title || cleanTxt(aiQ, 40);
    const c = { id: newCid(), title: S.custom.some(x => x.title === title) ? title + ' (2)' : title, icon: aiRes.icon, items: [...new Set(ids)].slice(0, 120), created: Date.now(), src: 'ai' };
    S.custom.push(c); save(true); aiRes = null; aiQ = '';
    toast('הנושא נשמר ✓'); go('/minet/' + c.id);
  };
  const row = p => h('div', { class: 'li' }, h('div', { class: 'grow' }, esSpan(p.es), h('div', { class: 'small muted', text: p.he })), playBtns(p.es));
  function draw() {
    if (location.hash !== at) return;
    mount(topbar('✨ בונים נושא חדש', () => go('/mine')), h('div', { class: 'stack' },
      h('div', { class: 'card stack' },
        h('p', { text: 'כתוב על מה תרצה לדבר עם תיירים, והאפליקציה תבנה לך נושא שלם: מילים, משפטים להסבר ושאלות לשיחה. כל ביטוי נבדק לפני שהוא נשמר.' }),
        inp,
        h('div', { class: 'chips', id: 'aich' }, ...AI_IDEAS.map(t => h('button', { class: 'chip', text: t, onclick: () => { inp.value = t; aiQ = t; } }))),
        h('button', { class: 'btn big block', text: aiBusy ? '⏳ בונה את הנושא… (עד דקה)' : '✨ בנה נושא', disabled: aiBusy ? 'disabled' : null, onclick: run }),
        h('div', { class: 'small muted', text: '🌐 צריך אינטרנט. נשלח רק הנושא שכתבת, בלי שום פרט עליך.' })),
      aiRes && h('div', { class: 'card stack', id: 'aires' },
        h('h2', { text: aiRes.icon + ' ' + (aiRes.title || aiQ) }),
        h('h3', { text: 'מילים ומשפטים' }), h('div', { class: 'list' }, ...aiRes.phrases.map(row)),
        aiRes.talk.length > 0 && h('h3', { text: '💬 לשיחה עם האורחים' }), aiRes.talk.length > 0 && h('div', { class: 'list' }, ...aiRes.talk.map(row)),
        h('div', { class: 'row' }, h('button', { class: 'btn big', text: '💾 שמור ולמד את הנושא', onclick: saveIt }), h('button', { class: 'btn ghost', text: '🔁 נסה שוב', onclick: run })))));
    const c = $('#aich'); if (c) c.style.justifyContent = 'flex-start';
    if (aiRes) { const r = $('#aires'); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
  draw();
}

/* ----- Google account card (automatic sync) ----- */
function cloudCard(compact) {
  const stt = CLOUD.status();
  if (stt.on) {
    return h('div', { class: 'card tint stack' },
      h('b', { text: '☁️ מחובר לחשבון גוגל: הסנכרון אוטומטי' }),
      h('div', { class: 'small', text: stt.last ? 'סונכרן לאחרונה: ' + new Date(stt.last).toLocaleString('he-IL') : 'מסנכרן…' }),
      stt.err && h('div', { class: 'small muted', text: 'הסנכרון האחרון לא הצליח (אולי אין אינטרנט). ננסה שוב לבד.' }),
      !compact && h('div', { class: 'row' },
        h('button', { class: 'btn sm', text: '🔄 סנכרן עכשיו', onclick: async () => { toast('מסנכרן…'); const ok = await CLOUD.syncNow({ redraw: true }); toast(ok ? 'הסנכרון הושלם ✓' : 'הסנכרון לא הצליח. בדוק את האינטרנט ונסה שוב.'); if (location.hash === '#/sync') vSync(); } }),
        h('button', { class: 'btn ghost sm', text: 'נתק במכשיר הזה', onclick: async () => { if (await confirmBox('לנתק את החשבון במכשיר הזה? ההתקדמות כאן נשמרת, רק הסנכרון האוטומטי ייעצר.', 'נתק')) { CLOUD.signOut(); vSync(); } } })));
  }
  if (!CLOUD.canSignIn()) return null;
  const host = h('div', { class: 'gbtn' });
  const go2 = async () => {
    try { await CLOUD.signIn(PLATFORM.android ? null : host); toast('מחובר ✓ מעכשיו ההתקדמות מסתנכרנת לבד בין הטלפון למחשב.', 5000); route(); }
    catch (e) { const m = String(e && e.message || ''); if (!/cancel/.test(m)) toast(/noaccount/.test(m) ? 'לא נמצא חשבון גוגל בטלפון. הוסף חשבון בהגדרות הטלפון ונסה שוב.' : 'ההתחברות לא הצליחה. בדוק את האינטרנט ונסה שוב.', 5000); }
  };
  const card = h('div', { class: 'card warm stack' },
    h('b', { text: '☁️ סנכרון אוטומטי בין הטלפון למחשב' }),
    h('div', { class: 'small', text: 'מתחברים פעם אחת עם חשבון הגוגל, באותו חשבון בשני המכשירים, ומאז ההתקדמות עוברת לבד. הנתונים נשמרים בחשבון שלך בלבד.' }),
    PLATFORM.android ? h('button', { class: 'btn', text: 'התחבר עם גוגל', onclick: go2 }) : host);
  if (!PLATFORM.android) setTimeout(go2, 0);
  return card;
}

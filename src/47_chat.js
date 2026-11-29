/* ===== 🗣️ live conversation with an AI "tourist": speak or type, get a reply in Spanish and a gentle coach in Hebrew ===== */
const CHAT_SCENES = [
  { id: 'airport', ic: '🛬', t: 'איסוף משדה התעופה', d: 'זוג ממדריד נכנס למונית בנתב״ג', role: 'a friendly tourist couple from Madrid, Spain (you speak as one of them)', situation: 'they just landed at Ben Gurion airport and got into his taxi to their hotel in Jerusalem' },
  { id: 'kotel', ic: '🕍', t: 'סיור בכותל', d: 'תייר מארגנטינה שואל שאלות', role: 'a curious tourist from Buenos Aires, Argentina', situation: 'he is guiding you at the Western Wall in the Old City of Jerusalem' },
  { id: 'food', ic: '🍽️', t: 'איפה לאכול?', d: 'תיירת ממקסיקו מחפשת מסעדה', role: 'a hungry tourist from Mexico City', situation: 'you ask the driver for a good place to eat in Jerusalem and about local food like hummus and falafel' },
  { id: 'futbol', ic: '⚽', t: 'שיחה על כדורגל', d: 'אוהד ברסה בנסיעה ארוכה', role: 'a cheerful football fan from Barcelona, very happy that Spain won the 2026 World Cup', situation: 'a long taxi ride from Jerusalem to the Dead Sea; you chat about football' },
  { id: 'galilee', ic: '⛪', t: 'עולה רגל בגליל', d: 'צליינית מקולומביה בכנרת', role: 'a Christian pilgrim from Bogotá, Colombia', situation: 'a day tour around the Sea of Galilee, Capernaum and the baptism site Yardenit' },
  { id: 'money', ic: '💱', t: 'כסף וקניות', d: 'תייר מצ׳ילה שואל על מחירים', role: 'a practical tourist from Santiago, Chile', situation: 'you ask about shekels, exchanging money, paying by card, tips and shopping in the market' },
  { id: 'small', ic: '💬', t: 'שיחת היכרות', d: 'שיחה קלילה בזמן הנסיעה', role: 'a friendly retired teacher from Seville, Spain', situation: 'small talk in the taxi: where you are from, family trip, what you like about Israel' }
];
const CH = { sc: null, msgs: [], turns: 0, busy: false, tr: {}, done: false, custom: '' };
function chatLevel() { const n = learnedIds().length; return n < 60 ? 'an absolute beginner (use very simple, short sentences)' : n < 250 ? 'a beginner' : 'an advanced beginner'; }
function vChat(arg) {
  if (arg !== 'go' || !CH.sc) return vChatPick();
  const at = location.hash;
  const inp = h('input', { class: 'field', maxlength: '200', placeholder: 'כתוב בספרדית (או לחץ על המיקרופון)', 'aria-label': 'התשובה שלך', lang: 'es', dir: 'ltr' });
  const canMic = PLATFORM.android || ASR.status === 'ready';
  const send = async text => {
    text = cleanTxt(text, 200);
    if (!text || CH.busy || CH.done) return;
    if (looksPersonal(text)) { toast('בלי מספרים ארוכים או פרטים אישיים בשיחה 🙂'); return; }
    CH.msgs.push({ who: 'me', text }); CH.turns++; inp.value = '';
    await next();
  };
  const next = async () => {
    if (!AI.online()) { toast('צריך חיבור לאינטרנט לשיחה החיה.'); return; }
    CH.busy = true; draw();
    try {
      const r = await AI.chatTurn(CH.sc, CH.msgs.map(m => ({ who: m.who, text: m.who === 'ai' ? JSON.stringify({ reply_es: m.r.reply_es }) : m.text })), chatLevel());
      CH.msgs.push({ who: 'ai', text: r.reply_es, r });
      if (r.done || CH.turns >= 14) CH.done = true;
      CH.busy = false;
      if (location.hash !== at) return;
      draw(); TTS.speak(r.reply_es);
      bumpDay();
    } catch (e) {
      CH.busy = false;
      if (location.hash === at) { draw(); toast('לא הצלחתי לענות כרגע (אולי אין אינטרנט או שהשירות עמוס). נסה שוב בעוד רגע.', 5000); }
    }
  };
  const mic = canMic && h('button', { class: 'btn mic sm-mic', 'aria-label': 'דבר בספרדית', text: '🎙️', onclick: async () => {
    if (CH.busy || CH.done) return;
    TTS.stop(); mic.classList.add('live');
    try { const heard = await ASR.listen(); mic.classList.remove('live'); const t = heard && heard[0] ? String(heard[0]) : ''; if (t.trim()) send(t); else toast('לא שמעתי. נסה שוב, קרוב יותר למיקרופון.'); }
    catch (e) { mic.classList.remove('live'); toast('הזיהוי לא הצליח. אפשר גם לכתוב.'); }
  } });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') send(inp.value); });
  const say = (es, he, extra) => h('div', { class: 'stack' }, esText({ es }, 'es-line'), trLine({ es }, true), extra || null);
  function bubble(m, i) {
    if (m.who === 'me') return h('div', { class: 'bub me' }, h('div', { class: 'small muted', text: 'אתה' }), h('div', { lang: 'es', dir: 'ltr', class: 'es-line', text: m.text }));
    const r = m.r, open = !!CH.tr[i];
    return h('div', { class: 'bub ai stack' },
      h('div', { class: 'small muted', text: CH.sc.ic + ' ' + CH.sc.t }),
      say(r.reply_es),
      h('div', { class: 'row' }, h('button', { class: 'btn iconbtn sm', text: '🔊', 'aria-label': 'שמע', onclick: () => TTS.speak(r.reply_es) }), slowBtn(r.reply_es), h('button', { class: 'btn ghost sm', text: open ? 'הסתר תרגום' : 'מה הוא אמר?', onclick: () => { CH.tr[i] = !open; draw(); } })),
      open && h('div', { class: 'small', text: r.reply_he }),
      (r.feedback_he || r.better_es) && h('div', { class: 'coach stack' },
        r.feedback_he && h('div', { class: 'small', text: '👨‍🏫 ' + r.feedback_he }),
        r.better_es && h('div', { class: 'stack' }, h('div', { class: 'small muted', text: 'אפשר לומר כך:' }), say(r.better_es, null, h('div', { class: 'row' }, h('button', { class: 'btn iconbtn sm', text: '🔊', onclick: () => TTS.speak(r.better_es) }), slowBtn(r.better_es))))),
      i === CH.msgs.length - 1 && !CH.done && r.suggest_es && h('div', { class: 'coach stack' },
        h('div', { class: 'small muted', text: '💡 רעיון לתשובה:' }), say(r.suggest_es), h('div', { class: 'small', text: r.suggest_he }),
        h('div', { class: 'row' }, h('button', { class: 'btn iconbtn sm', text: '🔊', onclick: () => TTS.speak(r.suggest_es) }), slowBtn(r.suggest_es),
          h('button', { class: 'btn sec sm', text: '✍️ השתמש', onclick: () => { inp.value = r.suggest_es; inp.focus(); } }),
          h('button', { class: 'btn ghost sm', text: '⭐ שמור', onclick: () => { if (saveMine(r.suggest_es, r.suggest_he || '—', 'משיחות עם AI')) toast('נשמר ב"הנושאים שלי" ✓'); } }))));
  }
  function draw() {
    if (location.hash !== at) return;
    const list = h('div', { class: 'stack chatlog' }, ...CH.msgs.map(bubble),
      CH.busy && h('div', { class: 'bub ai' }, h('div', { class: 'typing', text: '⏳ ' + (CH.msgs.length ? 'חושב על תשובה…' : 'מתחיל את השיחה…') })));
    mount(topbar(CH.sc.ic + ' ' + CH.sc.t, () => { TTS.stop(); go('/chat'); }), h('div', { class: 'stack' },
      h('div', { class: 'small muted', text: 'דבר בספרדית פשוטה. לא נורא לטעות: אחרי כל תשובה תקבל טיפ קטן בעברית.' }),
      list,
      CH.done ? h('div', { class: 'card tint stack center' }, h('b', { text: '🎉 כל הכבוד! סיימת שיחה שלמה בספרדית.' }), h('div', { class: 'row', style: null }, h('button', { class: 'btn', text: 'שיחה חדשה', onclick: () => go('/chat') }), h('button', { class: 'btn ghost', text: 'לבית', onclick: () => go('/home') })))
        : h('div', { class: 'card stack chatin' }, mic && h('div', { class: 'center' }, mic, h('div', { class: 'hint', text: PLATFORM.android ? 'לחץ ודבר בספרדית' : 'לחץ, דבר בספרדית, והתשובה תישלח' })),
          h('div', { class: 'row' }, inp, h('button', { class: 'btn', text: 'שלח', disabled: CH.busy ? 'disabled' : null, onclick: () => send(inp.value) })),
          h('button', { class: 'btn ghost sm', text: '🏁 סיים שיחה', onclick: () => { CH.done = true; draw(); } }))));
    const last = $$('.bub'); if (last.length) last[last.length - 1].scrollIntoView({ block: 'start' });
  }
  draw();
  if (!CH.msgs.length && !CH.busy) next();
}
function vChatPick() {
  const custom = h('input', { class: 'field', maxlength: '80', value: CH.custom, placeholder: 'לדוגמה: תייר ששואל על מזג האוויר בים המלח', 'aria-label': 'מצב משלך' });
  const start = sc => { if (!AI.online()) { toast('צריך חיבור לאינטרנט לשיחה החיה.'); return; } Object.assign(CH, { sc, msgs: [], turns: 0, busy: false, tr: {}, done: false }); go('/chat/go'); };
  mount(topbar('🗣️ שיחה חיה', () => go('/home')), h('div', { class: 'stack' },
    h('div', { class: 'card tint stack' }, h('b', { text: 'מדברים עם "תייר" וירטואלי' }),
      h('div', { class: 'small', text: 'הוא מדבר אליך בספרדית פשוטה, אתה עונה בקול או בכתב, ואחרי כל תשובה מקבלים טיפ בעברית ורעיון למשפט הבא.' }),
      h('div', { class: 'small muted', text: '🌐 צריך אינטרנט. נשלחים רק המשפטים של השיחה, בלי שום פרט עליך.' })),
    h('div', { class: 'grid g2' }, ...CHAT_SCENES.map(sc => h('button', { class: 'tile', onclick: () => start(sc) }, h('div', { class: 'ic', text: sc.ic }), h('b', { text: sc.t }), h('div', { class: 'sub', text: sc.d })))),
    h('div', { class: 'card stack' }, h('b', { text: '✍️ מצב משלך' }), custom,
      h('button', { class: 'btn sec', text: 'התחל שיחה', onclick: () => {
        const t = cleanTxt(custom.value, 80); CH.custom = t;
        if (t.length < 3 || looksPersonal(t)) { toast('כתוב בכמה מילים על מה תהיה השיחה.'); return; }
        start({ id: 'custom', ic: '✍️', t: 'מצב משלך', d: t, role: 'a friendly tourist from Spain or Latin America', situation: 'chosen by the learner, written in Hebrew: «' + t.replace(/[«»]/g, '') + '»' });
      } }))));
}

/* ===== 🔁 Hebrew → Spanish interpreter: say or type in Hebrew, the phone says it in Spanish to the guests ===== */
const INT = { log: [], q: '', busy: false };
async function vInterp() {
  const at = location.hash;
  await Promise.all([MT.check(), HEASR.check()]);
  if (location.hash !== at) return;
  const canMic = PLATFORM.android || HEASR.status === 'ready';
  const ta = h('textarea', { class: 'field', rows: '2', maxlength: '300', 'aria-label': 'מה לתרגם', placeholder: 'כתוב בעברית מילה או משפט. למשל: אנחנו מגיעים למלון בעוד עשר דקות' });
  ta.value = INT.q; ta.addEventListener('input', () => { INT.q = ta.value; });
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); run(ta.value); } });
  async function translate(he) {
    if (AI.online()) { try { return Object.assign(await AI.translateHe(he), { by: 'ai' }); } catch (e) { /* fall back to on-device */ } }
    /* on-device translation only when its model is already there (a first download can take minutes) */
    if (MT.status === 'available' || (PLATFORM.android && MT.status === 'downloadable')) {
      try {
        const tr = await Promise.race([MT.get(), sleep(PLATFORM.android ? 60000 : 20000).then(() => { throw new Error('timeout'); })]);
        const es = cleanTxt(await Promise.race([tr.translate(he), sleep(20000).then(() => '')]), 300);
        if (es) return { es, back: '', note: '', by: 'mt' };
      } catch (e) { /* none */ }
    }
    const ms = matchHe(he);
    if (ms.length) return { es: ITEMS[ms[0]].es, back: ITEMS[ms[0]].he, note: 'אין אינטרנט, אז הצגתי את הביטוי הקרוב ביותר מהאפליקציה.', by: 'app' };
    return null;
  }
  async function run(text) {
    const he = cleanTxt(text, 300);
    if (!he) { toast('כתוב או אמור משהו בעברית.'); return; }
    if (INT.busy) return;
    INT.busy = true; INT.q = he; draw();
    const r = await translate(he);
    INT.busy = false;
    if (location.hash !== at) return;
    if (!r) { draw(); toast('התרגום לא הצליח. בדוק את האינטרנט ונסה שוב.', 4500); return; }
    INT.log.unshift(Object.assign({ he, t: Date.now() }, r)); INT.log = INT.log.slice(0, 15);
    INT.q = ''; ta.value = ''; draw();
    setTimeout(() => TTS.speak(r.es), 150);
  }
  async function listen(b) {
    if (INT.busy) return;
    TTS.stop(); b.classList.add('live'); b.querySelector('.ml').textContent = '👂 מקשיב… דבר עכשיו';
    try { const heard = await ASR.listen('he-IL'); b.classList.remove('live'); const t = heard && heard[0] ? String(heard[0]) : ''; if (t.trim()) { ta.value = t; run(t); } else { toast('לא שמעתי. נסה שוב, קרוב יותר למיקרופון.'); draw(); } }
    catch (e) { b.classList.remove('live'); toast('הזיהוי לא הצליח. אפשר לכתוב.'); draw(); }
  }
  function show(x) {
    const w = { es: x.es, w: TR.compact(x.es) };
    const big = h('div', { class: 'modal-full' }, h('div', { class: 'stack center' },
      h('div', { class: 'guest-es', lang: 'es', dir: 'ltr', text: x.es }),
      h('div', { class: 'row rowc' }, h('button', { class: 'btn', text: '🔊 השמע', onclick: () => TTS.speak(x.es) }), h('button', { class: 'btn ghost', text: '✕ סגור', onclick: () => big.remove() }))));
    big.addEventListener('click', e => { if (e.target === big) big.remove(); });
    return h('div', { class: 'card stack interp-res' },
      h('div', { class: 'small muted', text: '🇮🇱 ' + x.he }),
      esText(w), trLine(w),
      h('div', { class: 'row rowc' }, playBtns(x.es),
        h('button', { class: 'btn sec sm', text: '📱 הצג לאורח', onclick: () => document.body.append(big) }),
        h('button', { class: 'btn ghost sm', text: '⭐ שמור', onclick: e => { if (saveMine(x.es, x.he, 'התרגומים שלי')) { e.currentTarget.disabled = true; e.currentTarget.textContent = '✓ נשמר'; } } })),
      x.back && h('div', { class: 'small', text: '↩️ בדיקה, מה זה אומר: ' + x.back }),
      x.note && h('div', { class: 'hint', text: '💡 ' + x.note }),
      h('div', { class: 'small muted', text: x.by === 'ai' ? 'תורגם בעזרת בינה מלאכותית (Gemini).' : x.by === 'mt' ? 'תורגם בתרגום האוטומטי שבמכשיר.' : 'ביטוי מוכן מהאפליקציה.' }));
  }
  function draw() {
    if (location.hash !== at) return;
    const mic = canMic && h('button', { class: 'btn big block interp-mic', onclick: e => listen(e.currentTarget) }, h('span', { class: 'ml', text: INT.busy ? '⏳ מתרגם…' : '🎙️ לחץ ודבר בעברית' }));
    mount(topbar('תרגום עברית ספרדית', () => go('/more')), h('div', { class: 'stack' },
      h('div', { class: 'small muted', text: 'אומרים או כותבים בעברית, והטלפון אומר את זה בספרדית לאורחים.' }),
      mic,
      h('div', { class: 'card stack' }, ta, h('button', { class: 'btn block', text: INT.busy ? '⏳ מתרגם…' : '🔁 תרגם לספרדית', disabled: INT.busy ? 'disabled' : null, onclick: () => run(ta.value) })),
      !canMic && h('div', { class: 'hint', text: HEASR.status === 'downloadable' ? 'כדי לדבר בעברית במחשב: מסך "תרגם ואמור" ← "הפעל דיבור בעברית". בינתיים אפשר לכתוב, או להכתיב עם Win+H.' : 'במחשב הזה אפשר לכתוב, או להכתיב בקול עם Win+H.' }),
      !AI.online() && h('div', { class: 'hint', text: 'אין אינטרנט כרגע: אתרגם בתרגום שבמכשיר, אם הוא זמין.' }),
      ...INT.log.map((x, i) => i === 0 ? show(x) : h('div', { class: 'li', onclick: () => TTS.speak(x.es) }, h('div', { class: 'grow' }, h('div', { lang: 'es', dir: 'ltr', text: x.es }), h('div', { class: 'small muted', text: x.he })), h('button', { class: 'btn iconbtn sm', text: '🔊', 'aria-label': 'השמע' }))),
      INT.log.length > 0 && h('button', { class: 'btn ghost sm', text: '🧹 נקה רשימה', onclick: () => { INT.log = []; draw(); } }),
      h('div', { class: 'small muted', text: '🔒 נשלח לתרגום רק הטקסט שאמרת. לא נשמר שום דבר מחוץ למכשיר, אלא אם לחצת "שמור".' })));
  }
  draw();
}
window.addEventListener('hashchange', () => { $$('.modal-full').forEach(m => m.remove()); });

/* ===== 🗣️↔️ live interpreter: two languages through one microphone. Hebrew is said in Spanish out loud, Spanish is read in Hebrew,
   and the whole conversation is written down on the screen (kept only in memory, never stored or sent anywhere else). ===== */
const LIVE = { log: [], on: false, auto: false, who: '', run: 0, misses: 0 };
async function vLive() {
  const at = location.hash, run = ++LIVE.run;
  await HEASR.check();
  if (location.hash !== at) return;
  const alive = () => LIVE.run === run && location.hash === at;
  const micOk = PLATFORM.android || (HEASR.status === 'ready' && ASR.status === 'ready');
  async function toEs(he) {
    if (AI.online()) { try { return (await AI.translateHe(he)).es; } catch (e) { /* on-device next */ } }
    if (MT.status === 'available' || PLATFORM.android) { try { const tr = await MT.get(); return cleanTxt(await Promise.race([tr.translate(he), sleep(30000).then(() => '')]), 300); } catch (e) { /* none */ } }
    return '';
  }
  async function toHe(es) { if (!AI.online()) return ''; try { return await AI.translateEs(es); } catch (e) { return ''; } }
  async function turn(who) {
    if (LIVE.on || !alive()) return;
    LIVE.on = true; LIVE.who = who; TTS.stop(); draw();
    let heard = [];
    try { heard = await ASR.listen(who === 'me' ? 'he-IL' : 'es-ES'); } catch (e) { heard = []; }
    if (!alive()) { LIVE.on = false; return; }
    const said = cleanTxt(heard && heard[0] ? String(heard[0]) : '', 300);
    if (!said) {
      LIVE.on = false; LIVE.who = ''; LIVE.misses++;
      if (LIVE.auto && LIVE.misses < 2) { draw(); return turn(who); }
      LIVE.auto = false; draw(); toast(PLATFORM.android ? 'לא שמעתי. לחץ ודבר שוב. אם מופיע "החיפוש הקולי לא זמין": בדוק שיש אינטרנט, או הורד עברית וספרדית בהגדרות של אפליקציית Google ← קול ← זיהוי דיבור אופליין.' : 'לא שמעתי. לחץ על הכפתור ודבר שוב.', 7000); return;
    }
    LIVE.misses = 0; LIVE.who = 'tr';
    const m = { who, said, out: '', t: Date.now() }; LIVE.log.push(m); draw();
    m.out = who === 'me' ? await toEs(said) : await toHe(said);
    LIVE.on = false; LIVE.who = '';
    if (!alive()) return;
    if (!m.out) { m.fail = true; draw(); toast(AI.online() ? 'התרגום לא הצליח. נסה שוב.' : 'אין אינטרנט: אפשר לתרגם רק מעברית לספרדית, ורק אם התרגום שבמכשיר זמין.', 4500); LIVE.auto = false; return; }
    draw();
    await TTS.speak(m.out, who === 'me' ? {} : { he: true, anyVoice: true });
    if (LIVE.auto && alive()) { await sleep(300); turn(who === 'me' ? 'guest' : 'me'); }
  }
  function bubble(m) {
    const me = m.who === 'me';
    return h('div', { class: 'bub ' + (me ? 'me' : 'ai') + ' stack' },
      h('div', { class: 'small muted', text: me ? '🇮🇱 אתה' : '🇪🇸 האורח' }),
      h('div', { class: me ? '' : 'es-line', lang: me ? 'he' : 'es', dir: me ? 'rtl' : 'ltr', text: m.said }),
      m.out ? h('div', { class: 'live-out' }, h('span', { lang: me ? 'es' : 'he', dir: me ? 'ltr' : 'rtl', class: me ? 'es-line' : '', text: (me ? '🔊 ' : '🔊 ') + m.out }),
        h('button', { class: 'btn iconbtn sm', text: '🔁', 'aria-label': 'השמע שוב', onclick: () => TTS.speak(m.out, me ? {} : { he: true, anyVoice: true }) }))
        : m.fail ? h('div', { class: 'small muted', text: '⚠️ לא תורגם' }) : h('div', { class: 'typing', text: '⏳ מתרגם…' }));
  }
  function draw() {
    if (!alive()) return;
    const status = LIVE.who === 'me' ? h('div', { class: 'live-st me', text: '🎙️ מקשיב לך… דבר בעברית' })
      : LIVE.who === 'guest' ? h('div', { class: 'live-st guest', lang: 'es', dir: 'ltr', text: '🎙️ Hable ahora, por favor…' })
      : LIVE.who === 'tr' ? h('div', { class: 'live-st', text: '⏳ מתרגם…' }) : null;
    mount(topbar('🗣️ מתורגמן', () => { LIVE.auto = false; ASR.stop(); TTS.stop(); go('/more'); }), h('div', { class: 'stack' },
      !micOk && h('div', { class: 'card warm small', text: PLATFORM.android ? '' : 'במחשב הזה אין זיהוי דיבור בעברית ובספרדית. המתורגמן עובד הכי טוב בטלפון.' }),
      !AI.online() && h('div', { class: 'card warm small', text: 'אין אינטרנט. המתורגמן צריך אינטרנט כדי לתרגם מספרדית לעברית.' }),
      status,
      h('div', { class: 'live-btns' },
        h('button', { class: 'btn big live-me', disabled: LIVE.on ? 'disabled' : null, onclick: () => { LIVE.auto = false; turn('me'); } }, h('span', { text: '🇮🇱 אני מדבר' }), h('small', { text: 'עברית ← ספרדית' })),
        h('button', { class: 'btn big live-guest', disabled: LIVE.on ? 'disabled' : null, onclick: () => { LIVE.auto = false; turn('guest'); } }, h('span', { text: '🇪🇸 האורח מדבר' }), h('small', { lang: 'es', text: 'Español → hebreo' }))),
      LIVE.auto ? h('button', { class: 'btn warm block', text: '⏹️ עצור שיחה רציפה', onclick: () => { LIVE.auto = false; ASR.stop(); TTS.stop(); LIVE.on = false; LIVE.who = ''; draw(); } })
        : h('button', { class: 'btn sec block', text: '🔄 שיחה רציפה (מתחיל אתה)', disabled: LIVE.on ? 'disabled' : null, onclick: () => { LIVE.auto = true; LIVE.misses = 0; turn('me'); } }),
      LIVE.log.length ? h('div', { class: 'stack chatlog' }, h('div', { class: 'small muted', text: 'השיחה (החדש למעלה):' }), ...LIVE.log.slice().reverse().map(bubble))
        : h('div', { class: 'card tint stack' }, h('b', { text: 'איך זה עובד' }),
          h('div', { class: 'small', text: '1. לוחצים "אני מדבר" ואומרים משפט בעברית. הטלפון אומר אותו בספרדית בקול.' }),
          h('div', { class: 'small', text: '2. לוחצים "האורח מדבר" ומגישים לו את הטלפון. מה שהוא אומר בספרדית מוקרא לך בעברית.' }),
          h('div', { class: 'small', text: '3. "שיחה רציפה" מחליפה תורות לבד: אתה, האורח, אתה… עד שלוחצים עצור.' }),
          h('div', { class: 'small muted', text: '🔊 הגבר את עוצמת השמע. השיחה כתובה על המסך, ונמחקת כשסוגרים את המסך.' })),
      LIVE.log.length > 0 && h('div', { class: 'row rowc' },
        h('button', { class: 'btn ghost sm', text: '🧹 שיחה חדשה', onclick: () => { LIVE.log = []; draw(); } }),
        h('button', { class: 'btn ghost sm', text: '⭐ שמור את המשפטים שלי', onclick: () => { let n = 0; LIVE.log.filter(m => m.who === 'me' && m.out).forEach(m => { if (saveMine(m.out, m.said, 'מהמתורגמן')) n++; }); toast(n ? 'נשמרו ' + n + ' משפטים ב"הנושאים שלי" ✓' : 'אין משפטים חדשים לשמור.'); } }))));
  }
  draw();
}
window.addEventListener('hashchange', () => { if (!/^#\/live/.test(location.hash)) { LIVE.auto = false; LIVE.run++; LIVE.on = false; LIVE.who = ''; LIVE.log = []; } });

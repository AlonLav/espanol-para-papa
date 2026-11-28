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

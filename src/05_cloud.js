/* ===== cloud: automatic sync through the learner's own Google account (Firebase), and the AI topic builder (Gemini).
   Only the learning progress is stored, in a document that only this Google account can read (Firestore rules).
   No e-mail, phone or other personal detail is kept by the app: just the account id and a sign-in token, on this device. ===== */
function unveil(P) { const b = atob(P.join('').split('').reverse().join('')), m = [0x5a, 0x13, 0x7e, 0x21, 0x44]; let o = ''; for (let i = 0; i < b.length; i++) o += String.fromCharCode(b.charCodeAt(i) ^ m[i % 5]); return o; }
const CLOUD = (() => {
  /* service identifiers are kept scrambled in the file so they are not trivially harvested by bots that scan pages for keys.
     (A key inside an app can never be truly secret; access is enforced by the database rules and the key's limits.) */
  const CFG = { key: unveil(['o5UaCsxRZA2H9VGMA5', 'hAJZyfSYjFqsGGVsVE', 'rxhFqdxVjcBQEo1G']), project: unveil(['=InKlE1Uy', 'hSJRN1f1o', 'CQOA2P']),
    client: unveil(['+VzJPoQf/AzTRAHKhI1C2ZzIOFBd0dTUO', 'IHdwxkEgIGcCxhc5UDVTASNqghG05SdG5', 'QfjBiQVIXN9B0UnIGcRwUJid3ELtSa']) };
  const AK = 'epp.cloud';
  const st = { uid: '', rt: '', tok: '', exp: 0, busy: false, last: 0, err: '', lastRemote: '', pending: false, on: false };
  const ls = { get() { try { return JSON.parse(localStorage.getItem(AK) || 'null'); } catch (e) { return null; } }, set(v) { try { if (v) localStorage.setItem(AK, JSON.stringify(v)); else localStorage.removeItem(AK); } catch (e) { /* ignore */ } } };
  { const v = ls.get(); if (v && typeof v.uid === 'string' && /^[A-Za-z0-9]{6,64}$/.test(v.uid) && typeof v.rt === 'string') { st.uid = v.uid; st.rt = v.rt; st.last = +v.last || 0; } }
  const canNet = () => typeof fetch === 'function' && (navigator.onLine !== false);
  const signedIn = () => !!(st.uid && st.rt);

  async function jfetch(url, opt, ms = 20000) {
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const t = setTimeout(() => ac && ac.abort(), ms);
    try {
      const r = await fetch(url, Object.assign({ signal: ac ? ac.signal : undefined, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }, opt));
      const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { /* not json */ }
      return { ok: r.ok, status: r.status, j };
    } finally { clearTimeout(t); }
  }
  /* --- Google sign-in: phone uses the system account picker, computer uses Google's sign-in button --- */
  function googleIdToken(btnHost) {
    if (PLATFORM.android) return new Promise((res, rej) => {
      try {
        window.__ab.gsiWait = window.__ab.gsiWait || {};
        const id = 'g' + Date.now();
        window.__ab.gsiWait[id] = (tok, err) => tok ? res(tok) : rej(new Error(err || 'cancel'));
        window.AndroidBridge.googleSignIn(id, CFG.client);
      } catch (e) { rej(e); }
    });
    return new Promise((res, rej) => {
      const ready = () => {
        try {
          google.accounts.id.initialize({ client_id: CFG.client, callback: r => r && r.credential ? res(r.credential) : rej(new Error('cancel')), ux_mode: 'popup', auto_select: false, itp_support: true });
          if (btnHost) { btnHost.replaceChildren(); google.accounts.id.renderButton(btnHost, { theme: 'filled_blue', size: 'large', text: 'signin_with', shape: 'pill', locale: 'he' }); }
          else google.accounts.id.prompt();
        } catch (e) { rej(e); }
      };
      if (window.google && google.accounts && google.accounts.id) return ready();
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ready; s.onerror = () => rej(new Error('offline'));
      document.head.append(s);
    });
  }
  async function exchange(idToken) {
    const r = await jfetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=' + CFG.key, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ postBody: 'id_token=' + encodeURIComponent(idToken) + '&providerId=google.com', requestUri: 'http://localhost', returnSecureToken: true, returnIdpCredential: false })
    });
    if (!r.ok || !r.j || !r.j.localId) throw new Error('auth ' + r.status + ' ' + ((r.j && r.j.error && r.j.error.message) || ''));
    st.uid = r.j.localId; st.rt = r.j.refreshToken; st.tok = r.j.idToken; st.exp = Date.now() + (+r.j.expiresIn || 3600) * 1000 - 60000;
    ls.set({ uid: st.uid, rt: st.rt, last: st.last });
  }
  async function token() {
    if (st.tok && Date.now() < st.exp) return st.tok;
    const r = await jfetch('https://securetoken.googleapis.com/v1/token?key=' + CFG.key, {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(st.rt)
    });
    if (!r.ok || !r.j || !r.j.id_token) {
      if (r.status === 400 || r.status === 401 || r.status === 403) { st.err = 'expired'; signOut(true); }
      throw new Error('token ' + r.status);
    }
    st.tok = r.j.id_token; st.rt = r.j.refresh_token || st.rt; st.exp = Date.now() + (+r.j.expires_in || 3600) * 1000 - 60000;
    ls.set({ uid: st.uid, rt: st.rt, last: st.last });
    return st.tok;
  }
  const docUrl = () => 'https://firestore.googleapis.com/v1/projects/' + CFG.project + '/databases/(default)/documents/users/' + st.uid + '/data/state';
  /* what counts as "the same progress": everything except timestamps and per-device display settings */
  const stable = v => Array.isArray(v) ? '[' + v.map(stable).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}' : JSON.stringify(v);
  const finger = s => { const o = Object.assign({}, s); delete o.updated; delete o.created; delete o.lastSync; delete o.settings; delete o.syncFrom; delete o.lastBackup; return stable(o); };
  async function pull() {
    const r = await jfetch(docUrl(), { headers: { authorization: 'Bearer ' + await token() } });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('read ' + r.status);
    const f = (r.j && r.j.fields) || {}, raw = f.json && f.json.stringValue;
    if (!raw) return null;
    return sanitize(JSON.parse(raw));
  }
  async function push() {
    const body = JSON.stringify(Object.assign({}, S, { syncFrom: PLATFORM.label }));
    if (body.length > 900000) throw new Error('too big');
    const r = await jfetch(docUrl(), {
      method: 'PATCH', headers: { authorization: 'Bearer ' + await token(), 'content-type': 'application/json' },
      body: JSON.stringify({ fields: { json: { stringValue: body }, updated: { integerValue: String(S.updated || Date.now()) }, app: { stringValue: APP_ID }, v: { stringValue: APP_VERSION } } })
    });
    if (!r.ok) throw new Error('write ' + r.status);
    st.lastRemote = finger(S);
  }
  const quietRoutes = ['home', 'progress', 'sync', 'lessons', 'topics', 'mine', 'settings', 'more', 'homework', 'words'];
  async function syncNow(opts = {}) {
    if (!signedIn() || st.busy || !canNet()) { if (st.busy) st.pending = true; return false; }
    /* never swap the progress object while an exercise is running: try again when it ends */
    if (RUN.reject && !opts.redraw) { clearTimeout(st.later); st.later = setTimeout(() => syncNow(opts), 20000); return false; }
    st.busy = true; st.err = '';
    try {
      const before = finger(S);
      const remote = await pull();
      let changed = false;
      if (remote) {
        const merged = mergeInto(S, remote);
        if (finger(merged) !== before) { S = merged; changed = true; }
        st.lastRemote = finger(remote);
      }
      if (!remote || finger(S) !== st.lastRemote) {
        if (changed) save(true);
        await push();
      }
      st.last = Date.now(); S.lastSync = st.last; ls.set({ uid: st.uid, rt: st.rt, last: st.last });
      if (changed) {
        try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
        applyTheme();
        const cur = (location.hash.slice(1) || '/home').split('/').filter(Boolean)[0] || 'home';
        if (opts.redraw || (quietRoutes.includes(cur) && !RUN.reject && !$('#modal:not([hidden])'))) route();
      }
      return true;
    } catch (e) {
      st.err = String(e && e.message || e);
      return false;
    } finally {
      st.busy = false;
      if (st.pending) { st.pending = false; setTimeout(() => syncNow(), 1500); }
    }
  }
  let dirtyT = 0;
  function changed() { if (!signedIn()) return; clearTimeout(dirtyT); dirtyT = setTimeout(() => syncNow(), 6000); }
  async function signIn(btnHost) {
    const idt = await googleIdToken(btnHost);
    await exchange(idt);
    await syncNow({ redraw: true });
    return true;
  }
  function signOut(silent) {
    st.uid = ''; st.rt = ''; st.tok = ''; st.exp = 0; ls.set(null);
    if (PLATFORM.android) { try { window.AndroidBridge.googleSignOut(); } catch (e) { /* ignore */ } }
    else { try { google.accounts.id.disableAutoSelect(); } catch (e) { /* ignore */ } }
    if (!silent) toast('החיבור לחשבון גוגל נותק במכשיר הזה. ההתקדמות נשארה כאן.');
  }
  function start() {
    if (st.on) return; st.on = true;
    if (signedIn()) setTimeout(() => syncNow(), 1200);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNow(); else if (signedIn()) syncNow(); });
    window.addEventListener('online', () => syncNow());
    setInterval(() => { if (!document.hidden) syncNow(); }, 180000);
  }
  window.__cloudChanged = changed;
  return { signedIn, signIn, signOut, syncNow, changed, start, status: () => ({ on: signedIn(), last: st.last, busy: st.busy, err: st.err }), canSignIn: () => PLATFORM.android ? !!(window.AndroidBridge && window.AndroidBridge.gsiAvailable) : /^https:$/.test(location.protocol) };
})();

/* ===== AI topic builder: the learner writes a subject in Hebrew, Gemini writes a full topic, the app checks every line ===== */
const AI = (() => {
  const P = ['=kwff0hdOQ3dm4HJC1RBFJBI', 'pJRe9ESNeYGGVVwd5xiPjxwa', 'ssmPlAUT4JgDXATQiZCYQJ0G'];
  const K = () => unveil(P);
  const MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'];
  const SCHEMA_OUT = {
    type: 'OBJECT', properties: {
      ok: { type: 'BOOLEAN' }, title: { type: 'STRING' }, icon: { type: 'STRING' },
      phrases: { type: 'ARRAY', items: { type: 'OBJECT', properties: { es: { type: 'STRING' }, he: { type: 'STRING' }, tip: { type: 'STRING' } }, required: ['es', 'he'] } },
      talk: { type: 'ARRAY', items: { type: 'OBJECT', properties: { es: { type: 'STRING' }, he: { type: 'STRING' } }, required: ['es', 'he'] } }
    }, required: ['ok', 'title', 'phrases', 'talk']
  };
  const prompt = subject => [
    'You write content for a Spanish course app. The learner is an Israeli man in Jerusalem, a taxi driver and tour guide, Hebrew speaker, beginner-to-intermediate in Spanish. His guests are tourists from Spain and Latin America.',
    'He asked for a new conversation topic, written in Hebrew (it may also be in English or Spanish): «' + subject.replace(/[«»]/g, '') + '».',
    'If the request is harmful, sexual, hateful, or not something to talk about with tourists, return ok=false and empty lists. Otherwise ok=true.',
    'Return:',
    '- title: a short Hebrew title for the topic (max 30 characters).',
    '- icon: one emoji.',
    '- phrases: 14 items, from easy to harder. First 6 key words or short phrases (nouns with their article: "el museo"), then 8 short natural sentences he would really say to guests about this topic (max 10 words each).',
    '- talk: 8 conversation lines to keep a friendly talk going on this topic: questions to ask the guests and short answers or reactions.',
    'Rules: neutral Spanish understood in Spain and Latin America; address guests with usted/ustedes; the speaker is male; correct accents and ¿ ¡; no vosotros.',
    'Facts must be correct and neutral; no politics, no disputed claims; phrase beliefs as beliefs. If unsure of a fact or a number, leave it out.',
    'Do not invent personal facts about the speaker (no family, age, address, religion). No phone numbers, emails, links, or numbers with 4 or more digits.',
    'he = natural modern Hebrew meaning of the Spanish. tip (optional, Hebrew, max 120 characters) only for a real pronunciation trap or regional variant.',
    'Do not use the characters < > | in any field.'
  ].join('\n');
  async function call(model, subject, req) {
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const t = setTimeout(() => ac && ac.abort(), 35000);
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
        method: 'POST', signal: ac ? ac.signal : undefined, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': K() },
        body: JSON.stringify(req || { contents: [{ role: 'user', parts: [{ text: prompt(subject) }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA_OUT, temperature: 0.4 } })
      });
      const j = await r.json().catch(() => null);
      if (!r.ok) { const e = new Error('ai ' + r.status); e.status = r.status; throw e; }
      const parts = (((j && j.candidates && j.candidates[0] && j.candidates[0].content) || {}).parts || []).filter(p => typeof p.text === 'string' && !p.thought);
      return JSON.parse(parts.map(p => p.text).join(''));
    } finally { clearTimeout(t); }
  }
  async function generate(subject, req, models) {
    let last;
    /* busy or retired models are skipped quickly; the whole thing gives up after about two minutes */
    for (let round = 0; round < 2; round++) for (const m of (models || MODELS)) {
      try { return await call(m, subject, req); } catch (e) {
        last = e;
        if (e.status === 403) throw e;
        await new Promise(r => setTimeout(r, 400));
      }
    }
    throw last || new Error('ai');
  }
  /* every line goes through the same checks as phrases the learner types himself */
  function clean(out) {
    const take = (arr, n) => (Array.isArray(arr) ? arr : []).map(p => ({ es: cleanTxt(p && p.es, 130).replace(/[|]/g, ''), he: cleanTxt(p && p.he, 170).replace(/[|]/g, ''), tip: cleanTxt(p && p.tip, 160).replace(/[|]/g, '') }))
      .filter(p => validPhrase(p.es, p.he) && !looksPersonal(p.es) && !looksPersonal(p.he) && !looksPersonal(p.tip)).slice(0, n);
    const icon = typeof out.icon === 'string' && /^\p{Extended_Pictographic}/u.test(out.icon) ? [...out.icon].slice(0, 2).join('') : '✨';
    return { ok: out.ok !== false, title: cleanTxt(out.title, 40).replace(/[|]/g, ''), icon, phrases: take(out.phrases, 20), talk: take(out.talk, 12) };
  }
  async function buildTopic(subject) {
    subject = cleanTxt(subject, 120);
    if (subject.length < 2) throw new Error('short');
    if (looksPersonal(subject)) throw new Error('personal');
    const res = clean(await generate(subject));
    if (!res.ok) throw new Error('refused');
    if (res.phrases.length + res.talk.length < 6) throw new Error('thin');
    return res;
  }
  /* live conversation: Gemini plays a tourist, answers in short Spanish, and coaches in Hebrew */
  const CHAT_SCHEMA = { type: 'OBJECT', properties: {
    reply_es: { type: 'STRING' }, reply_he: { type: 'STRING' }, feedback_he: { type: 'STRING' }, better_es: { type: 'STRING' },
    suggest_es: { type: 'STRING' }, suggest_he: { type: 'STRING' }, done: { type: 'BOOLEAN' } }, required: ['reply_es', 'reply_he', 'feedback_he', 'suggest_es', 'suggest_he'] };
  function chatSystem(sc, level) {
    return ['You are a role-play partner in a Spanish learning app. The learner is an Israeli man in Jerusalem, a taxi driver and tour guide, Hebrew speaker, ' + (level || 'beginner') + ' in Spanish.',
      'You play: ' + sc.role + '. Situation: ' + sc.situation + '.',
      'Speak natural, friendly, neutral Spanish. Use usted to him. Keep every reply_es SHORT: one or two sentences, at most 18 words, simple words, present tense where possible. Ask one question at a time so he has something to answer.',
      'His messages come from speech recognition: ignore missing accents, punctuation and small recognition errors. If he answers in Hebrew or English, gently continue in Spanish.',
      'feedback_he: one short, warm Hebrew sentence about his last answer (praise what was good; if there was a mistake, say what). better_es: his last answer rewritten in correct natural Spanish (empty if it was already good or if this is the first turn).',
      'suggest_es / suggest_he: one simple sentence he could say next, in Spanish with its Hebrew meaning.',
      'reply_he: the Hebrew meaning of reply_es.',
      'Never ask for or mention personal details such as phone numbers, addresses, emails or money accounts. No politics. Stay polite and positive. After about 10 exchanges, end the conversation kindly and set done=true.',
      'Do not use the characters < > | in any field.'].join('\n');
  }
  async function chatTurn(sc, history, level) {
    const contents = [{ role: 'user', parts: [{ text: '(Start the conversation: greet me and ask your first question.)' }] }]
      .concat(history.map(m => ({ role: m.who === 'ai' ? 'model' : 'user', parts: [{ text: m.text }] })));
    const req = { systemInstruction: { parts: [{ text: chatSystem(sc, level) }] }, contents, generationConfig: { responseMimeType: 'application/json', responseSchema: CHAT_SCHEMA, temperature: 0.7 } };
    const out = await generate('', req, ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-2.5-flash']);
    const t = (x, n) => cleanTxt(typeof x === 'string' ? x : '', n).replace(/[|]/g, '');
    const r = { reply_es: t(out.reply_es, 240), reply_he: t(out.reply_he, 300), feedback_he: t(out.feedback_he, 240), better_es: t(out.better_es, 240), suggest_es: t(out.suggest_es, 160), suggest_he: t(out.suggest_he, 200), done: !!out.done };
    if (!r.reply_es || looksPersonal(r.reply_es)) throw new Error('empty');
    if (r.suggest_es && !validPhrase(r.suggest_es, r.suggest_he || 'א')) r.suggest_es = '';
    if (r.better_es && !validPhrase(r.better_es, 'א')) r.better_es = '';
    return r;
  }
  /* Hebrew -> Spanish interpreter for talking to guests: natural, polite, with a back-translation to check the meaning */
  const TR_SCHEMA = { type: 'OBJECT', properties: { es: { type: 'STRING' }, back_he: { type: 'STRING' }, note_he: { type: 'STRING' } }, required: ['es', 'back_he'] };
  async function translateHe(he) {
    const req = { systemInstruction: { parts: [{ text: ['You translate for an Israeli taxi driver and tour guide speaking to Spanish-speaking tourists.',
      'Translate the Hebrew text into natural, polite, neutral Spanish understood in Spain and Latin America. Address the listener with usted (or ustedes if he speaks to a group). The speaker is male.',
      'Keep the meaning and tone; keep it short and easy to say. Keep names of places in their usual Spanish form (Jerusalén, Belén, Nazaret, el Muro Occidental, el Mar Muerto).',
      'back_he: translate your Spanish back into Hebrew, so he can check the meaning.',
      'note_he: optional, one short Hebrew tip only if something important changed (e.g. a word with no direct equivalent); otherwise empty.',
      'If the text is not Hebrew, still translate it to Spanish. Do not add anything that was not said. Do not use the characters < > | .'].join('\n') }] },
      contents: [{ role: 'user', parts: [{ text: he }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: TR_SCHEMA, temperature: 0.2 } };
    const out = await generate('', req, ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-2.5-flash']);
    const t = (x, n) => cleanTxt(typeof x === 'string' ? x : '', n).replace(/[|<>]/g, '');
    const r = { es: t(out.es, 300), back: t(out.back_he, 300), note: t(out.note_he, 200) };
    if (!r.es) throw new Error('empty');
    return r;
  }
  /* Spanish -> Hebrew, for what the guest says */
  const TRE_SCHEMA = { type: 'OBJECT', properties: { he: { type: 'STRING' } }, required: ['he'] };
  async function translateEs(es) {
    const req = { systemInstruction: { parts: [{ text: 'Translate what a Spanish-speaking tourist said to his Israeli taxi driver / tour guide into natural modern Hebrew. The text comes from speech recognition: fix obvious recognition errors silently. Keep it short and faithful; do not add anything. Return only the Hebrew in field he. Do not use the characters < > | .' }] },
      contents: [{ role: 'user', parts: [{ text: es }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: TRE_SCHEMA, temperature: 0.2 } };
    const out = await generate('', req, ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-2.5-flash-lite']);
    const he = cleanTxt(typeof out.he === 'string' ? out.he : '', 400).replace(/[|<>]/g, '');
    if (!he) throw new Error('empty');
    return he;
  }
  return { buildTopic, chatTurn, translateHe, translateEs, online: () => typeof fetch === 'function' && navigator.onLine !== false };
})();

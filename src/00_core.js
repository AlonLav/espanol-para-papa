'use strict';
/* ===== Español para Papá – core: helpers, data, state ===== */
const APP_ID = 'espanol-para-papa', SCHEMA = 1, KEY = 'epp.v1';
const CONTENT_VERSION = '__CONTENT_VERSION__', APP_VERSION = '__APP_VERSION__';
const DAY = 86400000, MIN = 60000;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* DOM builder: never uses innerHTML, all text goes through textContent */
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'dataset') Object.assign(e.dataset, v);
    else if (k === 'aria') for (const a in v) e.setAttribute('aria-' + a, v[a]);
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    e.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return e;
}
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const pick = (a, n) => shuffle(a).slice(0, n);

/* ===== static content ===== */
const D = JSON.parse(document.getElementById('data').textContent);
const ITEMS = D.items;
for (const id in ITEMS) ITEMS[id].id = id;
const UNITS = D.units, TOPICS = D.topics, GUIDE = D.guide, INTERESTS = D.interests;
const LESSONS = [];
UNITS.forEach(u => u.lessons.forEach(l => { l.unit = u; l.n = LESSONS.length + 1; LESSONS.push(l); }));
const LESSON = {}; LESSONS.forEach(l => LESSON[l.id] = l);
const TOPIC = {}; TOPICS.forEach(t => TOPIC[t.id] = t);
const DIALOGS = []; UNITS.forEach(u => u.dialogs.forEach(d => { d.unit = u; DIALOGS.push(d); }));
const DIALOG = {}; DIALOGS.forEach(d => DIALOG[d.id] = d);
const BANKS = D.banks || [], BANK = {}; BANKS.forEach(b => { BANK[b.id] = b; b.isBank = true; });
const TAGS = {
  greet: ['👋', 'ברכות וקבלת פנים'], road: ['🚕', 'בדרך'], site: ['📍', 'באתר'], food: ['🍽️', 'אוכל ושתייה'], bye: ['🤝', 'פרידה'],
  fix: ['🆘', 'כשאני לא מבין'], num: ['🔢', 'מספרים ומחירים'], time: ['🕒', 'זמן ולוח זמנים'], hotel: ['🏨', 'מלון'],
  talk: ['💬', 'שיחת חולין'], respect: ['🙏', 'כבוד ומנהגים'], story: ['📜', 'סיפורים והסברים']
};
const words = x => { if (!x.w) x.w = TR.compact(x.es); return x.w.map(a => ({ st: a[0], s: a.slice(1) })); };
const normEs = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, c => c).replace(/[¿?¡!.,;:"“”()«»…—–\-]/g, ' ').replace(/\s+/g, ' ').trim();
const flatEs = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[¿?¡!.,;:"“”()«»…—–\-]/g, ' ').replace(/\s+/g, ' ').trim();

/* ===== state ===== */
const ID_ITEM = /^[im][0-9a-f]{8}$/, ID_MINE = /^m[0-9a-f]{8}$/, ID_BANK = /^b\d{2}$/, ID_CUSTOM = /^c[0-9a-z]{4,12}$/, ID_HWSRC = /^(u\d{1,2}l\d{1,2}|b\d{2}|c[0-9a-z]{4,12})$/, ID_LESSON = /^u\d{1,2}l\d{1,2}$/, ID_TOPIC = /^t\d{2}$/, ID_DIALOG = /^u\d{1,2}d\d{1,2}$/;
function freshState() {
  return {
    app: APP_ID, schema: SCHEMA, created: Date.now(), updated: Date.now(),
    profile: { name: '', age: null, interests: INTERESTS.map(i => i.id), dailyMin: 10, onboarded: false, start: 'zero' },
    settings: { theme: 'auto', font: 1, rate: 0.85, showTr: true, voiceURI: '', online: false, pace: 'auto', setupSeen: false, accent: 'es', recVoice: true, audioSeen: false, cloudAsked: false },
    progress: { lessons: {}, topics: {}, dialogs: {}, banks: {} },
    mine: {}, custom: [], srs: {}, stats: { days: {}, recent: [], total: { n: 0, ok: 0 } }, hw: [], questions: [], lastBackup: 0, lastSync: 0, syncFrom: ''
  };
}
/* user-added phrases (own or from a pack): stored as text only, transliteration computed here */
const cleanTxt = (x, n) => typeof x === 'string' ? x.replace(/[<>\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, n) : '';
function hash8(str) { let h1 = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h1 ^= str.charCodeAt(i); h1 = Math.imul(h1, 0x01000193) >>> 0; } return h1.toString(16).padStart(8, '0'); }
const mineId = (es, he) => 'm' + hash8(flatEs(es) + '|' + he);
function validPhrase(es, he) {
  if (!/[a-záéíóúüñ]/i.test(es) || !/[\u0590-\u05FF]/.test(he)) return false;
  if (/[^A-Za-záéíóúüñÁÉÍÓÚÜÑ0-9\s¿?¡!,.;:'"“”()«»…—–\-]/.test(es)) return false;
  return true;
}
function registerMine(id, m) { ITEMS[id] = { id, es: m.es, he: m.he, tip: m.tip || undefined, mine: true }; }
const looksPersonal = s => /\d{4,}|@|https?:|www\.|\.com\b/i.test(s || '');
function sanitize(o) {
  if (!o || typeof o !== 'object') throw new Error('הקובץ אינו תקין');
  if (o.app !== APP_ID) throw new Error('הקובץ אינו גיבוי של האפליקציה הזאת');
  if (!(o.schema >= 1 && o.schema <= SCHEMA)) throw new Error('גרסת קובץ לא נתמכת');
  const s = freshState();
  const str = (x, n = 60) => typeof x === 'string' ? x.slice(0, n) : '';
  const num = (x, a, b, d) => Number.isFinite(x) ? clamp(x, a, b) : d;
  const P = o.profile || {}, T = o.settings || {};
  s.created = num(o.created, 0, 4e12, Date.now());
  s.profile.name = looksPersonal(P.name) ? '' : str(P.name, 30).replace(/[<>&"]/g, '');
  s.profile.age = P.age == null ? null : num(P.age, 5, 120, null);
  /* every topic is relevant: interests are no longer asked, all are included */
  s.profile.interests = INTERESTS.map(i => i.id);
  s.profile.dailyMin = [5, 10, 15, 20, 30].includes(P.dailyMin) ? P.dailyMin : 10;
  s.profile.onboarded = !!P.onboarded;
  s.profile.start = ['zero', 'some', 'more'].includes(P.start) ? P.start : 'zero';
  s.settings.theme = ['auto', 'light', 'dark'].includes(T.theme) ? T.theme : 'auto';
  s.settings.font = num(T.font, 0.85, 1.6, 1);
  s.settings.rate = num(T.rate, 0.4, 1.2, 0.85);
  s.settings.showTr = T.showTr !== false;
  s.settings.voiceURI = str(T.voiceURI, 200);
  s.settings.online = !!T.online;
  s.settings.setupSeen = !!T.setupSeen;
  s.settings.accent = T.accent === 'latam' ? 'latam' : 'es';
  s.settings.recVoice = T.recVoice !== false;
  s.settings.audioSeen = !!T.audioSeen;
  s.settings.cloudAsked = !!T.cloudAsked;
  s.settings.pace = ['auto', 'slow', 'normal', 'fast'].includes(T.pace) ? T.pace : 'auto';
  const MI = o.mine && typeof o.mine === 'object' ? o.mine : {};
  for (const id of Object.keys(MI).slice(0, 3000)) {
    const v = MI[id] || {}, es = cleanTxt(v.es, 130), he = cleanTxt(v.he, 170), tip = cleanTxt(v.tip, 240);
    if (!ID_MINE.test(id) || !validPhrase(es, he) || looksPersonal(es)) continue;
    const nid = mineId(es, he);
    s.mine[nid] = { es, he, tip, src: v.src === 'pack' ? 'pack' : 'me', t: num(v.t, 0, 4e12, 0) };
    registerMine(nid, s.mine[nid]);
  }
  const okItem = id => ID_ITEM.test(id) && !!ITEMS[id] && (!ID_MINE.test(id) || !!s.mine[id]);
  const icon = x => typeof x === 'string' && /^\p{Extended_Pictographic}/u.test(x) ? [...x].slice(0, 2).join('') : '⭐';
  s.custom = (Array.isArray(o.custom) ? o.custom : []).slice(0, 60).map(c => ({
    id: ID_CUSTOM.test(c && c.id) ? c.id : 'c' + hash8(String(Math.random())).slice(0, 6), title: cleanTxt(c && c.title, 40) || 'נושא שלי', icon: icon(c && c.icon),
    items: [...new Set((Array.isArray(c && c.items) ? c.items : []).filter(okItem))].slice(0, 120), created: num(c && c.created, 0, 4e12, 0), src: c && (c.src === 'pack' || c.src === 'ai') ? c.src : 'me'
  })).filter(c => c.items.length > 0);
  { const seenC = new Set(); s.custom = s.custom.filter(c => !seenC.has(c.id) && seenC.add(c.id)); }
  const PR = o.progress || {};
  for (const [grp, re] of [['lessons', ID_LESSON], ['topics', ID_TOPIC], ['dialogs', ID_DIALOG], ['banks', /^(b\d{2}|c[0-9a-z]{4,12})$/]]) {
    const src = PR[grp] || {};
    for (const id of Object.keys(src).slice(0, 500)) {
      if (!re.test(id)) continue;
      const v = src[id] || {};
      s.progress[grp][id] = {
        done: !!v.done, steps: num(v.steps, 0, 99, 0), best: num(v.best, 0, 100, 0), tries: num(v.tries, 0, 9999, 0), last: num(v.last, 0, 4e12, 0),
        core: !!v.core, extra: !!v.extra, explain: num(v.explain, 0, 99, 0), simplify: num(v.simplify, 0, 99, 0), known: !!v.known
      };
    }
  }
  const SR = o.srs || {};
  for (const id of Object.keys(SR).slice(0, 5000)) {
    if (!okItem(id)) continue;
    const v = SR[id] || {};
    s.srs[id] = { b: num(v.b, 0, 7, 0), d: num(v.d, 0, 4e12, 0), r: num(v.r, 0, 99999, 0), l: num(v.l, 0, 99999, 0), n: num(v.n, 0, 99999, 0), ok: num(v.ok, 0, 99999, 0), t: num(v.t, 0, 4e12, 0), p: num(v.p, 0, 100, 0) };
  }
  const ST = o.stats || {};
  for (const k of Object.keys(ST.days || {}).slice(-400)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
    const v = ST.days[k] || {};
    s.stats.days[k] = { n: num(v.n, 0, 99999, 0), ok: num(v.ok, 0, 99999, 0) };
  }
  s.stats.recent = Array.isArray(ST.recent) ? ST.recent.slice(-40).map(x => x ? 1 : 0) : [];
  s.stats.total = { n: num((ST.total || {}).n, 0, 1e7, 0), ok: num((ST.total || {}).ok, 0, 1e7, 0) };
  s.hw = (Array.isArray(o.hw) ? o.hw : []).slice(-200).filter(x => x && ID_HWSRC.test(x.lesson)).map(x => ({
    id: str(x.id, 40).replace(/[^\w-]/g, ''), lesson: x.lesson, created: num(x.created, 0, 4e12, 0), done: !!x.done,
    tasks: (Array.isArray(x.tasks) ? x.tasks : []).slice(0, 8).map(t => ({
      k: ['speak', 'quiz', 'mission'].includes(t.k) ? t.k : 'mission', t: str(t.t, 300), done: !!t.done,
      items: (Array.isArray(t.items) ? t.items : []).filter(okItem).slice(0, 12)
    }))
  }));
  s.questions = (Array.isArray(o.questions) ? o.questions : []).slice(-100).map(q => ({ q: str(q.q, 200).replace(/[<>]/g, ''), ts: num(q.ts, 0, 4e12, 0) })).filter(q => q.q);
  s.lastBackup = num(o.lastBackup, 0, 4e12, 0);
  s.lastSync = num(o.lastSync, 0, 4e12, 0);
  s.syncFrom = o.syncFrom === 'טלפון' || o.syncFrom === 'מחשב' ? o.syncFrom : '';
  s.updated = num(o.updated, 0, 4e12, 0);
  return s;
}
let storageOK = true, S;
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return sanitize(JSON.parse(raw));
  } catch (e) { /* corrupted or blocked: start fresh */ }
  return freshState();
}
let saveTimer = 0;
function save(now) {
  S.updated = Date.now();
  const w = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); storageOK = true; } catch (e) { storageOK = false; showBanner(); } };
  if (now) { clearTimeout(saveTimer); w(); } else { clearTimeout(saveTimer); saveTimer = setTimeout(w, 150); }
  if (window.__cloudChanged) window.__cloudChanged();
}
window.addEventListener('pagehide', () => save(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
function showBanner() {
  const b = $('#banner');
  b.hidden = false;
  b.textContent = 'שים לב: הדפדפן לא מאפשר לשמור נתונים (אולי חלון גלישה בסתר). ההתקדמות לא תישמר. פתח את הקובץ בחלון רגיל של כרום.';
}

/* ===== toast & modal ===== */
let toastT = 0;
function toast(msg, ms = 2800) {
  const t = $('#toast');
  t.replaceChildren(h('div', { text: msg }));
  clearTimeout(toastT);
  toastT = setTimeout(() => t.replaceChildren(), ms);
}
function modal({ title, body, actions, onCancel }) {
  const m = $('#modal');
  const close = () => { m.hidden = true; m.replaceChildren(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') { close(); onCancel && onCancel(); } };
  document.addEventListener('keydown', onKey);
  const card = h('div', { class: 'card stack', role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'חלון' },
    title && h('h2', { text: title }), body,
    h('div', { class: 'row' }, (actions || [{ label: 'סגור' }]).map(a => h('button', {
      class: 'btn ' + (a.kind || 'sec'), text: a.label, onclick: () => { close(); a.fn && a.fn(); }
    }))));
  m.replaceChildren(card); m.hidden = false;
  const f = card.querySelector('button'); f && f.focus();
  return close;
}
const confirmBox = (msg, okLabel = 'אישור', kind = 'btn') => new Promise(res => {
  modal({ body: h('p', { text: msg }), onCancel: () => res(false), actions: [{ label: 'ביטול', fn: () => res(false) }, { label: okLabel, kind: kind === 'danger' ? 'danger' : '', fn: () => res(true) }] });
});

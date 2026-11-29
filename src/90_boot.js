/* ===== router & boot ===== */
const ROUTES = { home: vHome, lessons: vLessons, lesson: vLesson, practice: vPractice, topics: vTopics, topic: vTopic, driver: vDriver, dialogs: vDialogs, guide: vGuide, ask: vAsk, homework: vHomework, progress: vProgress, settings: vSettings, more: vMore, words: vWords, bank: vBank, mine: vMine, minet: vMineTopic, mineedit: vMineEdit, audio: vAudio, check: vCheck, setup: vSetup, translate: vTranslate, numbers: vNumbers, sync: vSync, aitopic: vAiTopic, chat: vChat, music: vMusic, interp: vInterp, live: vLive, welcome: () => { OB.step = 0; vOnboard(); } };
const NAV = [['home', '🏠', 'בית'], ['lessons', '📚', 'שיעורים'], ['practice', '🎯', 'תרגול'], ['topics', '📍', 'נושאים'], ['more', '☰', 'עוד']];
function drawNav(cur) {
  const nav = $('#nav'); nav.hidden = false;
  const active = { home: 'home', lessons: 'lessons', lesson: 'lessons', practice: 'practice', dialogs: 'practice', chat: 'practice', music: 'practice', interp: 'more', live: 'more', topics: 'topics', topic: 'topics', words: 'lessons', bank: 'lessons', audio: 'practice' }[cur] || 'more';
  nav.replaceChildren(...NAV.map(([k, ic, lb]) => h('button', { class: 'nav-item', 'aria-current': k === active ? 'page' : null, onclick: () => go('/' + k) }, h('span', { class: 'ic', text: ic }), h('span', { text: lb }))));
}
function route() {
  abortRun();
  $$('.confetti').forEach(c => c.remove());
  const parts = (location.hash.slice(1) || '/home').split('/').filter(Boolean), name = parts[0] || 'home', arg = parts[1];
  if (!S.profile.onboarded && name !== 'welcome') { location.hash = '/welcome'; return; }
  const fn = ROUTES[name] || vHome;
  if (name === 'welcome') $('#nav').hidden = true; else drawNav(name);
  try { fn(arg); } catch (e) { console.error(e); toast('משהו השתבש. חוזרים לבית.'); if (name !== 'home') location.hash = '/home'; }
}
window.addEventListener('hashchange', route);
window.addEventListener('error', e => { console.error('app error', e.message); });
window.addEventListener('unhandledrejection', e => { console.error('app rejection', e.reason && e.reason.message); });
(function boot() {
  S = load(); applyTheme();
  if (!storageOK) showBanner();
  try { localStorage.getItem(KEY); } catch (e) { storageOK = false; showBanner(); }
  ASR.check().catch(() => { ASR.status = 'unsupported'; });
  /* probe for recorded audio only when the installer said it exists (avoids a harmless 'file not found' line otherwise) */
  if (/[?&]audio=1/.test(location.search) || S.settings.audioSeen) AUDIO.probe().then(ok => { if (ok !== S.settings.audioSeen) { S.settings.audioSeen = ok; save(); } if (ok && !RUN.reject && ['home', 'setup', 'check', 'settings'].includes((location.hash.split('/')[1] || 'home'))) route(); });
  route();
  CLOUD.start();
  /* hosted computer version: works offline too, and can be installed as a desktop app */
  if (!PLATFORM.android && location.protocol === 'https:' && 'serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => { /* ignore */ });
})();
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__install = e; if ((location.hash.split('/')[1] || 'home') === 'home' && !RUN.reject) route(); });

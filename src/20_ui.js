/* ===== UI components ===== */
const app = () => $('#app');
function mount(...nodes) { const a = app(); a.replaceChildren(...nodes.flat()); a.classList.remove('fade'); void a.offsetWidth; a.classList.add('fade'); window.scrollTo(0, 0); }

/* Spanish text + transliteration (stressed syllable highlighted) */
function trLine(x, small) {
  if (!S.settings.showTr) return null;
  const ws = words(x);
  const line = h('div', { class: 'tr' + (small ? ' small' : ''), 'aria-hidden': 'true' });
  ws.forEach(w => {
    const wd = h('span', { class: 'w' });
    w.s.forEach((sy, i) => {
      if (i) wd.append(h('span', { class: 'dot', text: '·' }));
      wd.append(h('span', { class: 'sy' + (i === w.st ? ' st' : ''), text: sy }));
    });
    line.append(wd);
  });
  return line;
}
/* Spanish text where every word can be tapped to hear it alone, slowly */
function esText(x, cls = 'big-es') {
  const sp = h('span', { class: 'es', lang: 'es' });
  String(x.es).split(/(\s+)/).forEach(part => {
    if (!part) return;
    if (/^\s+$/.test(part)) { sp.append(part); return; }
    const say = part.replace(/[¿?¡!,.;:"“”()«»…—–]/g, '');
    sp.append(say ? h('span', { class: 'wt', text: part, title: 'לחץ כדי לשמוע רק את המילה', onclick: e => { e.stopPropagation(); TTS.speak(say, { slow: true }); } }) : part);
  });
  return h('div', { class: cls }, sp);
}
function playBtns(text) {
  const r = h('div', { class: 'row' },
    h('button', { class: 'btn iconbtn', 'aria-label': 'שמע', title: 'שמע', text: '🔊', onclick: () => TTS.speak(text) }),
    h('button', { class: 'btn sec iconbtn', 'aria-label': 'שמע לאט', title: 'שמע לאט', text: '🐢', onclick: () => TTS.speak(text, { slow: true }) }));
  r.style.justifyContent = 'center';
  return r;
}
const slowBtn = (text, cls = 'btn iconbtn sm sec') => h('button', { class: cls, 'aria-label': 'שמע לאט', title: 'שמע לאט', text: '🐢', onclick: e => { e.stopPropagation(); TTS.speak(text, { slow: true }); } });
const appLogo = size => { const l = document.querySelector('link[rel=icon]'); const i = h('img', { src: l ? l.href : '', alt: 'Español para Papá', class: 'logo' }); i.style.width = i.style.height = size + 'px'; return i; };
function centerRow(...k) { const r = h('div', { class: 'row' }, ...k); r.style.justifyContent = 'center'; return r; }
function ring(pct, label) { const r = h('div', { class: 'ring', role: 'img', 'aria-label': (label || '') + ' ' + Math.round(pct) + '%' }, h('span', { text: Math.round(pct) + '%' })); r.style.setProperty('--p', clamp(pct, 0, 100)); return r; }
function bar(pct, thin) { const i = h('i'); i.style.width = clamp(pct, 0, 100) + '%'; return h('div', { class: 'bar' + (thin ? ' thin' : ''), role: 'progressbar', 'aria-valuenow': Math.round(pct), 'aria-valuemin': 0, 'aria-valuemax': 100 }, i); }
function topbar(title, back) {
  return h('div', { class: 'topbar' },
    back !== false && h('button', { class: 'btn back iconbtn sec', 'aria-label': 'חזרה', text: '→', onclick: () => (typeof back === 'function' ? back() : history.back()) }),
    h('h2', { text: title }));
}
function itemCard(it, { compact } = {}) {
  return h('div', { class: 'card stage' },
    esText(it), trLine(it), h('div', { class: 'meaning', text: it.he }),
    it.tip && h('div', { class: 'tip', text: '💡 ' + it.tip }),
    h('div', { style: null }, playBtns(it.es)),
    it.es.includes(' ') && h('div', { class: 'hint', text: 'לחיצה על מילה בודדת משמיעה רק אותה, לאט.' }));
}
function sw(on, onchange, label) {
  const b = h('button', { class: 'switch', role: 'switch', 'aria-checked': String(!!on), 'aria-label': label || '', onclick: () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); onchange(v); } });
  return b;
}
function toggleRow(label, on, onchange, hint) {
  return h('div', { class: 'toggle' }, h('div', null, h('div', { text: label }), hint && h('div', { class: 'hint', text: hint })), sw(on, onchange, label));
}
function applyTheme() {
  const r = document.documentElement;
  r.dataset.theme = S.settings.theme;
  r.style.setProperty('--fs', S.settings.font);
}

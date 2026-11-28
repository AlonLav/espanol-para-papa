/* ===== 🎵 songs: short original learning songs sung line by line over a soft beat, plus one traditional Mexican song (1882, public domain),
   and a list of artists to look up. The beat is generated here (Web Audio); no music files, nothing downloaded. ===== */
const SONGS = [
  { id: 's1', ic: '👋', t: 'שלום, ברוכים הבאים', d: 'ברכות וקבלת פנים', bpm: 96, key: 0, lines: [
    ['¡Hola, hola, bienvenidos!', 'שלום, שלום, ברוכים הבאים!'], ['Bienvenidos a Jerusalén.', 'ברוכים הבאים לירושלים.'],
    ['¿Cómo están? ¿Qué tal el viaje?', 'מה שלומכם? איך הייתה הנסיעה?'], ['Yo soy su guía, ¡vamos ya!', 'אני המדריך שלכם, יוצאים לדרך!'],
    ['¡Hola, hola, buenos días!', 'שלום, שלום, בוקר טוב!'], ['Hoy hace sol en Jerusalén.', 'היום שמש בירושלים.']] },
  { id: 's2', ic: '🔢', t: 'המספרים במונית', d: 'אחת עד עשר', bpm: 104, key: 2, lines: [
    ['Uno, dos, tres, ¡vamos al hotel!', 'אחת, שתיים, שלוש, נוסעים למלון!'], ['Cuatro, cinco, seis, ¡qué bonito es!', 'ארבע, חמש, שש, כמה שזה יפה!'],
    ['Siete, ocho, nueve, la ciudad se mueve.', 'שבע, שמונה, תשע, העיר זזה.'], ['¡Y diez, y diez, llegamos otra vez!', 'ועשר, ועשר, הגענו שוב!']] },
  { id: 's3', ic: '🚕', t: 'במונית שלי', d: 'הוראות בנסיעה', bpm: 100, key: 5, lines: [
    ['Suban, suban, por favor.', 'עלו, עלו, בבקשה.'], ['Pónganse el cinturón.', 'חגרו את חגורת הבטיחות.'],
    ['Vamos a la Ciudad Vieja,', 'נוסעים לעיר העתיקה,'], ['con música y con sol.', 'עם מוזיקה ועם שמש.'],
    ['A la derecha, a la izquierda,', 'ימינה, שמאלה,'], ['todo recto, ¡ya llegamos!', 'ישר ישר, כבר הגענו!']] },
  { id: 's4', ic: '📅', t: 'ימי השבוע', d: 'מיום שני עד ראשון', bpm: 92, key: 7, lines: [
    ['Lunes, martes, miércoles,', 'שני, שלישי, רביעי,'], ['jueves y viernes también.', 'חמישי וגם שישי.'],
    ['El viernes por la tarde', 'ביום שישי אחר הצהריים'], ['empieza el Shabat.', 'מתחילה השבת.'],
    ['Sábado descanso,', 'בשבת אני נח,'], ['domingo a trabajar.', 'ביום ראשון לעבודה.']] },
  { id: 's5', ic: '🤝', t: 'תודה ולהתראות', d: 'פרידה מהאורחים', bpm: 88, key: 3, lines: [
    ['Muchas gracias, buen viaje.', 'תודה רבה, נסיעה טובה.'], ['Fue un placer, amigos.', 'היה לי לעונג, חברים.'],
    ['Hasta luego, hasta pronto,', 'להתראות, נתראה בקרוב,'], ['¡vuelvan pronto a Israel!', 'תחזרו בקרוב לישראל!']] },
  { id: 's6', ic: '🌹', t: 'סיאליטו לינדו: שיר עם מקסיקני', d: 'שיר מסורתי מ-1882, שכל דובר ספרדית מכיר', bpm: 84, key: 0, folk: true, lines: [
    ['De la Sierra Morena, cielito lindo,', 'מהרי סיירה מורנה, שמיים יפים שלי,'], ['vienen bajando', 'יורדים להם'],
    ['un par de ojitos negros, cielito lindo,', 'זוג עיניים שחורות, שמיים יפים שלי,'], ['de contrabando.', 'בהברחה (בסתר).'],
    ['¡Ay, ay, ay, ay! Canta y no llores,', 'אי, אי, אי, אי! שיר ואל תבכה,'], ['porque cantando se alegran,', 'כי כששרים, שמחים'],
    ['cielito lindo, los corazones.', 'שמיים יפים שלי, הלבבות.']] }
];
const ARTISTS = [
  ['Julio Iglesias', 'בלדות איטיות וברורות, ספרד'], ['Pablo Alborán', 'פופ רך עם מילים ברורות, ספרד'], ['Alejandro Sanz', 'פופ ספרדי אהוב'],
  ['Juanes', 'פופ-רוק מקולומביה'], ['Jesse & Joy', 'פופ מקסיקני נעים'], ['Buena Vista Social Club', 'מוזיקה קובנית קלאסית'],
  ['Gipsy Kings', 'רומבה פלמנקו שמחה'], ['Natalia Lafourcade', 'שירים מקסיקניים עדינים']
];
const BEAT = {
  ctx: null, timer: 0, on: false,
  start(bpm, key) {
    try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = this.ctx; if (c.state === 'suspended') c.resume();
    this.stop(); this.on = true;
    const beat = 60 / bpm, root = 220 * Math.pow(2, (key || 0) / 12);
    /* a gentle I–V–vi–IV loop: soft pad chords + a light tap on every beat */
    const prog = [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]];
    let bar = 0, t0 = c.currentTime + 0.05;
    const note = (f, at, dur, vol, type) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(g); g.connect(c.destination); o.start(at); o.stop(at + dur + 0.05); };
    const schedule = () => {
      if (!this.on) return;
      while (t0 < c.currentTime + 1.5) {
        const ch = prog[bar % 4];
        ch.forEach(s => note(root * Math.pow(2, s / 12), t0, beat * 4 * 0.95, 0.025, 'sine'));
        note(root / 2 * Math.pow(2, ch[0] / 12), t0, beat * 1.6, 0.05, 'triangle');
        for (let b = 0; b < 4; b++) note(b % 2 ? 1400 : 900, t0 + b * beat, 0.05, b % 2 ? 0.012 : 0.02, 'square');
        t0 += beat * 4; bar++;
      }
      this.timer = setTimeout(schedule, 400);
    };
    schedule();
  },
  stop() { this.on = false; clearTimeout(this.timer); if (this.ctx) { try { this.ctx.suspend(); } catch (e) { /* ignore */ } } }
};
const SING = { run: 0 };
function vMusic(id) {
  if (id && SONGS.find(s => s.id === id)) return vSong(SONGS.find(s => s.id === id));
  BEAT.stop();
  mount(topbar('🎵 שירים ומוזיקה', () => go('/home')), h('div', { class: 'stack' },
    h('div', { class: 'card tint stack' }, h('b', { text: 'לומדים עם קצב' }), h('div', { class: 'small', text: 'שירים קצרים שנכתבו במיוחד בשבילך, עם מילים שימושיות. שומעים שורה, ואז תורך לשיר או לומר אותה. מוזיקה וחזרה עוזרות למילים להיכנס לזיכרון.' })),
    h('div', { class: 'grid g2' }, ...SONGS.map(s => h('button', { class: 'tile', onclick: () => go('/music/' + s.id) }, h('div', { class: 'ic', text: s.ic }), h('b', { text: s.t }), h('div', { class: 'sub', text: s.d + ' · ' + s.lines.length + ' שורות' })))),
    h('div', { class: 'card stack' }, h('h3', { text: '🎧 מוזיקה בספרדית להאזנה' }),
      h('div', { class: 'small muted', text: 'האזנה לשירים אמיתיים מרגילה את האוזן. התחל באמנים עם שירה איטית וברורה. הכפתור פותח חיפוש ביוטיוב.' }),
      h('div', { class: 'list' }, ...ARTISTS.map(([n, d]) => h('div', { class: 'li' }, h('div', { class: 'grow' }, h('b', { text: n, lang: 'es', dir: 'ltr' }), h('div', { class: 'small muted', text: d })),
        h('button', { class: 'btn sec sm', text: '▶️ ביוטיוב', onclick: () => openExternal('https://www.youtube.com/results?search_query=' + encodeURIComponent(n)) })))))));
}
function vSong(s) {
  const at = location.hash, run = ++SING.run;
  let mode = 'sing', cur = -1, playing = false;
  const alive = () => SING.run === run && location.hash === at;
  const play = async () => {
    if (playing) { stop(); return; }
    playing = true; BEAT.start(s.bpm, s.key); draw();
    for (let i = 0; i < s.lines.length && playing && alive(); i++) {
      cur = i; draw();
      await TTS.speak(s.lines[i][0], { slow: S.settings.rate > 0.8 ? false : true });
      if (!playing || !alive()) break;
      if (mode === 'sing') { draw('turn'); await new Promise(r => setTimeout(r, Math.max(2200, s.lines[i][0].length * 110))); }
      else await new Promise(r => setTimeout(r, 500));
    }
    if (alive() && playing) { bumpDay(); toast('🎉 יופי! עוד פעם אחת, והמילים כבר יישבו בראש.'); }
    stop();
  };
  const stop = () => { playing = false; cur = -1; BEAT.stop(); TTS.stop(); if (alive()) draw(); };
  function draw(turn) {
    if (!alive()) { BEAT.stop(); return; }
    mount(topbar(s.ic + ' ' + s.t, () => { stop(); go('/music'); }), h('div', { class: 'stack' },
      s.folk && h('div', { class: 'small muted', text: 'שיר עם מקסיקני מסורתי שנכתב ב-1882. "Cielito lindo" הוא כינוי חיבה, בערך "אהובה שלי".' }),
      h('div', { class: 'chips', id: 'smode' }, ...[['sing', '🎤 שומעים ואז אני'], ['listen', '🎧 רק להאזין']].map(([k, l]) => h('button', { class: 'chip', 'aria-pressed': String(mode === k), text: l, onclick: () => { mode = k; draw(); } }))),
      h('button', { class: 'btn big block', text: playing ? '⏹️ עצור' : '▶️ נגן את השיר', onclick: play }),
      h('div', { class: 'card stack song' }, ...s.lines.map(([es, he], i) => h('div', { class: 'sl' + (i === cur ? ' now' : ''), onclick: () => { if (!playing) TTS.speak(es); } },
        esText({ es }, 'es-line'), trLine({ es }, true), h('div', { class: 'small muted', text: he }),
        i === cur && turn && h('div', { class: 'tag warm', text: '🎤 תורך! שיר או אמור את השורה' })))),
      h('div', { class: 'small muted center', text: 'לחיצה על שורה (כשהשיר לא מתנגן) משמיעה אותה. לחיצה על מילה משמיעה אותה לאט.' })));
    const m = $('#smode'); if (m) m.style.justifyContent = 'center';
    const n = $('.sl.now'); if (n) n.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  draw();
}
window.addEventListener('hashchange', () => { if (!/^#\/music\/s/.test(location.hash)) { SING.run++; BEAT.stop(); } });
function openExternal(url) {
  if (!/^https:\/\/(www\.)?youtube\.com\//.test(url)) return;
  if (PLATFORM.android) { try { window.AndroidBridge.openUrl(url); } catch (e) { toast('לא הצלחתי לפתוח את יוטיוב.'); } return; }
  window.open(url, '_blank', 'noopener,noreferrer');
}

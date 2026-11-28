/* ===== Hebrew transliteration of Spanish (port of build/eslib.py, used for user-added phrases and packs) ===== */
const TR = (() => {
  const ACC = { 'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ú': 'u' };
  const CLUSTERS = new Set(['pl', 'pr', 'bl', 'br', 'fl', 'fr', 'cl', 'cr', 'kl', 'kr', 'gl', 'gr', 'tr', 'dr']);
  const PATACH = 'ַ', SEGOL = 'ֶ', HIRIQ = 'ִ', SHVA = 'ְ', DAGESH = 'ּ', GERESH = '׳';
  const HOLAM_VAV = 'וֹ', SHURUK = 'וּ';
  const PUNCT = /[¿?¡!,.;:"“”()«»…—–]/g;
  const clean = w => w.toLowerCase().replace(PUNCT, '');
  function tokenize(w) {
    const units = []; let i = 0; const n = w.length;
    while (i < n) {
      const c = w[i], nxt = i + 1 < n ? w[i + 1] : '';
      if ('aeiouáéíóúü'.includes(c)) { units.push({ k: 'V', s: c, v: ACC[c] || (c === 'ü' ? 'u' : c), acc: c in ACC }); i++; }
      else if (c === 'y') { if (i === n - 1) units.push({ k: 'V', s: 'y', v: 'i', acc: false }); else units.push({ k: 'C', s: 'y', h: ['', 'י', ''] }); i++; }
      else if (c === 'c' && nxt === 'h') { units.push({ k: 'C', s: 'ch', h: ['', 'צ', GERESH] }); i += 2; }
      else if (c === 'l' && nxt === 'l') { units.push({ k: 'C', s: 'll', h: ['', 'י', ''] }); i += 2; }
      else if (c === 'r' && nxt === 'r') { units.push({ k: 'C', s: 'rr', h: ['ר', 'ר', ''] }); i += 2; }
      else if (c === 'q' && nxt === 'u') { units.push({ k: 'C', s: 'qu', h: ['', 'ק', ''] }); i += 2; }
      else if (c === 'g' && nxt === 'u' && i + 2 < n && 'eiéí'.includes(w[i + 2])) { units.push({ k: 'C', s: 'gu', h: ['', 'ג', ''] }); i += 2; }
      else if (/[a-zñ]/.test(c)) {
        const soft = 'eiéí'.includes(nxt) && nxt !== '';
        let h = ['', '?', ''];
        switch (c) {
          case 'b': case 'v': h = ['', 'ב', '']; break;
          case 'c': h = ['', soft ? 'ס' : 'ק', '']; break;
          case 'd': h = ['', 'ד', '']; break;
          case 'f': h = ['', 'פ', '']; break;
          case 'g': h = ['', soft ? 'ח' : 'ג', '']; break;
          case 'h': h = null; break;
          case 'j': h = ['', 'ח', '']; break;
          case 'k': h = ['', 'ק', '']; break;
          case 'l': h = ['', 'ל', '']; break;
          case 'm': h = ['', 'מ', '']; break;
          case 'n': h = ['', 'נ', '']; break;
          case 'ñ': h = ['נ' + SHVA, 'י', '']; break;
          case 'p': h = ['', 'פ' + DAGESH, '']; break;
          case 'r': h = (i === 0 || 'nls'.includes(w[i - 1])) ? ['ר', 'ר', ''] : ['', 'ר', '']; break;
          case 's': h = ['', 'ס', '']; break;
          case 't': h = ['', 'ט', '']; break;
          case 'w': h = ['', 'ו', '']; break;
          case 'x': h = ['ק', 'ס', '']; break;
          case 'z': h = ['', 'ס', '']; break;
        }
        units.push({ k: 'C', s: c, h }); i++;
      } else i++;
    }
    return units;
  }
  const canJoin = (a, b) => (('iu'.includes(a.v)) && !a.acc) || (('iu'.includes(b.v)) && !b.acc);
  function syllabify(units) {
    const groups = []; let i = 0; const n = units.length;
    while (i < n) {
      if (units[i].k === 'V') { let j = i + 1; while (j < n && units[j].k === 'V' && canJoin(units[j - 1], units[j])) j++; groups.push([i, j]); i = j; }
      else i++;
    }
    if (!groups.length) return [{ on: units.slice(), nuc: [], coda: [] }];
    const syls = groups.map(([a, b]) => {
      const vs = units.slice(a, b);
      let nidx = vs.findIndex(v => 'aeo'.includes(v.v)); if (nidx < 0) nidx = vs.length - 1;
      return { on: [], nuc: vs.map((v, k) => [k === nidx ? 'nuc' : k < nidx ? 'on' : 'off', v]), coda: [] };
    });
    syls[0].on = units.slice(0, groups[0][0]);
    for (let g = 0; g < groups.length - 1; g++) {
      const cons = units.slice(groups[g][1], groups[g + 1][0]), L = cons.length, nm = cons.map(c => c.s);
      let coda, onset;
      if (L === 0) { coda = []; onset = []; }
      else if (L === 1) { coda = []; onset = cons; }
      else if (L === 2) { if (CLUSTERS.has(nm[0] + nm[1])) { coda = []; onset = cons; } else { coda = cons.slice(0, 1); onset = cons.slice(1); } }
      else if (L === 3) { if (CLUSTERS.has(nm[1] + nm[2])) { coda = cons.slice(0, 1); onset = cons.slice(1); } else { coda = cons.slice(0, 2); onset = cons.slice(2); } }
      else { if (CLUSTERS.has(nm[L - 2] + nm[L - 1])) { coda = cons.slice(0, -2); onset = cons.slice(-2); } else { coda = cons.slice(0, -1); onset = cons.slice(-1); } }
      syls[g].coda = coda; syls[g + 1].on = onset;
    }
    syls[syls.length - 1].coda = units.slice(groups[groups.length - 1][1]);
    return syls;
  }
  function stressIndex(w, syls) {
    const n = syls.length; if (n <= 1) return -1;
    for (let k = 0; k < n; k++) for (const [, v] of syls[k].nuc) if (v.acc) return k;
    const last = w[w.length - 1];
    const light = last !== 'y' && 'aeiouns'.includes(last);
    return light ? n - 2 : n - 1;
  }
  function render(syl) {
    const onsetUnits = syl.on.filter(u => u.h != null);
    const glides = syl.nuc.filter(([r]) => r === 'on').map(([, v]) => v);
    const nucleus = (syl.nuc.find(([r]) => r === 'nuc') || [])[1] || null;
    const offs = syl.nuc.filter(([r]) => r === 'off').map(([, v]) => v);
    let onset = '', carrier = null;
    if (onsetUnits.length) {
      for (const u of onsetUnits.slice(0, -1)) onset += u.h[0] + u.h[1] + SHVA + u.h[2];
      carrier = onsetUnits[onsetUnits.length - 1].h;
      if (glides.length) { onset += glides[0].v === 'u' ? carrier[0] + carrier[1] + carrier[2] + SHURUK : carrier[0] + carrier[1] + SHVA + carrier[2]; carrier = null; }
    } else if (glides.length && glides[0].v === 'u') onset += 'א' + SHURUK;
    if (glides.length) carrier = ['', glides[0].v === 'i' ? 'י' : 'א', ''];
    if (carrier == null && nucleus && !glides.length) carrier = ['', 'א', ''];
    let body = '';
    if (nucleus) {
      const [pre, base, post] = carrier, v = nucleus.v;
      if (v === 'a') body = pre + base + PATACH + post;
      else if (v === 'e') body = pre + base + SEGOL + post;
      else if (v === 'i') body = pre + base + HIRIQ + post + 'י';
      else if (v === 'o') body = pre + base + post + HOLAM_VAV;
      else if (v === 'u') body = pre + base + post + SHURUK;
      for (const o of offs) body += o.v === 'i' ? 'י' : 'ו';
    } else if (carrier) body = carrier.join('');
    let coda = '';
    for (const u of syl.coda) {
      if (u.h == null) continue;
      if (u.s === 'x') coda += 'קס';
      else if (u.s === 'rr') coda += 'רר';
      else if (u.s === 'ñ') coda += 'ני';
      else if (u.s === 'ch') coda += 'צ' + GERESH;
      else coda += (u.s !== 'r' || !u.h[0]) ? u.h[0] + u.h[1] + u.h[2] : u.h[0] + u.h[1];
    }
    return (onset + body + coda).split(SHURUK + 'א' + HIRIQ + 'י').join(SHURUK + 'י');
  }
  const FINALS = { 'נ': 'ן', 'מ': 'ם', 'כ': 'ך', 'פ': 'ף', 'צ': 'ץ' };
  function finalForm(s) {
    if (!s) return s;
    const a = [...s];
    if (a[a.length - 1] === GERESH && a.length >= 2 && FINALS[a[a.length - 2]]) { a[a.length - 2] = FINALS[a[a.length - 2]]; return a.join(''); }
    if (FINALS[a[a.length - 1]]) a[a.length - 1] = FINALS[a[a.length - 1]];
    return a.join('');
  }
  function wordInfo(word) {
    const w = clean(word), syls = syllabify(tokenize(w)), st = stressIndex(w, syls);
    const hs = syls.map(render);
    if (hs.length) {
      hs[hs.length - 1] = finalForm(hs[hs.length - 1]);
      const last = syls[syls.length - 1], nuc = last.nuc.find(([r]) => r === 'nuc');
      if (nuc && 'ae'.includes(nuc[1].v) && !last.nuc.some(([r]) => r === 'off') && !last.coda.some(u => u.h != null)) hs[hs.length - 1] += 'ה';
    }
    return { s: hs, st };
  }
  const LEX = {};
  /* filled from the build's lexicon (same entries as eslib.LEX_RAW) */
  function setLex(raw) {
    for (const k in raw) {
      const sy = raw[k].split('·'); let st = -1;
      const s = sy.map((x, i) => { if (x.startsWith('ˈ')) { st = i; return x.slice(1); } return x; });
      LEX[k] = { s, st };
    }
  }
  const UNITS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
  const TENS = { 3: 'treinta', 4: 'cuarenta', 5: 'cincuenta', 6: 'sesenta', 7: 'setenta', 8: 'ochenta', 9: 'noventa' };
  const HUND = { 1: 'ciento', 2: 'doscientos', 3: 'trescientos', 4: 'cuatrocientos', 5: 'quinientos', 6: 'seiscientos', 7: 'setecientos', 8: 'ochocientos', 9: 'novecientos' };
  function numWords(n) {
    if (n < 30) return [UNITS[n]];
    if (n < 100) { const t = Math.floor(n / 10), u = n % 10; return [TENS[t]].concat(u ? ['y', UNITS[u]] : []); }
    if (n === 100) return ['cien'];
    if (n < 1000) { const hh = Math.floor(n / 100), r = n % 100; return [HUND[hh]].concat(r ? numWords(r) : []); }
    const th = Math.floor(n / 1000), r = n % 1000;
    return (th === 1 ? ['mil'] : numWords(th).concat(['mil'])).concat(r ? numWords(r) : []);
  }
  function romanToInt(s) {
    const v = { I: 1, V: 5, X: 10, L: 50, C: 100 }; let t = 0;
    for (let i = 0; i < s.length; i++) { const x = v[s[i]]; if (i + 1 < s.length && v[s[i + 1]] > x) t -= x; else t += x; }
    return t;
  }
  /* text -> compact words [[stressIdx, syl, syl...], ...] (same shape as the build output) */
  function compact(text) {
    const res = [];
    for (const w of String(text).trim().split(/\s+/)) {
      const raw = w.replace(/^[¿?¡!,.;:"“”()«»…—–]+|[¿?¡!,.;:"“”()«»…—–]+$/g, '');
      let toks;
      if (/^\d{1,4}$/.test(raw)) toks = numWords(parseInt(raw, 10));
      else if (/^[IVXLC]{1,6}$/.test(raw) && raw !== 'I') toks = numWords(romanToInt(raw));
      else toks = [raw];
      for (const t of toks) {
        const cw = clean(t);
        if (!/[a-záéíóúüñ]/.test(cw)) continue;
        for (let part of cw.replace(/’/g, "'").split('-')) {
          part = part.replace(/'/g, '');
          if (!part) continue;
          const d = LEX[part] || wordInfo(part);
          res.push([d.st, ...d.s]);
        }
      }
    }
    return res;
  }
  return { compact, setLex, wordInfo, numWords };
})();
TR.setLex(D.lex || {});

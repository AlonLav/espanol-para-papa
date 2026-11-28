import json, random
DECIDE = """
() => {
  const q = s => document.querySelector(s);
  const vis = e => e && e.offsetParent !== null && !e.disabled;
  const bt = t => [...document.querySelectorAll('button')].find(b => vis(b) && b.textContent.trim().startsWith(t));
  if (q('#modal:not([hidden]) button')) return {a:'modal'};
  const mt = [...document.querySelectorAll('.match .mt')].find(b => !b.disabled && b.dataset.side==='es');
  if (mt) return {a:'match', k: mt.dataset.k};
  if (q('.opts .opt[data-ok="1"]:not([disabled])')) return {a:'opt'};
  if (q('.answer')) {
    const done = [...document.querySelectorAll('.fb')].length > 0;
    if (!done) {
      const he = q('.meaning').textContent.trim();
      let es = null;
      const chips = [...document.querySelectorAll('.chips .wchip')].map(c => c.textContent);
      const fits = t => t.split(/\\s+/).every(w => chips.includes(w));
      for (const id in ITEMS) if (ITEMS[id].he === he && fits(ITEMS[id].es)) { es = ITEMS[id].es; break; }
      if (!es) for (const t of TOPICS) { for (const x of t.explain) if (x.he === he) es = x.es; }
      if (!es && window.COMBO_LAST) for (const x of window.COMBO_LAST) if (x.he === he) es = x.es;
      if (!es) for (const d of DIALOGS) for (const x of d.turns) if (x.he === he) es = x.es;
      return {a:'build', tokens: es ? es.split(/\\s+/) : null, he};
    }
  }
  if (bt('כמו המודל')) return {a:'text', t:'כמו המודל'};
  if (bt('ידעתי')) return {a:'text', t:'ידעתי'};
  if (bt('הצג תשובה')) return {a:'text', t:'הצג תשובה'};
  for (const t of ['הבנתי, הבא', 'הבנתי, נעבור', 'הבנתי, עכשיו', 'המשך', 'ממשיכים', 'דלג']) if (bt(t)) return {a:'text', t};
  return {a:'none'};
}
"""
def drive(pg, until_text=None, max_steps=600, wrong_every=0, log=None):
    steps = 0; counts = {}
    while steps < max_steps:
        steps += 1
        d = pg.evaluate(DECIDE)
        counts[d['a']] = counts.get(d['a'], 0) + 1
        a = d['a']
        if a == 'modal':
            pg.evaluate("() => { const m=document.querySelector('#modal'); const b=[...m.querySelectorAll('button')]; b[b.length-1].click(); }")
        elif a == 'match':
            pg.click('.match .mt[data-side="es"][data-k="%s"]' % d['k']); pg.click('.match .mt[data-side="he"][data-k="%s"]' % d['k']); pg.wait_for_timeout(30)
            if pg.locator('.match .mt:not([disabled])').count() == 0: pg.wait_for_timeout(800)
        elif a == 'opt':
            if wrong_every and steps % wrong_every == 0:
                pg.click('.opts .opt[data-ok="0"] >> nth=0')
            else:
                pg.click('.opts .opt[data-ok="1"]')
        elif a == 'build':
            toks = d['tokens']
            assert toks, 'no target for build: ' + d['he']
            for t in toks:
                pg.evaluate("t => { const c=[...document.querySelectorAll('.chips .wchip')].find(x=>!x.classList.contains('used') && x.textContent===t); c.click(); }", t)
            pg.click('text=בדוק')
        elif a == 'text':
            pg.evaluate("t => { const b=[...document.querySelectorAll('button')].find(b=>b.offsetParent!==null&&!b.disabled&&b.textContent.trim().startsWith(t)); b.click(); }", d['t'])
        else:
            if until_text and pg.locator(f'text={until_text}').count(): break
            pg.wait_for_timeout(120)
            d2 = pg.evaluate(DECIDE)
            if d2['a'] == 'none':
                break
        pg.wait_for_timeout(15)
    return counts, steps

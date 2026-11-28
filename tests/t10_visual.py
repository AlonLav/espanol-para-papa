from helpers import *
from driver import drive
import json
fails=[]
def check(name, cond, info=''):
    print(('PASS ' if cond else 'FAIL ') + name, '' if cond else info, flush=True)
    if not cond: fails.append(name)
CONTRAST = """
() => {
  const cs = getComputedStyle(document.documentElement);
  const v = k => cs.getPropertyValue(k).trim();
  const rgb = hex => { hex = hex.replace('#',''); return [0,2,4].map(i => parseInt(hex.slice(i,i+2),16)/255); };
  const L = c => { const a = rgb(c).map(x => x <= 0.03928 ? x/12.92 : Math.pow((x+0.055)/1.055, 2.4)); return 0.2126*a[0]+0.7152*a[1]+0.0722*a[2]; };
  const cr = (a,b) => { const x=L(a), y=L(b); return +( (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05) ).toFixed(2); };
  const pairs = [['--ink','--bg'],['--ink','--card'],['--muted','--card'],['--muted','--bg'],['--brand-d','--card'],['--brand-d','--brand-soft'],['--good','--good-soft'],['--bad','--bad-soft'],['--warn','--warn-soft'],['--accent','--accent-soft'],['--stress','--card'],['--ink','--warn-soft'],['--ink','--brand-soft']];
  const out = {}; for (const [a,b] of pairs) out[a+' on '+b] = cr(v(a), v(b));
  out['on-brand on --brand'] = cr(v('--on-brand'), v('--brand')); out['on-brand on --accent'] = cr(v('--on-brand'), v('--accent')); out['on-brand on --bad'] = cr(v('--on-brand'), v('--bad')); out['on-brand on --good'] = cr(v('--on-brand'), v('--good')); out['white on hero'] = cr('#ffffff', v('--hero-a'));
  return out;
}
"""
ROUTES = ['/home','/lessons','/lesson/u2l1','/practice','/topics','/topic/t01','/words','/bank/b20','/mine','/mineedit/new','/audio','/check','/driver','/dialogs','/guide','/ask','/homework','/progress','/settings','/more']
with sync_playwright() as p:
    for theme in ['light','dark']:
        for (w,hgt,tag) in [(1100,900,'desk'),(390,844,'mob')]:
            s = Session(p, width=w, height=hgt); pg = s.page; s.open()
            pg.evaluate("t => { S.profile.onboarded=true; S.profile.name='דוד'; S.settings.theme=t; save(true); applyTheme(); }", theme)
            if tag == 'desk':
                cr = pg.evaluate(CONTRAST)
                for k,v in cr.items():
                    need = 4.5 if k.startswith(('on-brand','white')) else 3.0 if False or 'stress' in k or 'good' in k or 'warn on' in k or 'accent on' in k or 'bad on' in k else 4.5
                    check(f'{theme} contrast {k} = {v} (>= {need})', v >= need, v)
            # some progress for realistic screens
            pg.evaluate("() => { for (const id of LESSONS[0].items) rec(id,2); for (const id of LESSONS[1].items.slice(0,3)) rec(id,0); lp('u0l1').done=true; lp('u0l1').best=90; save(true); }")
            over = []
            for r in ROUTES:
                pg.evaluate("r => go(r)", r); pg.wait_for_timeout(250)
                ov = pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
                if ov > 1: over.append((r, ov))
                if r in ('/home','/words','/mineedit/new','/check','/practice','/bank/b20') : s.shot(f'v_{theme}_{tag}_{r.strip("/").replace("/","_")}')
            check(f'{theme} {tag}: no horizontal overflow', not over, over)
            # run frames: teach card, choice, build, match
            pg.evaluate("r => go(r)", '/lesson/u2l1'); pg.click('text=מתחילים'); pg.wait_for_timeout(400); s.shot(f'v_{theme}_{tag}_teach')
            ov = pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth"); check(f'{theme} {tag}: teach no overflow', ov <= 1, ov)
            for _ in range(6): 
                if pg.locator('.opts .opt, .answer').count(): break
                pg.locator('button:has-text("הבנתי")').click(); pg.wait_for_timeout(150)
            s.shot(f'v_{theme}_{tag}_exercise')
            pg.evaluate("() => abortRun()")
            pg.evaluate("() => matchGame(LESSONS[0].items, 'התאמה')"); pg.wait_for_timeout(300); s.shot(f'v_{theme}_{tag}_match')
            ov = pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth"); check(f'{theme} {tag}: match no overflow', ov <= 1, ov)
            pg.evaluate("() => abortRun()")
            errs = s.errors + s.csp_violations() + s.bad_logs(); check(f'{theme} {tag}: no errors', not errs, errs[:3])
            s.close()
print('FAILS:', fails)

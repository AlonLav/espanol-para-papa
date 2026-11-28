"""Random 'monkey' testing: thousands of random clicks/inputs/navigation on every screen; any JS error = bug."""
from helpers import *
import random, sys, json, re
seed = int(sys.argv[1]) if len(sys.argv) > 1 else 1
mode = sys.argv[2] if len(sys.argv) > 2 else 'desk'
steps = int(sys.argv[3]) if len(sys.argv) > 3 else 1200
rnd = random.Random(seed)
BRIDGE = open('/home/claude/spanish-app/tests/t16_sync_android.py').read().split('BRIDGE = """')[1].split('"""')[0]
ROUTES = ['/home','/lessons','/lesson/u12l1','/lesson/u4l2','/lesson/u13l3','/practice','/topics','/topic/t01','/topic/t20','/words','/bank/b06','/bank/b20','/mine','/mineedit/new','/audio','/check','/setup','/driver','/dialogs','/guide','/ask','/homework','/progress','/settings','/more','/translate','/numbers','/sync','/welcome','/nonexistent','/lesson/zzz','/topic/t99','/bank/b99','/minet/cnone']
TEXTS = ['שלום', 'איפה השירותים', 'hola', '520', '99999', '', '<img src=x onerror=alert(1)>', '¿Dónde está?', 'a'*300, '0501234567', 'שוק פירות', '   ', '🙂', '12abc', '-5']
init = BRIDGE if mode == 'android' else INIT
w, h = (390, 844) if mode in ('mob', 'android') else (1100, 900)
with sync_playwright() as p:
    s = Session(p, init=init, width=w, height=h); pg = s.page
    pg.on('dialog', lambda d: d.dismiss())
    pg.on('filechooser', lambda fc: None)
    pg.on('download', lambda d: None)
    s.open()
    pg.evaluate("() => { S.profile.onboarded=true; S.profile.name='דוד'; save(true); }")
    pg.set_default_timeout(1500)
    hist = []
    for i in range(steps):
        r = rnd.random()
        try:
            if r < 0.06:
                route = rnd.choice(ROUTES); pg.evaluate("r => go(r)", route); hist.append('go ' + route)
            elif r < 0.08:
                pg.keyboard.press('Escape'); hist.append('esc')
            elif r < 0.10:
                pg.evaluate("() => history.back()"); hist.append('back'); pg.wait_for_timeout(150)
                if not pg.url.startswith('file:') or not pg.evaluate("() => typeof go === 'function'"):
                    hist.append('left app via back (browser start page) -> reopen'); pg.goto(URL + '#/home'); pg.wait_for_timeout(300)
            else:
                els = pg.evaluate("""() => {
                  const vis = e => e.offsetParent !== null && !e.disabled;
                  const all = [...document.querySelectorAll('#modal:not([hidden]) button, #modal:not([hidden]) textarea')];
                  const pool = all.length ? all : [...document.querySelectorAll('#app button, #app input:not([type=file]), #app textarea, #app select, #app .wt, #nav button')];
                  return pool.filter(vis).map((e, i) => { e.dataset.mk = String(i); return { i, tag: e.tagName, type: e.type || '', t: (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 30) }; });
                }""")
                if not els: pg.wait_for_timeout(50); continue
                e = rnd.choice(els)
                sel = f'[data-mk="{e["i"]}"]'
                if e['tag'] in ('INPUT', 'TEXTAREA') and e['type'] not in ('range',):
                    txt = rnd.choice(TEXTS); pg.fill(sel, txt); hist.append(f'fill {e["t"]}={txt[:12]}')
                    if rnd.random() < 0.5: pg.press(sel, 'Enter')
                elif e['tag'] == 'SELECT':
                    pg.evaluate("s => { const el = document.querySelector(s); if (el.options.length) { el.selectedIndex = Math.floor(Math.random()*el.options.length); el.dispatchEvent(new Event('change')); } }", sel); hist.append('select')
                elif e['type'] == 'range':
                    pg.evaluate("s => { const el = document.querySelector(s); el.value = el.min + Math.random()*(el.max-el.min); el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); }", sel); hist.append('range')
                else:
                    pg.click(sel, timeout=1500); hist.append('click ' + e['t'])
            pg.wait_for_timeout(rnd.choice([0, 10, 30, 80, 200]))
        except Exception as ex:
            msg = str(ex).split('\n')[0]
            if 'Timeout' not in msg and 'detached' not in msg and 'not attached' not in msg and 'intercepts pointer' not in msg and 'outside of the viewport' not in msg:
                hist.append('EXC ' + msg[:120])
        if s.errors:
            print('PAGE ERROR at step', i, s.errors[-1][:300]); print('last actions:', hist[-12:]); s.errors.clear()
    bad = [l for l in s.bad_logs() if 'ERR_FILE_NOT_FOUND' not in l[1]]
    print(f'mode={mode} seed={seed} steps={steps} errors(logged)={len(bad)} csp={len(s.csp_violations())}')
    for l in bad[:8]: print('  LOG', l[1][:300])
    for l in s.csp_violations()[:3]: print('  CSP', l[:200])
    ex = [x for x in hist if x.startswith('EXC')]
    print('  driver exceptions:', len(ex), ex[:3])
    ok = pg.evaluate("() => { try { return !!document.querySelector('#app').children.length && typeof S === 'object'; } catch (e) { return false; } }")
    print('  app alive at end:', ok)
    s.close()

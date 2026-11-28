from helpers import *
from driver import *
with sync_playwright() as p:
    s=Session(p); pg=s.page; s.open()
    pg.evaluate("() => { S.profile.onboarded=true; save(true); }")
    pg.evaluate("go('/lesson/u8l1')"); pg.wait_for_timeout(200)
    pg.click('text=מתחילים')
    for i in range(300):
        d=pg.evaluate(DECIDE)
        if d['a']=='build':
            chips=pg.evaluate("() => [...document.querySelectorAll('.chips .wchip')].map(x=>x.textContent)")
            miss=[t for t in d['tokens'] if t not in chips]
            if miss: print('MISSING',d, chips); break
        try: drive(pg,max_steps=1)
        except Exception as e: print('exc',e); break

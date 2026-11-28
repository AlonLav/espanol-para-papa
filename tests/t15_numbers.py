from helpers import *
from driver import drive
fails=[]
def check(n,c,i=''):
    print(('PASS ' if c else 'FAIL ')+n, '' if c else i, flush=True)
    if not c: fails.append(n)
with sync_playwright() as p:
    for w,hh,tag in [(1100,900,'desk'),(390,844,'mob')]:
        s=Session(p, width=w, height=hh); pg=s.page; s.open()
        pg.evaluate("() => { S.profile.onboarded=true; save(true); }"); pg.evaluate("go('/numbers')"); pg.wait_for_timeout(300); s.shot('num_'+tag)
        for n,es in [(20,'veinte'),(100,'cien'),(200,'doscientos'),(360,'trescientos sesenta'),(520,'quinientos veinte'),(1000,'mil'),(777,'setecientos setenta y siete')]:
            pg.fill('input[aria-label="מספר"]', str(n)); pg.wait_for_timeout(80)
            got = pg.locator('.stage .big-es .es').inner_text()
            check(f'{tag} {n} -> {es}', got.strip()==es, got)
        pg.fill('input[aria-label="מספר"]', '520'); pg.wait_for_timeout(80)
        check(tag+' parts shown for 520', pg.locator('.chips .chip:has-text("500")').count()==1 and pg.locator('.chips .chip:has-text("20")').count()>=1)
        check(tag+' slow+normal play', pg.locator('.stage button[aria-label="שמע לאט"]').count()==1 and pg.locator('.stage button[aria-label="שמע"]').count()==1)
        ov=pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth"); check(tag+' no overflow', ov<=1, ov)
        # listen & choose
        pg.click('button:has-text("שמע ובחר")'); pg.wait_for_timeout(300); s.shot('numlisten_'+tag); drive(pg)
        check(tag+' listen game done', pg.locator('h2:has-text("מספרים")').count()>=1, pg.locator('h2').first.inner_text())
        # type game
        pg.evaluate("go('/numbers')"); pg.wait_for_timeout(200); pg.click('button:has-text("שמע והקלד")'); pg.wait_for_timeout(400)
        for i in range(12):
            if pg.locator('input.numin').count()==0: break
            n = pg.evaluate("() => { const t = window.__spoken[window.__spoken.length-1]; for (let i=0;i<=1000;i++) if (numEs(i)===t) return i; return -1; }")
            pg.fill('input.numin', str(n)); pg.click('button:has-text("בדוק")'); pg.wait_for_timeout(100)
            pg.click('.fb button'); pg.wait_for_timeout(300)
        check(tag+' type game all correct', pg.locator('h2:has-text("מצוין במספרים")').count()==1, pg.locator('h2').first.inner_text())
        # say game
        pg.evaluate("go('/numbers')"); pg.wait_for_timeout(200); pg.click('button:has-text("ראה ואמור")'); pg.wait_for_timeout(300); drive(pg)
        check(tag+' say game done', pg.locator('h2:has-text("מספרים")').count()>=1)
        # numbers lessons
        pg.evaluate("go('/lesson/u13l3')"); pg.wait_for_timeout(200); pg.click('button:has-text("מתחילים")'); pg.wait_for_timeout(200); drive(pg)
        check(tag+' lesson u13l3 completes', pg.evaluate("() => lp('u13l3').done"))
        errs=s.errors+s.csp_violations()+s.bad_logs(); check(tag+' no errors', not errs, errs[:3])
        s.close()
print('FAILS:', fails)

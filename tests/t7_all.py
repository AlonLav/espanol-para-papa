from helpers import *
from driver import drive
import sys
with sync_playwright() as p:
    s = Session(p); pg = s.page; s.open()
    pg.evaluate("() => { S.profile.onboarded=true; S.profile.name='דוד'; save(true); }")
    ids = pg.evaluate("() => [LESSONS.map(l=>'/lesson/'+l.id), TOPICS.map(t=>'/topic/'+t.id), BANKS.map(b=>'/bank/'+b.id)]")
    bad = []
    K,N=int(sys.argv[1]),int(sys.argv[2])
    ids=[[r for i,r in enumerate(g) if i%N==K] for g in ids]
    for grp in ids:
        for r in grp:
            pg.evaluate("r => go(r)", r); pg.wait_for_timeout(150)
            try:
                for _ in range(6):
                    btn = pg.evaluate("""() => { const b=[...document.querySelectorAll('button')].find(b=>b.offsetParent!==null&&!b.disabled&&/^(מתחילים|התחל|נתחיל|בוא נתחיל|תרגול|התחל תרגול)/.test(b.textContent.trim())); if(b){b.click();return b.textContent.trim()} return null }""")
                    if not btn: break
                    pg.wait_for_timeout(150)
                    c, n = drive(pg, wrong_every=9)
                h2 = pg.locator('h2').first.inner_text() if pg.locator('h2').count() else ''
                print(r, 'ok', h2[:30], flush=True)
            except Exception as e:
                bad.append((r, str(e)[:150])); print(r, 'EXC', str(e)[:150], flush=True)
            if s.errors or s.csp_violations() or s.bad_logs():
                bad.append((r, 'errs', s.errors[:2], s.csp_violations()[:1], s.bad_logs()[:2])); s.errors.clear()
    print('BAD', bad)
    print(pg.evaluate("() => ({done:Object.values(S.progress.lessons).filter(x=>x.done).length, topics:Object.keys(S.progress.topics||{}).length, srs:Object.keys(S.srs).length})"))
    s.close()

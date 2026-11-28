from helpers import *
from driver import drive
with sync_playwright() as p:
    s = Session(p); pg = s.page
    s.open()
    pg.evaluate("""() => { S.profile.onboarded=true; S.profile.name='דוד'; save(true); }""")
    pg.goto(URL + '#/lesson/u0l1'); pg.wait_for_timeout(300); s.shot('10_lesson_intro')
    pg.click('text=מתחילים'); pg.wait_for_timeout(500); s.shot('11_teach')
    pg.click('text=הבנתי, הבא'); pg.wait_for_timeout(200)
    counts, steps = drive(pg, wrong_every=7)
    print('drive counts', counts, 'steps', steps)
    s.shot('12_end')
    print('h2:', pg.locator('h2').first.inner_text() if pg.locator('h2').count() else None)
    st = pg.evaluate("() => ({done: lp('u0l1').done, best: lp('u0l1').best, tries: lp('u0l1').tries, srs: Object.keys(S.srs).length, hw: S.hw.length, spoken: window.__spoken.length, rec: S.stats.total})")
    print(st)
    # persistence after reload
    pg.reload(); pg.wait_for_timeout(300)
    print('after reload', pg.evaluate("() => ({done: lp('u0l1').done, srs: Object.keys(S.srs).length, hw: S.hw.length})"))
    print('csp', s.csp_violations(), 'errors', s.errors, 'bad', s.bad_logs())
    s.close()

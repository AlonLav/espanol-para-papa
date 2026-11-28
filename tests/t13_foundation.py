from helpers import *
from driver import drive
bad=[]
with sync_playwright() as p:
    s=Session(p); pg=s.page; s.open()
    pg.evaluate("() => { S.profile.onboarded=true; save(true); }")
    for i in range(1,17):
        pg.evaluate("r => go(r)", f'/lesson/u12l{i}'); pg.wait_for_timeout(200); pg.click('button:has-text("מתחילים")'); pg.wait_for_timeout(200)
        drive(pg, wrong_every=8); ok = pg.evaluate(f"() => lp('u12l{i}').done"); print(f'u12l{i}', ok, flush=True)
        if not ok: bad.append(i)
    pg.evaluate("() => vDialogStart(DIALOG['u12d1'])"); pg.wait_for_timeout(200); pg.click('button:has-text("בוחר את התשובות")'); pg.wait_for_timeout(200)
    for _ in range(12):
        if pg.locator('button:has-text("הבנתי, עכשיו")').count(): pg.click('button:has-text("הבנתי, עכשיו")')
        drive(pg, max_steps=3)
    print('dialog done', pg.evaluate("() => !!(S.progress.dialogs['u12d1']||{}).done"))
    pg.evaluate("go('/home')"); pg.wait_for_timeout(300); s.shot('f_home_after')
    print('path foundation pct', pg.evaluate("() => foundationPct()"), 'hint gone', pg.evaluate("() => foundationHint() === null"))
    print('errs', s.errors + s.csp_violations() + s.bad_logs())
    s.close()
print('BAD', bad)

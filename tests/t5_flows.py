from helpers import *
from driver import drive
fails = []
def check(name, cond, info=''):
    print(('PASS ' if cond else 'FAIL ') + name, info if not cond else '')
    if not cond: fails.append(name)
with sync_playwright() as p:
    s = Session(p); pg = s.page
    s.open()
    pg.evaluate("() => { S.profile.onboarded=true; S.profile.name='דוד'; S.profile.interests=['jerusalem','sephardic']; save(true); }")
    # --- topic deep path
    pg.evaluate("go('/topic/t02')"); pg.wait_for_timeout(300)
    pg.click('text=מסלול מעמיק'); pg.wait_for_timeout(300)
    c, n = drive(pg, max_steps=900); print('topic drive', c, n)
    st = pg.evaluate("() => ({core: tp('t02').core, extra: tp('t02').extra, explain: tp('t02').explain, simplify: tp('t02').simplify, depth: topicDepth(TOPIC['t02'])})")
    check('topic deep complete', st['core'] and st['extra'] and st['explain']>=3 and st['simplify']>=2 and st['depth']==100, st)
    # --- dialog pick
    pg.evaluate("go('/dialogs')"); pg.wait_for_timeout(300)
    pg.click('.node >> nth=0'); pg.wait_for_timeout(200); pg.click('text=בוחר את התשובות'); pg.wait_for_timeout(300)
    c, n = drive(pg, max_steps=300); print('dialog drive', c)
    check('dialog done', pg.evaluate("() => Object.values(S.progress.dialogs).some(d=>d.done)"))
    # --- dialog speak mode
    pg.evaluate("go('/dialogs')"); pg.wait_for_timeout(300)
    pg.click('.node >> nth=1'); pg.wait_for_timeout(200); pg.click('text=אומר בקול'); pg.wait_for_timeout(300)
    c, n = drive(pg, max_steps=300); print('dialog speak drive', c)
    check('dialog speak done', pg.evaluate("() => Object.keys(S.progress.dialogs).length>=2"))
    # --- review: make items due
    pg.evaluate("() => { for (const id in S.srs) S.srs[id].d = Date.now()-1000; save(true); }")
    pg.evaluate("go('/practice')"); pg.wait_for_timeout(300)
    n_due = pg.evaluate("() => dueIds().length"); check('due items exist', n_due > 0, n_due)
    pg.click('text=מתחילים חזרה'); pg.wait_for_timeout(300)
    c, n = drive(pg, max_steps=300); print('review drive', c)
    check('review reduced due', pg.evaluate("() => dueIds().length") < n_due)
    # --- free practice
    pg.evaluate("go('/practice')"); pg.wait_for_timeout(300)
    pg.click('button:has-text("תרגול חופשי")'); pg.wait_for_timeout(300)
    c, n = drive(pg, max_steps=300); print('free drive', c)
    check('free practice ended', pg.locator('text=עוד סבב תרגול הושלם').count() == 1)
    # --- speak practice (self-grade since ASR unsupported in headless)
    pg.evaluate("go('/practice')"); pg.wait_for_timeout(300)
    pg.click('text=תרגול הגייה'); pg.wait_for_timeout(400)
    s.shot('40_speak_selfgrade')
    c, n = drive(pg, max_steps=100); print('speak drive', c)
    check('speak practice ended', pg.locator('text=תרגול הגייה הושלם').count() == 1)
    # --- mic recording (fake device)
    pg.evaluate("go('/practice')"); pg.wait_for_timeout(300)
    pg.click('text=תרגול הגייה'); pg.wait_for_timeout(400)
    pg.click('.mic'); pg.wait_for_timeout(1200); pg.click('.mic'); pg.wait_for_timeout(800)
    check('recording enabled play button', pg.evaluate("() => [...document.querySelectorAll('button')].some(b=>b.textContent.includes('שמע אותי') && !b.disabled)"))
    s.shot('41_recorded')
    # --- homework
    pg.evaluate("go('/homework')"); pg.wait_for_timeout(300); s.shot('42_homework')
    nhw = pg.evaluate("() => S.hw.length"); print('homework count', nhw)
    # --- guide / ask
    pg.evaluate("go('/ask')"); pg.wait_for_timeout(300)
    pg.fill('input[type=search]', 'gracias'); pg.wait_for_timeout(300)
    check('search finds gracias', pg.locator('.li').count() > 0)
    pg.fill('input[type=search]', 'שאלה שלא קיימת בשום מקום xyz'); pg.wait_for_timeout(300)
    pg.click('button:has-text("שמור את השאלה")'); pg.wait_for_timeout(200)
    check('question saved', pg.evaluate("() => S.questions.length") == 1)
    s.shot('43_ask')
    for tab in ['קשיים בספרדית','ניבים','חברים מזויפים','מילים שאתה כבר מכיר']:
        pg.evaluate("go('/guide')"); pg.wait_for_timeout(200); pg.click(f'text={tab}'); pg.wait_for_timeout(200)
        check('guide tab ' + tab, pg.locator('.card').count() > 0)
    pg.evaluate("go('/progress')"); pg.wait_for_timeout(300); s.shot('44_progress')
    pg.evaluate("go('/home')"); pg.wait_for_timeout(300); s.shot('45_home_after')
    print('csp', s.csp_violations(), 'errors', s.errors, 'bad', s.bad_logs())
    check('no csp/errors', not s.csp_violations() and not s.errors and not s.bad_logs())
    ext = [u for u in s.requests if not u.startswith(('file:', 'data:', 'blob:'))]
    check('no external requests', not ext, ext)
    s.close()
print('FAILS:', fails)

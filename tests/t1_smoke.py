from helpers import *
with sync_playwright() as p:
    s = Session(p); pg = s.page
    s.open(); s.shot('01_welcome')
    print('hash', pg.evaluate('location.hash'))
    print('title', pg.title())
    # onboarding
    pg.click('text=המשך'); pg.wait_for_timeout(200)
    pg.fill('#ob-name','דוד'); s.shot('02_name')
    pg.click('text=המשך'); pg.wait_for_timeout(200)
    pg.click('#ob-ints button >> nth=0'); pg.click('#ob-ints button >> nth=5'); s.shot('03_ints')
    pg.click('text=המשך'); pg.wait_for_timeout(200); s.shot('04_time')
    pg.click('text=מתחילים ללמוד'); pg.wait_for_timeout(400); s.shot('05_home')
    print('hash after', pg.evaluate('location.hash'))
    print('csp', s.csp_violations()); print('errors', s.errors); print('bad logs', s.bad_logs())
    print('external requests', [u for u in s.requests if not u.startswith('file:') and not u.startswith('data:')])
    s.close()

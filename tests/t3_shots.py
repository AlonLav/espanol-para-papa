from helpers import *
from driver import drive
with sync_playwright() as p:
    s = Session(p); pg = s.page
    s.open()
    pg.evaluate("() => { S.profile.onboarded=true; S.profile.name='דוד'; S.profile.interests=['jerusalem','sephardic']; save(true); }")
    pg.goto(URL + '#/lesson/u1l1'); pg.wait_for_timeout(300)
    pg.click('text=מתחילים'); pg.wait_for_timeout(300)
    for i in range(4): pg.click('text=הבנתי'); pg.wait_for_timeout(150)
    pg.wait_for_timeout(300); s.shot('20_listen')
    pg.click('.opts .opt[data-ok="1"]'); pg.wait_for_timeout(200); s.shot('21_listen_fb')
    pg.click('text=המשך'); pg.wait_for_timeout(200); s.shot('22_second')
    # topic page
    pg.goto(URL + '#/topics'); pg.wait_for_timeout(300); s.shot('23_topics')
    pg.goto(URL + '#/topic/t02'); pg.wait_for_timeout(300); s.shot('24_topic')
    pg.goto(URL + '#/driver'); pg.wait_for_timeout(300); s.shot('25_driver')
    pg.goto(URL + '#/guide'); pg.wait_for_timeout(300); s.shot('26_guide')
    pg.goto(URL + '#/lessons'); pg.wait_for_timeout(300); s.shot('27_lessons')
    pg.goto(URL + '#/settings'); pg.wait_for_timeout(300); s.shot('28_settings')
    pg.goto(URL + '#/progress'); pg.wait_for_timeout(300); s.shot('29_progress')
    print('csp', s.csp_violations(), 'errors', s.errors, 'bad', s.bad_logs())
    s.close()

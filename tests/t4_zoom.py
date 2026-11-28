from helpers import *
with sync_playwright() as p:
    s = Session(p, width=900, height=700); pg = s.page
    s.ctx.close(); s.ctx = s.b.new_context(viewport={'width':900,'height':700}, device_scale_factor=2.5)
    pg = s.page = s.ctx.new_page(); pg.add_init_script(INIT)
    pg.goto(URL); pg.wait_for_timeout(300)
    pg.evaluate("""() => { S.profile.onboarded=true; save(true); }""")
    pg.goto(URL+'#/driver'); pg.wait_for_timeout(300)
    pg.fill('input[type=search]','Buenos'); pg.wait_for_timeout(200)
    pg.screenshot(path=SHOTS+'/30_zoom_driver.png', clip={'x':100,'y':150,'width':700,'height':330})
    pg.fill('input[type=search]',''); 
    pg.evaluate("""() => { const w=document.createElement('div'); w.id='zz'; document.body.append(w); }""")
    pg.goto(URL+'#/guide'); pg.wait_for_timeout(300)
    pg.screenshot(path=SHOTS+'/31_zoom_guide.png', clip={'x':100,'y':150,'width':700,'height':520})
    s.close()

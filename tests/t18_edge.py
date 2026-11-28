from helpers import *
from driver import drive
fails=[]
def check(n,c,i=''):
    print(('PASS ' if c else 'FAIL ')+n, '' if c else i, flush=True)
    if not c: fails.append(n)
OLD = """{"app":"espanol-para-papa","schema":1,"created":1,"updated":1,"profile":{"name":"דוד","age":60,"interests":["jerusalem"],"dailyMin":10,"onboarded":true,"start":"zero"},"settings":{"theme":"auto","font":1,"rate":0.85,"showTr":true,"voiceURI":"","online":false,"pace":"auto"},"progress":{"lessons":{"u0l1":{"done":true,"steps":0,"best":90,"tries":1,"last":1}},"topics":{},"dialogs":{}},"srs":{},"stats":{"days":{},"recent":[],"total":{"n":0,"ok":0}},"hw":[{"id":"hwu0l1x","lesson":"u0l1","created":1,"done":false,"tasks":[{"k":"mission","t":"x","done":false,"items":[]}]}],"questions":[],"lastBackup":0}"""
with sync_playwright() as p:
    # 1 corrupted storage
    s=Session(p); pg=s.page; pg.add_init_script("try{localStorage.setItem('epp.v1','{not json')}catch(e){}"); s.open()
    check('corrupted storage -> fresh start (welcome)', pg.evaluate("() => location.hash")=='#/welcome' and not s.errors, s.errors)
    s.close()
    # 2 old v1.0 state
    s=Session(p); pg=s.page; pg.add_init_script("if(!sessionStorage.getItem('x')){localStorage.setItem('epp.v1', %r); sessionStorage.setItem('x','1')}" % OLD); s.open()
    check('old state loads, lesson kept', pg.evaluate("() => lp('u0l1').done && Array.isArray(S.custom) && typeof S.mine==='object' && typeof S.progress.banks==='object'"))
    for r in ['/home','/homework','/mine','/words','/sync','/numbers','/progress','/settings']:
        pg.evaluate("r => go(r)", r); pg.wait_for_timeout(150)
    check('old state: all screens render without errors', not s.errors and not s.bad_logs(), (s.errors, s.bad_logs())[:2])
    s.close()
    # 3 storage blocked
    s=Session(p); pg=s.page; pg.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})"); s.open()
    pg.wait_for_timeout(300)
    check('blocked storage -> banner, app runs', pg.locator('#banner:not([hidden])').count()==1 and pg.locator('#app *').count()>0, s.errors)
    s.close()
    # 4 quota exceeded
    s=Session(p); pg=s.page; s.open(); pg.evaluate("() => { S.profile.onboarded=true; save(true); Storage.prototype.setItem = function(){ throw new DOMException('full','QuotaExceededError'); }; }")
    pg.evaluate("go('/lesson/u12l1')"); pg.wait_for_timeout(200); pg.click('button:has-text("מתחילים")'); pg.wait_for_timeout(200); drive(pg)
    check('quota exceeded -> banner, lesson still completes', pg.locator('#banner:not([hidden])').count()==1 and pg.evaluate("() => lp('u12l1').done"), s.errors)
    s.close()
    # 5 double start, abort mid-run, back during run
    s=Session(p); pg=s.page; s.open(); pg.evaluate("() => { S.profile.onboarded=true; save(true); }")
    pg.evaluate("go('/lesson/u12l3')"); pg.wait_for_timeout(200)
    pg.evaluate("() => { const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='מתחילים'); b.click(); b.click(); }"); pg.wait_for_timeout(300)
    c,n = drive(pg)
    check('double click start -> single clean run', pg.locator('h2:has-text("השיעור הושלם")').count()==1 and not s.errors, (pg.locator('h2').all_inner_texts()[:2], s.errors))
    pg.evaluate("go('/lesson/u12l4')"); pg.wait_for_timeout(200); pg.click('button:has-text("מתחילים")'); pg.wait_for_timeout(300)
    pg.evaluate("() => history.back()"); pg.wait_for_timeout(300)
    check('back during lesson -> leaves cleanly', pg.locator('.topbar [aria-label="יציאה"]').count()==0 and not s.errors, s.errors)
    pg.evaluate("() => audioStart(LESSONS[0].items, 'x')"); pg.wait_for_timeout(400); pg.evaluate("go('/home')"); pg.wait_for_timeout(300)
    pg.evaluate("() => audioStart(LESSONS[1].items, 'y')"); pg.wait_for_timeout(400); pg.evaluate("() => abortRun()"); pg.wait_for_timeout(300)
    check('audio lesson abort/restart clean', not s.errors, s.errors)
    pg.evaluate("() => matchGame(LESSONS[0].items,'m')"); pg.wait_for_timeout(200); pg.evaluate("go('/numbers')"); pg.wait_for_timeout(200)
    pg.evaluate("() => numGame('type')"); pg.wait_for_timeout(200); pg.evaluate("go('/translate')"); pg.wait_for_timeout(300)
    check('leaving games mid-way clean', not s.errors and not [l for l in s.bad_logs()], (s.errors, s.bad_logs()))
    # 6 homework for a deleted custom topic, deleted mine item
    pg.evaluate("() => { const id='m'+hash8('x|y'); S.mine[id]={es:'Prueba uno',he:'בדיקה',tip:'',src:'me',t:1}; registerMine(id,S.mine[id]); S.custom.push({id:'cdel01',title:'זמני',icon:'⭐',items:[id],created:1,src:'me'}); makeHomework({id:'cdel01',title:'זמני',items:[id],hw:[]},[]); S.custom=[]; save(true); }")
    pg.reload(); pg.wait_for_timeout(300); pg.evaluate("go('/homework')"); pg.wait_for_timeout(300)
    check('homework of deleted topic renders', pg.locator('h3:has-text("שיעורי בית")').count()>=1 and not s.errors, s.errors)
    # 7 extreme inputs
    pg.evaluate("go('/numbers')"); pg.wait_for_timeout(200)
    for v in ['0','9999','10000','abc','-1','00012','']:
        pg.fill('input[aria-label="מספר"]', v); pg.wait_for_timeout(40)
    check('number input extremes', not s.errors, s.errors)
    r = pg.evaluate("() => [0,1,15,16,21,22,30,31,99,100,101,110,115,199,200,201,555,999,1000,1001,1999,2000,9999].map(n => n+'='+numEs(n))")
    print('  ', r)
    exp = {'16':'dieciséis','21':'veintiuno','22':'veintidós','31':'treinta y uno','101':'ciento uno','115':'ciento quince','1001':'mil uno','1999':'mil novecientos noventa y nueve','9999':'nueve mil novecientos noventa y nueve'}
    got = dict(x.split('=') for x in r)
    check('number words correct', all(got[k]==v for k,v in exp.items()), {k:got[k] for k in exp})
    s.close()
print('FAILS:', fails)

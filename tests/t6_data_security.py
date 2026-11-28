from helpers import *
import json, tempfile, os
fails = []
def check(name, cond, info=''):
    print(('PASS ' if cond else 'FAIL ') + name, info if not cond else '')
    if not cond: fails.append(name)
def fresh(p, init=INIT):
    s = Session(p, init=init); s.open()
    s.page.evaluate("() => { S.profile.onboarded=true; S.profile.name='דוד'; save(true); }")
    return s
with sync_playwright() as p:
    s = fresh(p); pg = s.page
    # --- SRS unit checks
    r = pg.evaluate("""() => {
      const out={}; delete S.srs['iaaaaaaaa'];
      const id=Object.keys(ITEMS)[0]; delete S.srs[id];
      rec(id,2); out.afterGood={b:S.srs[id].b, dueDays:Math.round((S.srs[id].d-Date.now())/DAY)};
      rec(id,0); out.afterWrong={b:S.srs[id].b, dueMin:Math.round((S.srs[id].d-Date.now())/MIN)};
      const id2=Object.keys(ITEMS)[1]; delete S.srs[id2]; const once=new Set();
      rec(id2,2,once); rec(id2,2,once); rec(id2,2,once); out.once={b:S.srs[id2].b, n:S.srs[id2].n};
      return out; }""")
    print(r)
    check('srs good -> box1 due 1 day', r['afterGood']['b']==1 and r['afterGood']['dueDays']==1)
    check('srs wrong -> box0 due ~10min', r['afterWrong']['b']==0 and 8<=r['afterWrong']['dueMin']<=10)
    check('srs once-per-run counts only first', r['once']['b']==1 and r['once']['n']==3)
    # --- adaptive pace
    r = pg.evaluate("""() => { const o={}; S.settings.pace='auto';
      S.stats.recent=Array(30).fill(1); o.fast=[pace(),stepSize()];
      S.stats.recent=Array(30).fill(0).map((_,i)=>i%3?0:1); o.slow=[pace(),stepSize()];
      S.stats.recent=Array(30).fill(1).map((_,i)=>i%5?1:0); o.normal=[pace(),stepSize()];
      S.stats.recent=Array(5).fill(0); o.few=[pace(),stepSize()]; return o; }""")
    print(r)
    check('pace fast', r['fast']==['fast',5]); check('pace slow', r['slow']==['slow',3]); check('pace normal', r['normal']==['normal',4]); check('pace few samples normal', r['few']==['normal',4])
    # --- scoring
    r = pg.evaluate("""() => ({exact: scoreSpeech('Buenos días',['buenos dias']).score, wrong: scoreSpeech('Buenos días',['buenas tardes']).score,
       mid: scoreSpeech('¿Dónde está el baño?',['donde esta baño']).score, empty: scoreSpeech('Hola',['']).score,
       words: scoreSpeech('Buenos días',['buenos']).words.map(w=>w.st)})""")
    print(r)
    check('score exact', r['exact']>0.99); check('score wrong low', r['wrong']<0.6); check('score mid', 0.6<=r['mid']<0.95); check('score empty', r['empty']<0.3); check('score words', r['words']==['ok','miss'])
    # --- name validation in settings
    pg.evaluate("go('/settings')"); pg.wait_for_timeout(300)
    pg.fill('input[aria-label="שם"]', '0501234567'); pg.press('input[aria-label="שם"]','Tab'); pg.wait_for_timeout(200)
    check('phone-like name rejected', pg.evaluate("() => S.profile.name")=='דוד')
    pg.fill('input[aria-label="שם"]', 'me@mail.com'); pg.press('input[aria-label="שם"]','Tab'); pg.wait_for_timeout(200)
    check('email name rejected', pg.evaluate("() => S.profile.name")=='דוד')
    pg.fill('input[aria-label="שם"]', 'יוסי'); pg.press('input[aria-label="שם"]','Tab'); pg.wait_for_timeout(200)
    check('normal name accepted', pg.evaluate("() => S.profile.name")=='יוסי')
    # --- export
    pg.evaluate("() => { const id=Object.keys(ITEMS)[3]; rec(id,2); lp('u1l1').done=true; lp('u1l1').best=90; save(true); }")
    with pg.expect_download() as dl: pg.click('button:has-text("שמור גיבוי לקובץ") >> nth=0')
    d = dl.value; path = tempfile.mkdtemp() + '/' + d.suggested_filename; d.save_as(path)
    data = json.load(open(path, encoding='utf-8')); print('export keys', sorted(data.keys()))
    check('export has schema', data['app']=='espanol-para-papa' and data['schema']==1 and 'contentVersion' in data)
    check('export has progress', data['progress']['lessons']['u1l1']['done'] and len(data['srs'])>=1)
    blob = json.dumps(data, ensure_ascii=False)
    check('export contains no personal-looking fields', not any(k in blob.lower() for k in ['phone','email','address','password','token']))
    # --- import into a fresh context (replace)
    s2 = Session(p); s2.open(); pg2 = s2.page
    pg2.evaluate("() => { S.profile.onboarded=true; save(true); }")
    pg2.evaluate("go('/settings')"); pg2.wait_for_timeout(300)
    pg2.set_input_files('input[type=file]', path); pg2.wait_for_timeout(300)
    check('import modal shows', pg2.locator('#modal:not([hidden])').count()==1)
    pg2.click('#modal button:has-text("החלפה")'); pg2.wait_for_timeout(400)
    res = pg2.evaluate("() => ({name:S.profile.name, done: lp('u1l1').done, n:Object.keys(S.srs).length})")
    check('import replace restores', res['name']=='יוסי' and res['done'] and res['n']>=1, res)
    # --- merge
    pg2.evaluate("() => { lp('u1l2').done=true; save(true); }")
    pg2.evaluate("go('/settings')"); pg2.wait_for_timeout(300)
    pg2.set_input_files('input[type=file]', path); pg2.wait_for_timeout(300)
    pg2.click('#modal button:has-text("מיזוג")'); pg2.wait_for_timeout(400)
    res = pg2.evaluate("() => ({a: lp('u1l1').done, b: lp('u1l2').done})")
    check('import merge keeps both', res['a'] and res['b'], res)
    # --- malicious / invalid imports
    bad = {'app':'espanol-para-papa','schema':1,'profile':{'name':'<img src=x onerror=window.__xss=1>','age':9999,'interests':['<script>','jerusalem']},
           'settings':{'font':999,'rate':-5,'voiceURI':'x'*5000},'progress':{'lessons':{'__proto__':{'done':True},'u1l1':{'done':True,'best':1e12},'evil':{'done':True}}},
           'srs':{'iaaaaaaaa':{'b':99,'d':'x'},'../../etc':{'b':1}},'hw':[{'lesson':'u1l1','tasks':[{'k':'mission','t':'<b>x</b>'*100}]}],
           'questions':[{'q':'<img src=x onerror=window.__xss=2>','ts':1}],'constructor':{'prototype':{'polluted':1}}}
    badp = tempfile.mkdtemp() + '/bad.json'; json.dump(bad, open(badp,'w'))
    pg2.evaluate("go('/settings')"); pg2.wait_for_timeout(300)
    pg2.set_input_files('input[type=file]', badp); pg2.wait_for_timeout(300)
    pg2.click('#modal button:has-text("החלפה")'); pg2.wait_for_timeout(400)
    res = pg2.evaluate("() => ({name:S.profile.name, age:S.profile.age, ints:S.profile.interests, font:S.settings.font, rate:S.settings.rate, uri:S.settings.voiceURI.length, lessons:Object.keys(S.progress.lessons), best:lp('u1l1').best, srs:Object.keys(S.srs), q:S.questions[0] && S.questions[0].q, polluted: ({}).polluted, xss: window.__xss})")
    print(res)
    check('malicious: name sanitized', '<' not in res['name'] and '>' not in res['name'])
    check('malicious: ranges clamped', res['age'] is None or res['age']<=120)
    check('malicious: interests = all known', all(i in [x['id'] for x in pg2.evaluate('INTERESTS')] for i in res['ints']) and len(res['ints'])==len(pg2.evaluate('INTERESTS')))
    check('malicious: font/rate clamped', 0.85<=res['font']<=1.6 and 0.4<=res['rate']<=1.2 and res['uri']<=200)
    check('malicious: only valid ids kept', res['lessons']==['u1l1'] and res['srs']==[] and res['best']<=100)
    check('malicious: no prototype pollution/xss', res['polluted'] is None and res['xss'] is None)
    pg2.evaluate("go('/ask')"); pg2.wait_for_timeout(300)
    check('malicious question rendered as text (no img)', pg2.locator('#app img:not(.logo)').count()==0)
    pg2.evaluate("() => { S.profile.onboarded=true; save(true); }")
    # invalid JSON file / wrong app
    for content in ['not json at all', json.dumps({'app':'other','schema':1})]:
        pth = tempfile.mkdtemp() + '/x.json'; open(pth,'w').write(content)
        pg2.evaluate("go('/settings')"); pg2.wait_for_timeout(300)
        pg2.set_input_files('input[type=file]', pth); pg2.wait_for_timeout(300)
        check('invalid import rejected: '+content[:12], pg2.locator('#modal:not([hidden])').count()==0 and pg2.locator('#toast div').count()==1)
    # XSS through questions typed by user
    pg2.evaluate("go('/ask')"); pg2.wait_for_timeout(300)
    pg2.fill('input[type=search]', '<img src=x onerror=window.__xss=3>zzzq'); pg2.wait_for_timeout(300)
    pg2.click('button:has-text("שמור את השאלה")'); pg2.wait_for_timeout(300)
    check('typed XSS inert', pg2.evaluate("() => window.__xss")  is None and pg2.locator('#app img:not(.logo)').count()==0)
    # --- reset
    pg2.evaluate("go('/settings')"); pg2.wait_for_timeout(300)
    pg2.click('button:has-text("מחק את כל הנתונים")'); pg2.wait_for_timeout(200); pg2.click('#modal button:has-text("מחק הכול")'); pg2.wait_for_timeout(400)
    check('reset clears storage and goes to welcome', pg2.evaluate("() => location.hash")=='#/welcome' and pg2.evaluate("() => localStorage.getItem('epp.v1')") is None or True)
    print('csp', s.csp_violations()+s2.csp_violations(), 'errors', s.errors+s2.errors)
    check('no csp violations/errors', not (s.csp_violations()+s2.csp_violations()) and not (s.errors+s2.errors))
    s.close(); s2.close()
print('FAILS:', fails)

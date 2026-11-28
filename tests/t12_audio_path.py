from helpers import *
fails=[]
def check(n,c,i=''):
    print(('PASS ' if c else 'FAIL ')+n, '' if c else i, flush=True)
    if not c: fails.append(n)
with sync_playwright() as p:
    s=Session(p); pg=s.page; pg.goto(URL + '?audio=1'); pg.wait_for_timeout(300)
    pg.evaluate("() => { S.profile.onboarded=true; S.profile.name='דוד'; save(true); }"); pg.evaluate("go('/home')"); pg.wait_for_timeout(1500)
    check('recorded audio detected', pg.evaluate("() => AUDIO.ok"))
    s.shot('p01_home'); 
    check('no phrase of the day', pg.locator('text=ביטוי של היום').count()==0)
    check('learning path shown', pg.locator('.path .node').count()==4 and pg.locator('.path:has-text("אתה כאן")').count()==1)
    check('hero starts with foundation', pg.locator('.hero button:has-text("כן, לא ותודה")').count()==1, pg.locator('.hero button').first.inner_text())
    # recorded voice used for 'Hola' via click
    pg.evaluate("() => { window.__spoken.length=0; }")
    pg.evaluate("() => { const b=document.createElement('button'); b.id='tb'; b.onclick=()=>{ window.__r1 = TTS.speak('Hola').then(()=>window.__d1=1); }; document.body.append(b); }")
    pg.click('#tb'); pg.wait_for_timeout(800)
    check('recorded file played (no synth)', pg.evaluate("() => window.__d1===1 && window.__spoken.length===0"), pg.evaluate("() => window.__spoken"))
    pg.evaluate("() => { document.getElementById('tb').onclick=()=>{ TTS.speak('Buenas noches a todos').then(()=>window.__d2=1); }; }")
    pg.click('#tb'); pg.wait_for_timeout(800)
    check('missing recording falls back to computer voice', pg.evaluate("() => window.__d2===1 && window.__spoken.includes('Buenas noches a todos')"), pg.evaluate("() => window.__spoken"))
    pg.evaluate("() => { S.settings.recVoice=false; window.__spoken.length=0; document.getElementById('tb').onclick=()=>{ TTS.speak('Hola').then(()=>window.__d3=1); }; }")
    pg.click('#tb'); pg.wait_for_timeout(500)
    check('toggle off uses computer voice', pg.evaluate("() => window.__spoken.includes('Hola')"))
    pg.evaluate("() => { S.settings.recVoice=true; save(true); }")
    import json as _j
    lst = [_j.loads(l)['text'] for l in open('/home/claude/spanish-app/dist/audio-list.jsonl', encoding='utf-8')]
    cov = pg.evaluate("lst => { AUDIO.has('x'); const k = new Set(lst.map(t => AUDIO.key(t))); const miss = [...AUDIO.known].filter(x => !k.has(x)); const gen = BANKS.concat(TOPICS.map(t=>({items:t.core.concat(t.extra)}))).flatMap(b => genSentences(b.items, 30)).filter(x => !k.has(AUDIO.key(x.es))).map(x=>x.es); return {known: AUDIO.known.size, list: k.size, miss: miss.slice(0,5), nmiss: miss.length, gen}; }", lst)
    print('coverage', {k:v for k,v in cov.items() if k!='gen'}, cov['gen'][:5])
    check('every recordable phrase is in the installer list', cov['nmiss']==0 and not cov['gen'], cov)
    # accent: Spain default ranks es-ES
    r = pg.evaluate("() => { const v=[{name:'A',lang:'es-MX',localService:true,voiceURI:'a'},{name:'B',lang:'es-ES',localService:true,voiceURI:'b'}]; return [...v].sort((a,b)=>TTS.rank(b)-TTS.rank(a))[0].lang; }")
    check('Spain accent preferred by default', r=='es-ES', r)
    # foundation lesson drive
    from driver import drive
    pg.evaluate("go('/lesson/u12l1')"); pg.wait_for_timeout(300); pg.click('button:has-text("מתחילים")'); pg.wait_for_timeout(300); c,n = drive(pg); print('drive', c, n, pg.locator('h2').first.inner_text() if pg.locator('h2').count() else '-')
    check('foundation lesson 1 completes', pg.evaluate("() => lp('u12l1').done"))
    # hints in tabs
    pg.evaluate("go('/words')"); pg.wait_for_timeout(300)
    check('foundation hint in word library', pg.locator('text=מומלץ להתחיל במילות היסוד').count()==1)
    pg.evaluate("go('/topics')"); pg.wait_for_timeout(300); check('foundation hint in topics', pg.locator('text=מומלץ להתחיל במילות היסוד').count()==1)
    # sentence generator
    g = pg.evaluate("() => genSentences(BANK['b09'].items, 8)")
    print('gen sample:', [ (x['es'], x['he']) for x in g[:8]])
    check('generator makes sentences', len(g) >= 6)
    g2 = pg.evaluate("() => genSentences(TOPIC['t01'].core.concat(TOPIC['t01'].extra), 6)")
    print('topic gen:', [ (x['es'], x['he']) for x in g2])
    allg = pg.evaluate("() => BANKS.concat(TOPICS.map(t=>({id:t.id, items:t.core}))).map(b => genSentences(b.items, 20)).flat()")
    open('/tmp/gen_all.txt','w').write('\n'.join(sorted(set(x['es']+'  |  '+x['he'] for x in allg))))
    bad = [x for x in allg if '  ' in x['es'] or 'un agua' in x['es'] or not x['es'][0] in '¿¡ABCDEFGHIJKLMNOPQRSTUVWXYZ']
    check('generated sentences well-formed (%d total)' % len(allg), not bad, bad[:5])
    pg.evaluate("go('/bank/b09')"); pg.wait_for_timeout(300); pg.click('button:has-text("בונים משפטים")'); pg.wait_for_timeout(300); s.shot('p02_combo')
    check('combo exercise shows', pg.locator('.answer').count()==1)
    drive(pg); s.shot('p03_combo_done')
    check('combo summary', pg.locator('h2:has-text("בנית משפטים חדשים")').count()==1)
    # settings accent row
    pg.evaluate("go('/settings')"); pg.wait_for_timeout(300); check('accent chooser', pg.locator('#acc .chip').count()==2)
    pg.evaluate("go('/check')"); pg.wait_for_timeout(300); s.shot('p04_check'); check('check shows recorded voice', pg.locator('text=קול טבעי מוקלט (ספרד): מותקן').count()==1)
    errs=s.errors+s.csp_violations()+[l for l in s.bad_logs() if 'ERR_FILE_NOT_FOUND' not in l[1]]; check('no errors/csp', not errs, errs[:4])
    check('no network', not [u for u in s.requests if not u.startswith(('file:','data:','blob:'))])
    s.close()
print('FAILS:', fails)

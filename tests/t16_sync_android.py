from helpers import *
from driver import drive
import json, tempfile
fails=[]
def check(n,c,i=''):
    print(('PASS ' if c else 'FAIL ')+n, '' if c else i, flush=True)
    if not c: fails.append(n)
BRIDGE = """
(() => {
  window.__calls = { speak: [], share: [], asr: 0, mt: 0 };
  window.AndroidBridge = {
    platform: () => 'android',
    ttsVoices: () => JSON.stringify([{name:'es-es-x-eea-local',lang:'es-ES',local:true},{name:'es-us-x-esd-local',lang:'es-US',local:true},{name:'he-il-x-heb-local',lang:'he-IL',local:true}]),
    ttsSpeak: (id, text, lang, rate, voice) => { window.__calls.speak.push([text, lang, voice]); setTimeout(() => window.__ab.done(id), 5); },
    ttsStop: () => {},
    asrAvailable: (lang) => 'available',
    asrStart: (id, lang) => { window.__calls.asr++; setTimeout(() => window.__ab.asr(id, JSON.stringify([lang === 'he-IL' ? 'איפה השירותים' : 'hola'])), 30); },
    asrStop: () => {},
    mtAvailable: () => 'available',
    mtTranslate: (id, t) => { window.__calls.mt++; setTimeout(() => window.__ab.mt(id, '¿Dónde está el baño?'), 20); },
    shareFile: (name, content) => { window.__calls.share.push([name, content]); }
  };
})();
"""
def state(pg): return pg.evaluate("() => ({les: Object.keys(S.progress.lessons).filter(k=>S.progress.lessons[k].done).sort(), custom: S.custom.map(c=>c.id+':'+c.items.length).sort(), mine: Object.keys(S.mine).sort(), srs: Object.keys(S.srs).sort(), banks: Object.keys(S.progress.banks).sort(), hw: S.hw.map(w=>w.id).sort()})")
with sync_playwright() as p:
    A = Session(p); pa = A.page; A.open()
    B = Session(p, init=BRIDGE, width=390, height=844); pb = B.page; B.open()
    for pg in (pa, pb): pg.evaluate("() => { S.profile.onboarded=true; save(true); }")
    check('B detects android platform', pb.evaluate("() => PLATFORM.android && TTS.supported"))
    # A: lesson 1 + custom topic
    pa.evaluate("go('/lesson/u12l1')"); pa.wait_for_timeout(200); pa.click('button:has-text("מתחילים")'); pa.wait_for_timeout(200); drive(pa)
    pa.evaluate("() => { S.custom.push({id:'cpcabc1', title:'נושא מהמחשב', icon:'⭐', items: BANK['b09'].items.slice(0,5), created: Date.now(), src:'me'}); save(true); }")
    # B (android): lesson 2 via bridge voice, translate+save
    pb.evaluate("go('/lesson/u12l2')"); pb.wait_for_timeout(200); pb.click('button:has-text("מתחילים")'); pb.wait_for_timeout(800)
    check('android TTS bridge used with Spain voice', len(pb.evaluate("() => window.__calls.speak")) >= 1 and pb.evaluate("() => window.__calls.speak[0][1]") == 'es-ES', pb.evaluate("() => window.__calls.speak.slice(0,2)"))
    c, n = drive(pb); print('drive', c, n, pb.locator('h2').first.inner_text() if pb.locator('h2').count() else '-')
    check('android lesson completes', pb.evaluate("() => lp('u12l2').done"))
    pb.evaluate("go('/translate')"); pb.wait_for_timeout(500)
    pb.fill('textarea', 'איפה השירותים'); pb.click('button:has-text("תרגם לספרדית")'); pb.wait_for_timeout(500)
    check('android translation via bridge', pb.locator('.stage .es:has-text("baño")').count() == 1)
    pb.click('button:has-text("שמור ל")'); pb.wait_for_timeout(200)
    pb.click('button:has-text("אמור בעברית")'); pb.wait_for_timeout(400)
    check('android hebrew speech via bridge', pb.evaluate("() => document.querySelector('textarea').value") == 'איפה השירותים')
    # android speech exercise with recognition through bridge
    pb.evaluate("() => { ASR.check().then(() => startSpeakPractice([Object.keys(ITEMS).find(id => ITEMS[id].es === 'Hola')])); }"); pb.wait_for_timeout(500)
    pb.click('.mic'); pb.wait_for_timeout(400)
    check('android pronunciation check via bridge', pb.locator('.fb:has-text("שמעתי")').count() == 1)
    pb.evaluate("() => abortRun()")
    B.shot('and_home') if pb.evaluate("go('/home')") is None else None
    pb.wait_for_timeout(300); B.shot('and_home')
    # sync A -> B
    pa.evaluate("go('/sync')"); pa.wait_for_timeout(200); A.shot('sync_pc')
    with pa.expect_download() as dl: pa.click('button:has-text("שלח ל")')
    fa = tempfile.mkdtemp() + '/a.json'; dl.value.save_as(fa)
    check('sync file has kind=sync', json.load(open(fa))['kind'] == 'sync')
    pb.evaluate("go('/sync')"); pb.wait_for_timeout(200); B.shot('sync_android')
    pb.set_input_files('input[type=file]', fa); pb.wait_for_timeout(400)
    check('B merge modal', pb.locator('#modal:has-text("הסנכרון הושלם")').count() == 1, pb.locator('#modal').inner_text()[:200] if pb.locator('#modal').count() else '')
    pb.click('#modal button:has-text("שלח בחזרה")'); pb.wait_for_timeout(200)
    sh = pb.evaluate("() => window.__calls.share"); check('B shares sync file back', len(sh) == 1 and sh[0][0].startswith('sync-phone'), [x[0] for x in sh])
    fb = tempfile.mkdtemp() + '/b.json'; open(fb, 'w').write(sh[-1][1])
    pa.evaluate("go('/sync')"); pa.wait_for_timeout(200); pa.set_input_files('input[type=file]', fb); pa.wait_for_timeout(400)
    pa.click('#modal button:has-text("אחר כך")'); pa.wait_for_timeout(200)
    sa, sb = state(pa), state(pb)
    for k in sa: check('identical after sync: ' + k, sa[k] == sb[k], (sa[k][:5], sb[k][:5]))
    check('both have both lessons', 'u12l1' in sa['les'] and 'u12l2' in sa['les'])
    # idempotent: syncing again changes nothing
    with pa.expect_download() as dl2: pa.click('button:has-text("שלח ל")')
    fa2 = tempfile.mkdtemp() + '/a2.json'; dl2.value.save_as(fa2)
    pb.set_input_files('input[type=file]', fa2); pb.wait_for_timeout(300)
    check('second sync says up to date', pb.locator('#modal:has-text("הכול כבר היה מעודכן")').count() == 1)
    pb.click('#modal button:has-text("אחר כך")')
    # android export backup uses share sheet
    pb.evaluate("() => exportData()"); check('android backup via share', pb.evaluate("() => window.__calls.share.length") == 2)
    # android full visual pass of main screens
    over = []
    for r in ['/home','/lessons','/practice','/topics','/words','/mine','/numbers','/translate','/sync','/settings','/check','/setup','/more','/driver']:
        pb.evaluate("r => go(r)", r); pb.wait_for_timeout(250)
        ov = pb.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        if ov > 1: over.append((r, ov))
    check('android: no horizontal overflow on any screen', not over, over)
    pb.evaluate("go('/check')"); pb.wait_for_timeout(300); B.shot('and_check')
    check('android check lists bridge voices', pb.locator('text=es-es-x-eea-local').count() >= 1)
    errs = A.errors + B.errors + A.csp_violations() + B.csp_violations() + A.bad_logs() + B.bad_logs()
    check('no errors / csp', not errs, errs[:4])
    A.close(); B.close()
print('FAILS:', fails)

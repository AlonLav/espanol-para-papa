"""Phone version: native Google sign-in through the bridge -> Firebase -> Firestore sync; cancel handled; AI builder works."""
from helpers import *
import json, re
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, '' if c else i, flush=True)
    if not c: fails.append(n)
SITE = 'https://never.example/'
WEB = ''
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
    shareFile: (name, content) => { window.__calls.share.push([name, content]); },
    gsiAvailable: () => 'yes',
    googleSignIn: (id, client) => { window.__calls.gsi = (window.__calls.gsi||[]).concat([client]); setTimeout(() => window.__ab.gsi(id, window.__gsiCancel ? '' : 'GOOGLE_ID_TOKEN', window.__gsiCancel ? 'cancel:x' : ''), 30); },
    googleSignOut: () => { window.__calls.out = 1; }
  };
})();
"""
DB = {}           # firestore docs, shared by both "devices"
CALLS = []
GSI = """window.google={accounts:{id:{initialize(o){window.__gcb=o.callback;},renderButton(el){const b=document.createElement('button');b.className='mock-gsi';b.textContent='Sign in with Google';b.onclick=()=>window.__gcb({credential:'GOOGLE_ID_TOKEN'});el.append(b);},prompt(){},disableAutoSelect(){}}}};"""
AI_OUT = {"ok": True, "title": "יין בגולן", "icon": "🍷", "phrases": [
    {"es": "el vino tinto", "he": "היין האדום", "tip": ""}, {"es": "la bodega", "he": "היקב"}, {"es": "la uva", "he": "הענב"},
    {"es": "En el Golán hay muchas bodegas.", "he": "בגולן יש הרבה יקבים."}, {"es": "¿Quieren probar un vino de aquí?", "he": "רוצים לטעום יין מקומי?"},
    {"es": "Llame al 0541234567", "he": "התקשר"}, {"es": "<script>x</script>", "he": "רע"}, {"es": "Salud!", "he": "לחיים!"}],
    "talk": [{"es": "¿Les gusta el vino?", "he": "אתם אוהבים יין?"}, {"es": "¿Qué vino toman en España?", "he": "איזה יין שותים בספרד?"}]}
def handler(route):
    u = route.request.url; m = route.request.method; CALLS.append((m, u))
    if u.startswith(SITE):
        path = u[len(SITE):].split('?')[0].split('#')[0] or 'index.html'
        ct = {'html': 'text/html', 'js': 'text/javascript', 'webmanifest': 'application/manifest+json', 'png': 'image/png'}[path.rsplit('.', 1)[-1]]
        return route.fulfill(status=200, body=open(WEB + path, 'rb').read(), headers={'content-type': ct})
    if 'accounts.google.com/gsi/client' in u: return route.fulfill(status=200, body=GSI, headers={'content-type': 'text/javascript', 'access-control-allow-origin': '*'})
    cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json'}
    if m == 'OPTIONS': return route.fulfill(status=204, headers=cors)
    if 'signInWithIdp' in u:
        b = json.loads(route.request.post_data)
        ok = 'id_token=GOOGLE_ID_TOKEN' in b['postBody'] and 'providerId=google.com' in b['postBody']
        return route.fulfill(status=200 if ok else 400, body=json.dumps({'localId': 'UIDabc123', 'idToken': 'FB_TOKEN', 'refreshToken': 'RT1', 'expiresIn': '3600'}), headers=cors)
    if 'securetoken' in u: return route.fulfill(status=200, body=json.dumps({'id_token': 'FB_TOKEN', 'refresh_token': 'RT1', 'expires_in': '3600', 'user_id': 'UIDabc123'}), headers=cors)
    if 'firestore.googleapis.com' in u:
        if route.request.headers.get('authorization') != 'Bearer FB_TOKEN': return route.fulfill(status=403, body='{}', headers=cors)
        key = u.split('/documents/')[1]
        if m == 'GET':
            if key not in DB: return route.fulfill(status=404, body='{}', headers=cors)
            return route.fulfill(status=200, body=json.dumps(DB[key]), headers=cors)
        if m == 'PATCH':
            DB[key] = json.loads(route.request.post_data); return route.fulfill(status=200, body=json.dumps(DB[key]), headers=cors)
    if 'generativelanguage' in u:
        hdr = route.request.headers.get('x-goog-api-key', '')
        okk = hdr.startswith('AQ.') and len(hdr) > 30
        body = json.loads(route.request.post_data)
        prompt_ok = 'Golán' in json.dumps(body, ensure_ascii=False) or 'גולן' in json.dumps(body, ensure_ascii=False)
        return route.fulfill(status=200 if okk else 403, body=json.dumps({'candidates': [{'content': {'parts': [{'text': json.dumps(AI_OUT, ensure_ascii=False)}]}}], 'promptOk': prompt_ok}), headers=cors)
    return route.fulfill(status=404, body='')

with sync_playwright() as p:
    s = Session(p, init=BRIDGE, width=390, height=844); pg = s.page
    s.ctx.route('https://**/*', handler)
    s.open(); pg.evaluate("() => { S.profile.onboarded = true; lp('u1l1').done = true; save(true); }")
    pg.evaluate("go('/sync')"); pg.wait_for_timeout(300)
    check('phone shows Google button', pg.locator('button:has-text("התחבר עם גוגל")').count() == 1)
    pg.evaluate("window.__gsiCancel = true"); pg.click('button:has-text("התחבר עם גוגל")'); pg.wait_for_timeout(400)
    check('cancel: stays signed out, no error', not pg.evaluate('CLOUD.status().on') and not s.errors)
    pg.evaluate("window.__gsiCancel = false"); pg.click('button:has-text("התחבר עם גוגל")'); pg.wait_for_timeout(1500)
    check('native sign-in used web client id', pg.evaluate('window.__calls.gsi[1]').startswith('385238620484-a9oa'))
    check('signed in + pushed', pg.evaluate('CLOUD.status().on') and 'users/UIDabc123/data/state' in DB)
    check('screen shows connected', pg.locator('text=מחובר לחשבון גוגל').count() == 1)
    pg.evaluate("go('/aitopic')"); pg.wait_for_timeout(300)
    pg.fill('input[aria-label="נושא חדש"]', 'יין ברמת הגולן'); pg.click('button:has-text("בנה נושא")'); pg.wait_for_timeout(1500)
    check('AI works on phone', pg.locator('text=¿Les gusta el vino?').count() > 0)
    pg.evaluate("go('/sync')"); pg.wait_for_timeout(300)
    pg.click('button:has-text("נתק במכשיר הזה")'); pg.wait_for_timeout(200); pg.click('#modal button:has-text("נתק")'); pg.wait_for_timeout(300)
    check('sign out calls native clear', pg.evaluate('window.__calls.out') == 1)
    check('no errors/csp', not s.errors and not s.csp_violations(), (s.errors, s.csp_violations()[:2]))
    s.shot('t21_android'); s.close()
print('FAILS:', fails)

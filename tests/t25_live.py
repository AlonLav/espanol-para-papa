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
DB = {}
CHATS = []
TRS = []
OFFLINE_AI = False           # firestore docs, shared by both "devices"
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
    if 'generativelanguage' in u and 'Translate what a Spanish-speaking tourist' in (route.request.post_data or ''):
        b = json.loads(route.request.post_data); TRS.append(b['contents'][0]['parts'][0]['text'])
        return route.fulfill(status=200, body=json.dumps({'candidates': [{'content': {'parts': [{'text': json.dumps({'he': 'כמה זמן לוקח להגיע לים המלח?'}, ensure_ascii=False)}]}}]}), headers={'access-control-allow-origin': '*', 'content-type': 'application/json'})
    if 'generativelanguage' in u and 'You translate for an Israeli' in (route.request.post_data or ''):
        b = json.loads(route.request.post_data); TRS.append(b['contents'][0]['parts'][0]['text'])
        if OFFLINE_AI: return route.fulfill(status=503, body='{}', headers={'access-control-allow-origin': '*'})
        out = {'es': 'Llegamos al hotel en diez minutos.', 'back_he': 'אנחנו מגיעים למלון בעוד עשר דקות.', 'note_he': ''}
        return route.fulfill(status=200, body=json.dumps({'candidates': [{'content': {'parts': [{'text': json.dumps(out, ensure_ascii=False)}]}}]}), headers={'access-control-allow-origin': '*', 'content-type': 'application/json'})
    if 'generativelanguage' in u and 'systemInstruction' in (route.request.post_data or ''):
        b = json.loads(route.request.post_data); n = len(b['contents'])
        CHATS.append(b)
        out = {'reply_es': '¡Hola! Acabamos de llegar. ¿Cuánto tiempo tarda el viaje?' if n == 1 else 'Perfecto, gracias. ¿Y qué podemos ver hoy?', 'reply_he': 'שלום! הגענו עכשיו. כמה זמן לוקחת הנסיעה?',
               'feedback_he': 'יפה מאוד!' if n > 1 else '', 'better_es': 'Son cuarenta minutos.' if n > 1 else '', 'suggest_es': 'Son cuarenta minutos más o menos.', 'suggest_he': 'בערך ארבעים דקות.', 'done': False}
        return route.fulfill(status=200, body=json.dumps({'candidates': [{'content': {'parts': [{'text': json.dumps(out, ensure_ascii=False)}]}}]}), headers={'access-control-allow-origin': '*', 'content-type': 'application/json'})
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
    s.open(); pg.evaluate("() => { S.profile.onboarded = true; save(true); go('/more'); }"); pg.wait_for_timeout(300)
    pg.evaluate("""() => { window.__said = {'he-IL': ['אנחנו מגיעים למלון בעוד עשר דקות'], 'es-ES': ['¿Cuánto tiempo se tarda al Mar Muerto?']}; window.__langs = [];
      window.AndroidBridge.asrStart = (id, lang) => { window.__langs.push(lang); const q = window.__said[lang]; const t = q && q.length ? q.shift() : ''; setTimeout(() => t ? window.__ab.asr(id, JSON.stringify([t])) : window.__ab.asr(id, '[]'), 60); }; }""")
    pg.locator('.tile').first.click(); pg.wait_for_timeout(500)
    check('interpreter opened', pg.locator('.live-me').count() == 1 and pg.locator('.live-guest').count() == 1)
    pg.click('.live-me'); pg.wait_for_timeout(1500)
    sp = pg.evaluate('window.__calls.speak')
    check('my Hebrew -> Spanish spoken aloud', any(t == 'Llegamos al hotel en diez minutos.' and l.startswith('es') for t, l, v in sp), sp[-2:])
    check('transcript shows both', pg.locator('.bub.me >> text=אנחנו מגיעים למלון').count() == 1 and pg.locator('.bub.me >> text=Llegamos al hotel').count() == 1)
    pg.click('.live-guest'); pg.wait_for_timeout(1500)
    sp = pg.evaluate('window.__calls.speak')
    check('guest Spanish -> Hebrew read with Hebrew voice', any('ים המלח' in t and l.startswith('he') for t, l, v in sp), sp[-2:])
    check('listened in the right languages', pg.evaluate('window.__langs') == ['he-IL', 'es-ES'], pg.evaluate('window.__langs'))
    # continuous mode: me -> guest -> me(empty) -> me(empty) -> stops
    pg.evaluate("() => { window.__said['he-IL'] = ['תודה רבה']; window.__said['es-ES'] = ['Muchas gracias a usted']; window.__langs = []; }")
    pg.click('button:has-text("שיחה רציפה")'); pg.wait_for_timeout(4500)
    check('continuous mode alternates turns', pg.evaluate('window.__langs')[:2] == ['he-IL', 'es-ES'], pg.evaluate('window.__langs'))
    check('continuous mode stops after silence', not pg.evaluate('LIVE.auto') and not pg.evaluate('LIVE.on'))
    check('4 turns in transcript', pg.locator('.bub').count() == 4, pg.locator('.bub').count())
    pg.click('button:has-text("שמור את המשפטים שלי")'); pg.wait_for_timeout(200)
    check('my sentences saved', pg.evaluate("S.custom.some(c => c.title === 'מהמתורגמן' && c.items.length === 2)"))
    check('transcript not stored in progress', 'Muchas gracias a usted' not in pg.evaluate('localStorage.getItem("epp.v1")'))
    pg.evaluate("go('/home')"); pg.wait_for_timeout(200)
    check('leaving stops the session', not pg.evaluate('LIVE.auto'))
    check('no errors/csp', not s.errors and not s.csp_violations(), (s.errors, s.csp_violations()[:2]))
    pg.evaluate("go('/live')"); pg.wait_for_timeout(400); s.shot('t25_live'); s.close()
print('FAILS:', fails)

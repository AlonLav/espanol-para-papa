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
    for mode in ('android', 'desk'):
        s = Session(p, init=BRIDGE if mode == 'android' else INIT, width=390 if mode == 'android' else 1100, height=844); pg = s.page
        s.ctx.route('https://**/*', handler)
        s.open(); pg.evaluate("() => { S.profile.onboarded = true; save(true); go('/more'); }"); pg.wait_for_timeout(300)
        first = pg.locator('.tile').first.inner_text()
        check(mode+' More: מתורגמן, then תרגום עברית ספרדית, then מצב נהג', 'מתורגמן' in first and 'תרגום עברית ספרדית' in pg.locator('.tile').nth(1).inner_text() and 'מצב נהג' in pg.locator('.tile').nth(2).inner_text(), first)
        pg.locator('.tile').nth(1).click(); pg.wait_for_timeout(600)
        if mode == 'android':
            check('android: big Hebrew mic', pg.locator('.interp-mic').count() == 1)
            pg.evaluate("window.__heard = 'אנחנו מגיעים למלון בעוד עשר דקות'")
            pg.evaluate("""() => { const A = window.AndroidBridge; A.asrStart = (id, lang) => { window.__asrLang = lang; setTimeout(() => window.__ab.asr(id, JSON.stringify([window.__heard])), 50); }; }""")
            pg.click('.interp-mic'); pg.wait_for_timeout(1200)
            check('android: listened in Hebrew', pg.evaluate('window.__asrLang') == 'he-IL', pg.evaluate('window.__asrLang'))
        else:
            pg.fill('textarea[aria-label="מה לתרגם"]', 'אנחנו מגיעים למלון בעוד עשר דקות'); pg.click('button:has-text("תרגם לספרדית")'); pg.wait_for_timeout(1200)
        check(mode+' Spanish shown + back-translation', pg.locator('.interp-res >> text=Llegamos al hotel en diez minutos.').count() >= 1 and pg.locator('text=בדיקה, מה זה אומר').count() == 1)
        check(mode+' only the Hebrew text was sent', TRS and TRS[-1] == 'אנחנו מגיעים למלון בעוד עשר דקות', TRS[-1:])
        check(mode+' transliteration shown', pg.locator('.interp-res .tr').count() == 1)
        pg.click('button:has-text("הצג לאורח")'); pg.wait_for_timeout(200)
        check(mode+' big screen for the guest', pg.locator('.modal-full .guest-es').count() == 1)
        pg.click('.modal-full button:has-text("סגור")'); pg.wait_for_timeout(100)
        pg.click('.interp-res button:has-text("שמור")'); pg.wait_for_timeout(100)
        check(mode+' saved to my translations', pg.evaluate("S.custom.some(c => c.title === 'התרגומים שלי')"))
        # AI down -> offline fallback (on-device MT or ready phrase)
        OFFLINE_AI = True
        pg.fill('textarea[aria-label="מה לתרגם"]', 'איפה השירותים'); pg.click('button:has-text("תרגם לספרדית")'); pg.wait_for_timeout(8000)
        check(mode+' fallback when AI is down', pg.locator('.interp-res').count() == 1 and pg.locator('.li').count() >= 1)
        OFFLINE_AI = False
        check(mode+' no errors/csp', not s.errors and not s.csp_violations(), (s.errors, s.csp_violations()[:2]))
        s.shot('t24_'+mode); s.close()
print('FAILS:', fails)

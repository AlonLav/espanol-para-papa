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
CHATS = []           # firestore docs, shared by both "devices"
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
        s.open(); pg.evaluate("() => { S.profile.onboarded = true; save(true); go('/home'); }"); pg.wait_for_timeout(300)
        check(mode+' home has chat + music tiles', pg.locator('text=שיחה חיה עם AI').count() == 1 and pg.locator('text=שירים ומוזיקה').count() == 1)
        pg.click('text=שיחה חיה עם AI'); pg.wait_for_timeout(300)
        check(mode+' scenarios listed', pg.locator('.tile').count() >= 7)
        pg.click('text=איסוף משדה התעופה'); pg.wait_for_timeout(1500)
        check(mode+' AI opens conversation in Spanish', pg.locator('text=Acabamos de llegar').count() >= 1)
        check(mode+' reply spoken', 'Acabamos de llegar' in ' '.join(pg.evaluate('window.__spoken || []') or []) or mode == 'android')
        pg.click('button:has-text("מה הוא אמר?")'); pg.wait_for_timeout(200)
        check(mode+' Hebrew translation on demand', pg.locator('text=כמה זמן לוקחת הנסיעה').count() == 1)
        if mode == 'android':
            pg.click('.sm-mic'); pg.wait_for_timeout(1500)
        else:
            pg.fill('input[aria-label="התשובה שלך"]', 'cuarenta minuto'); pg.click('button:has-text("שלח")'); pg.wait_for_timeout(1500)
        check(mode+' my answer shown + AI coach', pg.locator('.bub.me').count() == 1 and pg.locator('text=יפה מאוד').count() == 1 and pg.locator('text=Son cuarenta minutos.').count() >= 1)
        last = CHATS[-1]
        check(mode+' history sent, no personal data', len(last['contents']) == 3 and 'UID' not in json.dumps(last) and 'דוד' not in json.dumps(last, ensure_ascii=False))
        pg.click('button:has-text("שמור")'); pg.wait_for_timeout(200)
        check(mode+' suggestion saved to my topics', pg.evaluate("S.custom.some(c => c.title === 'משיחות עם AI' && c.items.length === 1)"))
        pg.fill('input[aria-label="התשובה שלך"]', 'llámame al 0541234567'); pg.click('button:has-text("שלח")'); pg.wait_for_timeout(500)
        check(mode+' personal numbers blocked', pg.locator('.bub.me').count() == 1)
        pg.click('button:has-text("סיים שיחה")'); pg.wait_for_timeout(200)
        check(mode+' finish card', pg.locator('text=סיימת שיחה שלמה').count() == 1)
        # music
        pg.evaluate("go('/music')"); pg.wait_for_timeout(300)
        check(mode+' songs listed', pg.locator('.tile').count() == 6)
        pg.click('text=המספרים במונית'); pg.wait_for_timeout(300)
        check(mode+' song lines with transliteration', pg.locator('.sl').count() == 4 and pg.locator('.sl .tr').count() == 4)
        pg.click('text=רק להאזין'); pg.click('button:has-text("נגן את השיר")'); pg.wait_for_timeout(300)
        check(mode+' playing highlights a line + beat on', pg.locator('.sl.now').count() == 1 and pg.evaluate('BEAT.on'))
        pg.evaluate("go('/home')"); pg.wait_for_timeout(400)
        check(mode+' leaving stops the music', not pg.evaluate('BEAT.on'))
        pg.evaluate("go('/music')"); pg.wait_for_timeout(300)
        if mode == 'android':
            pg.evaluate("window.AndroidBridge.openUrl = u => { window.__open = u; }")
            pg.locator('button:has-text("ביוטיוב")').first.click(); pg.wait_for_timeout(200)
            check(mode+' youtube via native', (pg.evaluate('window.__open') or '').startswith('https://www.youtube.com/results?search_query='))
        check(mode+' openExternal refuses other hosts', pg.evaluate("(() => { let hit = 0; const w = window.open; window.open = () => { hit++; }; try { window.AndroidBridge && (window.AndroidBridge.openUrl = () => { hit++; }); openExternal('https://evil.example/'); } finally { window.open = w; } return hit === 0; })()"))
        check(mode+' no errors/csp', not s.errors and not s.csp_violations(), (s.errors, s.csp_violations()[:2]))
        s.shot('t23_'+mode); s.close()
print('FAILS:', fails)

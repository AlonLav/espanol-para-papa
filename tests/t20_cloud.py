"""Hosted (web) version: Google sign-in -> Firebase auth -> Firestore auto-sync between two devices, and the AI topic builder.
All Google endpoints are mocked; nothing leaves the machine."""
from helpers import *
import json, re, threading
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, '' if c else i, flush=True)
    if not c: fails.append(n)
SITE = 'https://alonlav.github.io/espanol-para-papa-web/'
WEB = '/home/claude/spanish-app/dist/web/'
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
def dev(p, w=1100, h=900):
    s = Session(p, width=w, height=h)
    s.ctx.route('**/*', handler)
    s.page.goto(SITE); s.page.wait_for_timeout(500)
    return s
with sync_playwright() as p:
    A = dev(p); pa = A.page
    check('web build loads over https', pa.evaluate('location.protocol') == 'https:' and pa.evaluate('!!document.querySelector("link[rel=manifest]")'))
    pa.evaluate("() => { S.profile.onboarded = true; S.profile.name = 'דוד'; save(true); }")
    pa.evaluate("go('/home')"); pa.wait_for_timeout(300)
    check('home suggests Google sync', pa.locator('text=סנכרון אוטומטי').count() > 0)
    # some progress on device A
    pa.evaluate("() => { lp('u1l1').done = true; lp('u1l1').best = 90; S.srs[LESSONS[0].items[0].id] = {b:2,d:Date.now(),r:1,l:0,n:3,ok:3,t:Date.now(),p:80}; save(true); }")
    pa.evaluate("go('/sync')"); pa.wait_for_timeout(600)
    check('google button rendered', pa.locator('.mock-gsi').count() == 1)
    pa.click('.mock-gsi'); pa.wait_for_timeout(1500)
    st = pa.evaluate('CLOUD.status()')
    check('signed in after Google button', st['on'] and st['last'] > 0, st)
    key = 'users/UIDabc123/data/state'
    check('progress written to own user doc', key in DB and 'u1l1' in DB[key]['fields']['json']['stringValue'], list(DB))
    stored = pa.evaluate("localStorage.getItem('epp.cloud')")
    check('only uid + token stored locally (no email/name)', '@' not in stored and 'uid' in stored, stored)
    check('backup export has no cloud token', 'RT1' not in pa.evaluate("JSON.stringify(S)"))
    # device B: fresh, signs in, pulls
    B = dev(p, 390, 844); pb = B.page
    pb.evaluate("() => { S.profile.onboarded = true; save(true); }")
    pb.evaluate("() => saveMine('Buenas noches a todos', 'לילה טוב לכולם', 'התרגומים שלי')")
    pb.evaluate("go('/sync')"); pb.wait_for_timeout(600); pb.click('.mock-gsi'); pb.wait_for_timeout(1800)
    rb = pb.evaluate("() => ({done: lp('u1l1').done, best: lp('u1l1').best, name: S.profile.name, mine: S.custom.map(c=>c.title)})")
    check('device B received A progress', rb['done'] and rb['best'] == 90 and rb['name'] == 'דוד', rb)
    check('B phrase pushed to cloud', 'Buenas noches a todos' in DB[key]['fields']['json']['stringValue'])
    # A picks up B's phrase automatically when it comes back to the app
    pa.evaluate("CLOUD.syncNow()"); pa.wait_for_timeout(1200)
    ra = pa.evaluate("() => S.custom.map(c=>c.title)")
    check('A auto-merged B phrase topic', 'התרגומים שלי' in ra, ra)
    # no ping-pong: a quiet sync does not write again
    pa.evaluate("CLOUD.syncNow()"); pa.wait_for_timeout(800); pb.evaluate("CLOUD.syncNow()"); pb.wait_for_timeout(800)  # converge
    n0 = len([c for c in CALLS if c[0] == 'PATCH'])
    pa.evaluate("CLOUD.syncNow()"); pa.wait_for_timeout(800); pb.evaluate("CLOUD.syncNow()"); pb.wait_for_timeout(800)
    n1 = len([c for c in CALLS if c[0] == 'PATCH'])
    check('no needless writes when nothing changed', n1 == n0, (n0, n1))
    # change on A -> pushed automatically after a few seconds
    pa.evaluate("() => { lp('u1l2').done = true; save(true); }"); pa.wait_for_timeout(7500)
    check('change auto-pushed (debounced)', '"u1l2"' in DB[key]['fields']['json']['stringValue'])
    # malicious remote doc is sanitized
    bad = json.loads(DB[key]['fields']['json']['stringValue']); bad['profile']['name'] = '<img src=x onerror=alert(1)>'; bad['custom'].append({'id': 'cx', 'title': '<b>x</b>', 'items': ['zzz']}); bad['updated'] = 9e12
    DB[key]['fields']['json']['stringValue'] = json.dumps(bad)
    pb.evaluate("CLOUD.syncNow()"); pb.wait_for_timeout(1200)
    rn = pb.evaluate("S.profile.name")
    check('remote data sanitized', '<' not in rn and pb.evaluate("S.custom.every(c => !/[<>]/.test(c.title))"), rn)
    # AI topic builder
    pa.evaluate("go('/mine')"); pa.wait_for_timeout(300)
    pa.click('text=נושא חדש עם בינה מלאכותית'); pa.wait_for_timeout(300)
    pa.fill('input[aria-label="נושא חדש"]', 'יין ברמת הגולן'); pa.click('button:has-text("בנה נושא")'); pa.wait_for_timeout(1500)
    check('AI preview shown', pa.locator('text=¿Quieren probar un vino de aquí?').count() > 0)
    check('AI bad lines filtered (phone, script)', pa.locator('text=0541234567').count() == 0 and pa.locator('text=<script>').count() == 0)
    pa.click('button:has-text("שמור ולמד")'); pa.wait_for_timeout(500)
    c = pa.evaluate("() => { const c = S.custom.find(x => x.src === 'ai'); return c && {t: c.title, n: c.items.length, h: location.hash}; }")
    check('AI topic saved as my topic', c and c['t'] == 'יין בגולן' and c['n'] >= 7 and c['h'].startswith('#/minet/'), c)
    gcalls = [u for m, u in CALLS if 'generativelanguage' in u and m == 'POST']
    check('AI called once with a model', len(gcalls) == 1 and ':generateContent' in gcalls[0], gcalls)
    # sign out
    pa.evaluate("go('/sync')"); pa.wait_for_timeout(400)
    pa.on('dialog', lambda d: d.accept())
    pa.click('button:has-text("נתק במכשיר הזה")'); pa.wait_for_timeout(200); pa.click('#modal button:has-text("נתק")'); pa.wait_for_timeout(400)
    check('signed out clears token', pa.evaluate("localStorage.getItem('epp.cloud')") is None and not pa.evaluate('CLOUD.status().on'))
    other = [u for m, u in CALLS if not re.match(r'https://(alonlav\.github\.io/espanol-para-papa-web/|accounts\.google\.com/gsi/|firestore\.googleapis\.com/|identitytoolkit\.googleapis\.com/|securetoken\.googleapis\.com/|generativelanguage\.googleapis\.com/)', u)]
    check('no other hosts contacted', not other, other[:5])
    errs = A.errors + B.errors
    check('no JS errors / CSP', not errs and not A.csp_violations() and not B.csp_violations(), (errs, A.csp_violations()[:3], B.csp_violations()[:3]))
    A.shot('t20_cloud_A'); B.shot('t20_cloud_B')
    A.close(); B.close()
print('FAILS:', fails)

# -*- coding: utf-8 -*-
"""Assemble the single-file app: content -> JSON, src/* -> inline script/style, CSP hashes."""
import base64, glob, hashlib, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'build'))
import contentlib, guide_data

ALLOWED_TAGS = contentlib.TAGS
APP_VERSION = '1.9.1'

def compact_words(ws):
    return [[w['st']] + w['s'] for w in ws]

def build_data():
    files = sorted(glob.glob(os.path.join(ROOT, 'content', 'units_*.txt'))) + sorted(glob.glob(os.path.join(ROOT, 'content', 'topics_*.txt'))) + sorted(glob.glob(os.path.join(ROOT, 'content', 'bank_*.txt')))
    ctx = contentlib.parse_files(files)
    contentlib.check_structure(ctx)
    errs = [i for i in ctx.issues if i[0] == 'ERROR']
    if errs:
        for e in errs: print(e)
        raise SystemExit('content has errors')
    items = {}
    for iid, r in ctx.items.items():
        o = {'es': r['es'], 'he': r['he'], 'w': compact_words(r['w'])}
        if r.get('tip'): o['tip'] = r['tip']
        tg = [t for t in r.get('tags', []) if t in ALLOWED_TAGS]
        if tg: o['tags'] = tg
        items[iid] = o
    def sent(s):
        o = {'es': s['es'], 'he': s['he'], 'w': compact_words(s['w'])}
        if 'r' in s: o['r'] = s['r']
        if 'q' in s: o['q'] = s['q']
        return o
    def num(u): return int(re.sub(r'\D', '', u['id']) or 0)
    units = []
    for u in sorted(ctx.units, key=lambda u: (u['order'] if u.get('order') is not None else (num(u) + 1) * 10, num(u))):
        units.append({'id': u['id'], 'title': u['title'], 'es': u['es'], 'icon': u['icon'], 'desc': u['desc'],
                      'lessons': [{'id': l['id'], 'title': l['title'], 'goal': l['goal'], 'intro': l['intro'], 'items': l['items'], 'hw': l['homework']} for l in u['lessons']],
                      'dialogs': [{'id': d['id'], 'title': d['title'], 'situation': d['situation'], 'turns': [sent(t) for t in d['turns']]} for d in u['dialogs']]})
    topics = []
    for t in sorted(ctx.topics, key=num):
        topics.append({'id': t['id'], 'title': t['title'], 'es': t['es'], 'icon': t['icon'], 'tags': t['tags'], 'blurb': t['blurb'],
                       'core': t['core'], 'extra': t['extra'],
                       'explain': [sent(x) for x in t['explain']],
                       'simplify': [{'long': sent(x['long']), 'short': sent(x['short'])} for x in t['simplify']]})
    banks = [{'id': b['id'], 'title': b['title'], 'es': b['es'], 'icon': b['icon'], 'kw': b['kw'], 'items': b['items']} for b in sorted(ctx.banks, key=num)]
    # guide items (cognates etc.) get words too
    import eslib
    def gi(es): return compact_words(eslib.words_info(es))
    g = guide_data.GUIDE
    for card in g['difficulties']:
        for ex in card['examples']: ex['w'] = gi(ex['es'])
    for card in g['cognates']: card['w'] = gi(card['es'])
    for row in g['dialects']:
        for v in row['variants']: v['w'] = gi(v['es'])
    for ff in g['falsefriends']: ff['w'] = gi(ff['es'])
    data = {'v': 1, 'appVersion': APP_VERSION, 'units': units, 'topics': topics, 'banks': banks, 'items': items, 'guide': g, 'interests': guide_data.INTERESTS, 'lex': eslib.LEX_RAW}
    return data

PUNCT = re.compile(r'[¿?¡!,.;:"“”()«»…—–]')
def akey(t):
    import unicodedata
    return re.sub(r'\s+', ' ', unicodedata.normalize('NFC', t).strip()).lower()
def hash8(t):
    h = 0x811c9dc5
    for cu in t.encode('utf-16-le').hex() and [int.from_bytes(t.encode('utf-16-le')[i:i+2], 'little') for i in range(0, len(t.encode('utf-16-le')), 2)]:
        h ^= cu; h = (h * 0x01000193) & 0xffffffff
    return '%08x' % h
def gen_sentences(data):
    """All sentences the in-app sentence builder can produce (same JS code, run with node) so they get recorded too."""
    import subprocess, tempfile
    src = open(os.path.join(ROOT, 'src', '45_views_c.js'), encoding='utf-8').read()
    seg = src[src.index('/* concrete nouns only'):src.index('function genSentences')]
    tmp = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf-8'); json.dump(data, tmp, ensure_ascii=False); tmp.close()
    js = ("const D=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));const ITEMS=D.items;for(const id in ITEMS)ITEMS[id].id=id;"
          "const BANKS=D.banks,TOPICS=D.topics;" + seg +
          ";console.log(JSON.stringify(allGenSentences([...BANKS.flatMap(b=>b.items),...TOPICS.flatMap(t=>[...t.core,...t.extra])])));")
    r = subprocess.run(['node', '-e', js, tmp.name], capture_output=True, text=True)
    os.unlink(tmp.name)
    if r.returncode: raise SystemExit('generator export failed: ' + r.stderr[:500])
    return json.loads(r.stdout)

def audio_texts(data):
    texts = []
    for it in data['items'].values(): texts.append(it['es'])
    for u in data['units']:
        for d in u['dialogs']: texts += [t['es'] for t in d['turns']]
    for t in data['topics']:
        texts += [x['es'] for x in t['explain']]; texts += [x['long']['es'] for x in t['simplify']] + [x['short']['es'] for x in t['simplify']]
    g = data['guide']
    for c in g['difficulties']: texts += [e['es'] for e in c['examples']]
    texts += [c['es'] for c in g['cognates']] + [f['es'] for f in g['falsefriends']]
    for r in g['dialects']: texts += [v['es'] for v in r['variants']]
    words = []
    for t in texts:
        for w in t.split():
            w2 = PUNCT.sub('', w)
            if re.search(r'[A-Za-záéíóúüñÁÉÍÓÚÑ0-9]', w2): words.append(w2)
    texts += gen_sentences(data)
    import eslib
    texts += [' '.join(eslib.num_words(i)) for i in range(0, 1001)]
    out, seen = [], set()
    for t in texts + words:
        k = akey(t)
        if k in seen: continue
        seen.add(k); out.append({'text': t.strip(), 'output_file': 'audio/' + hash8(k) + '.wav'})
    return out

SW = """/* offline copy of the app; always tries the network first so updates arrive by themselves */
const C = 'epp-__V__';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png']))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/download/') || u.pathname.endsWith('.pdf')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
});
"""

def main():
    data = build_data()
    al = audio_texts(data)
    os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
    with open(os.path.join(ROOT, 'dist', 'audio-list.jsonl'), 'w', encoding='utf-8') as fh:
        for o in al: fh.write(json.dumps(o, ensure_ascii=False) + '\n')
    print('audio list:', len(al), 'lines')
    j = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    cver = hashlib.sha1(j.encode('utf-8')).hexdigest()[:10]
    css = open(os.path.join(ROOT, 'src', 'app.css'), encoding='utf-8').read()
    parts = sorted(glob.glob(os.path.join(ROOT, 'src', '[0-9]*.js')))
    js = '\n'.join(open(p, encoding='utf-8').read() for p in parts)
    js = js.replace('__CONTENT_VERSION__', cver).replace('__APP_VERSION__', APP_VERSION)
    h_js = base64.b64encode(hashlib.sha256(js.encode('utf-8')).digest()).decode()
    h_css = base64.b64encode(hashlib.sha256(css.encode('utf-8')).digest()).decode()
    tpl = open(os.path.join(ROOT, 'src', 'template.html'), encoding='utf-8').read()
    icon = 'data:image/png;base64,' + base64.b64encode(open(os.path.join(ROOT, 'brand', 'logo-128.png'), 'rb').read()).decode()
    api = "https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://generativelanguage.googleapis.com"
    def page(web):
        gsi = " https://accounts.google.com/gsi/" if web else ""
        csp = ("default-src 'none'; script-src 'sha256-%s'%s; style-src 'sha256-%s'%s; img-src data: blob:%s; media-src blob: file:; "
               "connect-src %s%s; font-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src %s; worker-src %s; manifest-src %s") % (
            h_js, (" https://accounts.google.com/gsi/client" if web else ""), h_css, (" https://accounts.google.com/gsi/style" if web else ""),
            (" 'self' https://*.googleusercontent.com" if web else ""), api, gsi, ("https://accounts.google.com/gsi/" if web else "'none'"), ("'self'" if web else "'none'"), ("'self'" if web else "'none'"))
        head_extra = '<link rel="manifest" href="manifest.webmanifest">\n<meta name="robots" content="noindex, nofollow">\n<meta name="theme-color" content="#0f766e">\n<link rel="apple-touch-icon" href="icon-192.png">' if web else ''
        return tpl.replace('__ICON__', icon).replace('__CSP__', csp).replace('<title>', head_extra + ('\n' if web else '') + '<title>', 1).replace('__CSS__', css).replace('__DATA__', j).replace('__JS__', js)
    html = page(False)
    out = os.path.join(ROOT, 'dist', 'espanol-para-papa.html')
    open(out, 'w', encoding='utf-8').write(html)
    wd = os.path.join(ROOT, 'dist', 'web'); os.makedirs(wd, exist_ok=True)
    open(os.path.join(wd, 'index.html'), 'w', encoding='utf-8').write(page(True))
    import shutil
    for n in ('192', '512'): shutil.copyfile(os.path.join(ROOT, 'brand', 'logo-%s.png' % n), os.path.join(wd, 'icon-%s.png' % n))
    json.dump({'name': 'Español para Papá – ספרדית לאבא', 'short_name': 'ספרדית לאבא', 'lang': 'he', 'dir': 'rtl', 'start_url': './', 'scope': './', 'display': 'standalone',
               'background_color': '#f6f4ee', 'theme_color': '#0f766e', 'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any maskable'}]},
              open(os.path.join(wd, 'manifest.webmanifest'), 'w', encoding='utf-8'), ensure_ascii=False)
    open(os.path.join(wd, 'sw.js'), 'w', encoding='utf-8').write(SW.replace('__V__', APP_VERSION + '-' + cver))
    open(os.path.join(wd, '.nojekyll'), 'w').write('')
    shutil.copyfile(os.path.join(ROOT, 'web_extra', 'install.html'), os.path.join(wd, 'install.html'))
    open(os.path.join(wd, 'robots.txt'), 'w').write('User-agent: *\nDisallow: /\n')
    n_items = len(data['items']); n_les = sum(len(u['lessons']) for u in data['units'])
    print('built', out, '%d KB' % (len(html.encode('utf-8')) // 1024), '| units', len(data['units']), 'lessons', n_les, 'topics', len(data['topics']), 'banks', len(data['banks']), 'items', n_items, '| content', cver)

if __name__ == '__main__':
    main()

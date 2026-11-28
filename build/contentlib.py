# -*- coding: utf-8 -*-
"""Content parser + validator for the Spanish-for-Dad app.

Usage:  python3 build/contentlib.py content/unit_a.txt [more files...]
"""
import hashlib
import re
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import eslib  # noqa: E402

TAGS = {'greet', 'road', 'site', 'food', 'bye', 'fix', 'num', 'time', 'hotel', 'talk', 'respect', 'story'}
HEB = re.compile(r'[\u0590-\u05FF]')
FOREIGN = re.compile(r"(k|w|sh|th|ph|dh|kh|'|’|\d|[^\w\s¿?¡!,.;:\"“”()«»…—–\-áéíóúüñ])", re.I)
OVR_OK = re.compile(r"^[\u0590-\u05FF·ˈ\s]+$")


def norm(es):
    s = es.lower()
    s = re.sub(r"[¿?¡!,.;:\"“”()«»…—–\s-]+", "", s)
    return s


def item_id(es):
    return 'i' + hashlib.sha1(norm(es).encode('utf-8')).hexdigest()[:8]


def kv(line):
    """parse 'key=value | key=value' (after the directive word)"""
    out = {}
    for part in line.split('|'):
        part = part.strip()
        if not part:
            continue
        if '=' in part:
            k, v = part.split('=', 1)
            out[k.strip()] = v.strip()
    return out


class Ctx:
    def __init__(self):
        self.issues = []   # (level, file, lineno, msg)
        self.items = {}
        self.units = []
        self.topics = []
        self.banks = []
        self.guide = []

    def err(self, f, n, msg):
        self.issues.append(('ERROR', f, n, msg))

    def warn(self, f, n, msg):
        self.issues.append(('warn', f, n, msg))


def make_words(es, override, ctx, f, n):
    """tr= overrides are ignored on purpose (hand-written transliteration was error-prone);
    foreign words are handled by the lexicon in eslib.LEX_RAW."""
    if not eslib.LEX:
        eslib._init_lex()
    for w in es.split():
        raw = w.strip("¿?¡!,.;:\"“”()«»…—–")
        if re.fullmatch(r"\d{1,4}|[IVXLC]{2,6}", raw):
            continue
        for part in re.split(r"-", raw.lower().replace("’", "'")):
            part = part.replace("'", "")
            if part in eslib.LEX or not part:
                continue
            if re.search(r"(k|w|sh|th|ph|kh|ts|ff)", part):
                ctx.warn(f, n, "word '%s' looks foreign: add it to eslib.LEX_RAW" % part)
    return eslib.words_info(es)


def add_item(ctx, f, n, line, section):
    fields = [x.strip() for x in line.split('|')]
    if len(fields) < 2:
        ctx.err(f, n, "item needs at least 'es | he': %r" % line)
        return None
    es, he = fields[0], fields[1]
    tip, tags, tr = '', [], None
    for x in fields[2:]:
        if x.startswith('tags='):
            tags = [t.strip() for t in x[5:].split(',') if t.strip()]
        elif x.startswith('tr='):
            tr = x[3:].strip()
        elif x and not tip:
            tip = x
        elif x:
            ctx.err(f, n, "unexpected extra field %r" % x)
    if not re.search(r"[A-Za-záéíóúüñÁÉÍÓÚÑ]", es):
        ctx.err(f, n, "empty Spanish text")
        return None
    if not HEB.search(he):
        ctx.err(f, n, "Hebrew meaning missing/not Hebrew: %r" % he)
    for fld, name, lim in ((es, 'es', 130), (he, 'he', 170), (tip, 'tip', 240)):
        if len(fld) > lim:
            ctx.err(f, n, "%s too long (%d>%d)" % (name, len(fld), lim))
        if re.search(r"[<>]", fld):
            ctx.err(f, n, "%s contains < or >" % name)
    for t in tags:
        if t not in TAGS:
            ctx.warn(f, n, "unknown tag %r (allowed: %s)" % (t, ','.join(sorted(TAGS))))
    iid = item_id(es)
    if iid in ctx.items and ctx.items[iid]['he'] != he:
        iid = 'i' + hashlib.sha1((norm(es) + '|' + he).encode('utf-8')).hexdigest()[:8]
    words = make_words(es, tr, ctx, f, n)
    rec = {'id': iid, 'es': es, 'he': he, 'w': words}
    if tip:
        rec['tip'] = tip
    if tags:
        rec['tags'] = tags
    if iid in ctx.items:
        old = ctx.items[iid]
        if old['he'] != he:
            ctx.warn(f, n, "same Spanish text defined twice with different Hebrew: %r  (%r vs %r)" % (es, old['he'], he))
        # merge tags/tip
        if tip and not old.get('tip'):
            old['tip'] = tip
        if tags:
            old['tags'] = sorted(set(old.get('tags', [])) | set(tags))
    else:
        ctx.items[iid] = rec
    return iid


def sentence(ctx, f, n, es, he, tr=None):
    if not re.search(r"[A-Za-záéíóúüñ]", es) or not HEB.search(he):
        ctx.err(f, n, "sentence needs Spanish and Hebrew: %r | %r" % (es, he))
    words = make_words(es, tr, ctx, f, n)
    return {'es': es, 'he': he, 'w': words}


def parse_files(paths):
    ctx = Ctx()
    for path in paths:
        f = os.path.basename(path)
        cur_unit = cur_lesson = cur_topic = cur_dialog = None
        mode = None
        with open(path, encoding='utf-8') as fh:
            lines = fh.read().split('\n')
        for n, raw in enumerate(lines, 1):
            line = raw.strip()
            if not line or line.startswith('#'):
                continue
            if line.startswith('@'):
                m = re.match(r"@(\w+)\s*(.*)$", line)
                key, rest = m.group(1), m.group(2)
                if key == 'unit':
                    d = kv(rest)
                    for k in ('id', 'title', 'es', 'icon', 'desc'):
                        if k not in d:
                            ctx.err(f, n, "@unit missing %s=" % k)
                    cur_unit = {'id': d.get('id', '?'), 'title': d.get('title', ''), 'es': d.get('es', ''),
                                'icon': d.get('icon', '📘'), 'desc': d.get('desc', ''), 'lessons': [], 'dialogs': [], 'order': int(d['order']) if d.get('order', '').strip().isdigit() else None}
                    ctx.units.append(cur_unit)
                    cur_lesson = cur_topic = cur_dialog = None
                    mode = None
                elif key == 'lesson':
                    d = kv(rest)
                    if cur_unit is None:
                        ctx.err(f, n, "@lesson before @unit"); continue
                    for k in ('id', 'title', 'goal', 'intro'):
                        if k not in d:
                            ctx.err(f, n, "@lesson missing %s=" % k)
                    cur_lesson = {'id': d.get('id', '?'), 'title': d.get('title', ''), 'goal': d.get('goal', ''),
                                  'intro': d.get('intro', ''), 'items': [], 'homework': []}
                    cur_unit['lessons'].append(cur_lesson)
                    cur_dialog = None
                    mode = 'items'
                elif key == 'homework':
                    mode = 'homework'
                elif key == 'dialog':
                    d = kv(rest)
                    if cur_unit is None:
                        ctx.err(f, n, "@dialog before @unit"); continue
                    for k in ('id', 'title', 'situation'):
                        if k not in d:
                            ctx.err(f, n, "@dialog missing %s=" % k)
                    cur_dialog = {'id': d.get('id', '?'), 'title': d.get('title', ''), 'situation': d.get('situation', ''), 'turns': []}
                    cur_unit['dialogs'].append(cur_dialog)
                    cur_lesson = None
                    mode = 'dialog'
                elif key == 'topic':
                    d = kv(rest)
                    for k in ('id', 'title', 'es', 'icon', 'tags', 'blurb'):
                        if k not in d:
                            ctx.err(f, n, "@topic missing %s=" % k)
                    cur_topic = {'id': d.get('id', '?'), 'title': d.get('title', ''), 'es': d.get('es', ''),
                                 'icon': d.get('icon', '📍'), 'tags': [t.strip() for t in d.get('tags', '').split(',') if t.strip()],
                                 'blurb': d.get('blurb', ''), 'core': [], 'extra': [], 'explain': [], 'simplify': []}
                    ctx.topics.append(cur_topic)
                    cur_unit = cur_lesson = cur_dialog = None
                    mode = None
                elif key == 'bank':
                    d = kv(rest)
                    for k in ('id', 'title', 'es', 'icon', 'kw'):
                        if k not in d:
                            ctx.err(f, n, "@bank missing %s=" % k)
                    cur_topic = {'id': d.get('id', '?'), 'title': d.get('title', ''), 'es': d.get('es', ''), 'icon': d.get('icon', '📦'),
                                 'kw': [t.strip() for t in d.get('kw', '').split(',') if t.strip()], 'items': []}
                    ctx.banks.append(cur_topic)
                    cur_unit = cur_lesson = cur_dialog = None
                    mode = 'bank'
                elif key in ('core', 'extra', 'explain', 'simplify'):
                    if cur_topic is None:
                        ctx.err(f, n, "@%s outside @topic" % key); continue
                    mode = key
                else:
                    ctx.err(f, n, "unknown directive @%s" % key)
                continue
            # content lines
            if mode == 'items':
                iid = add_item(ctx, f, n, line, mode)
                if iid:
                    cur_lesson['items'].append(iid)
            elif mode == 'homework':
                if not line.startswith('- '):
                    ctx.err(f, n, "homework lines must start with '- '")
                else:
                    t = line[2:].strip()
                    if not HEB.search(t):
                        ctx.err(f, n, "homework must be Hebrew")
                    cur_lesson['homework'].append(t)
            elif mode == 'dialog':
                m = re.match(r"^([TD]):\s*(.*)$", line)
                if not m:
                    ctx.err(f, n, "dialog lines must start with 'T:' or 'D:'"); continue
                fields = [x.strip() for x in m.group(2).split('|')]
                if len(fields) < 2:
                    ctx.err(f, n, "dialog line needs 'es | he'"); continue
                tr = None
                for x in fields[2:]:
                    if x.startswith('tr='):
                        tr = x[3:].strip()
                s = sentence(ctx, f, n, fields[0], fields[1], tr)
                s['r'] = m.group(1)
                cur_dialog['turns'].append(s)
            elif mode == 'bank':
                iid = add_item(ctx, f, n, line, mode)
                if iid and iid not in cur_topic['items']:
                    cur_topic['items'].append(iid)
            elif mode in ('core', 'extra'):
                iid = add_item(ctx, f, n, line, mode)
                if iid:
                    cur_topic[mode].append(iid)
            elif mode == 'explain':
                m = re.match(r"^Q:\s*(.*)$", line)
                if not m:
                    ctx.err(f, n, "explain lines must start with 'Q:'"); continue
                fields = [x.strip() for x in m.group(1).split('|')]
                if len(fields) < 3:
                    ctx.err(f, n, "Q: needs 'Hebrew prompt | es | he'"); continue
                tr = None
                for x in fields[3:]:
                    if x.startswith('tr='):
                        tr = x[3:].strip()
                if not HEB.search(fields[0]):
                    ctx.err(f, n, "Q prompt must be Hebrew")
                s = sentence(ctx, f, n, fields[1], fields[2], tr)
                s['q'] = fields[0]
                cur_topic['explain'].append(s)
            elif mode == 'simplify':
                m = re.match(r"^S:\s*(.*?)\s*=>\s*(.*)$", line)
                if not m:
                    ctx.err(f, n, "simplify lines: 'S: long es | he => short es | he'"); continue
                a = [x.strip() for x in m.group(1).split('|')]
                b = [x.strip() for x in m.group(2).split('|')]
                if len(a) < 2 or len(b) < 2:
                    ctx.err(f, n, "simplify needs es | he on both sides"); continue
                cur_topic['simplify'].append({'long': sentence(ctx, f, n, a[0], a[1]), 'short': sentence(ctx, f, n, b[0], b[1])})
            else:
                ctx.err(f, n, "line outside any section: %r" % line[:60])
    return ctx


def check_structure(ctx):
    seen = set()
    for u in ctx.units:
        if u['id'] in seen:
            ctx.err('-', 0, "duplicate id %s" % u['id'])
        seen.add(u['id'])
        if not u['lessons']:
            ctx.err('-', 0, "unit %s has no lessons" % u['id'])
        for l in u['lessons']:
            if l['id'] in seen:
                ctx.err('-', 0, "duplicate id %s" % l['id'])
            seen.add(l['id'])
            if not (5 <= len(l['items']) <= 14):
                ctx.warn('-', 0, "lesson %s has %d items (want 5-14)" % (l['id'], len(l['items'])))
            if len(l['homework']) < 2:
                ctx.warn('-', 0, "lesson %s has <2 homework lines" % l['id'])
            if len(l['intro']) > 400:
                ctx.warn('-', 0, "lesson %s intro too long" % l['id'])
        for d in u['dialogs']:
            if d['id'] in seen:
                ctx.err('-', 0, "duplicate id %s" % d['id'])
            seen.add(d['id'])
            t = d['turns']
            if len(t) < 4:
                ctx.warn('-', 0, "dialog %s has <4 turns" % d['id'])
            for k, x in enumerate(t):
                if x['r'] != ('T' if k % 2 == 0 else 'D'):
                    ctx.err('-', 0, "dialog %s must alternate T,D,T,D... (turn %d)" % (d['id'], k + 1))
                    break
    for b in ctx.banks:
        if b['id'] in seen:
            ctx.err('-', 0, "duplicate id %s" % b['id'])
        seen.add(b['id'])
        if not re.fullmatch(r'b\d{2}', b['id']):
            ctx.err('-', 0, "bank id must be bNN: %s" % b['id'])
        if len(b['items']) < 12:
            ctx.warn('-', 0, "bank %s has %d items (want >=12)" % (b['id'], len(b['items'])))
    for t in ctx.topics:
        if t['id'] in seen:
            ctx.err('-', 0, "duplicate id %s" % t['id'])
        seen.add(t['id'])
        if len(t['core']) < 6:
            ctx.warn('-', 0, "topic %s core has %d items (want >=6)" % (t['id'], len(t['core'])))
        if len(t['extra']) < 4:
            ctx.warn('-', 0, "topic %s extra has %d items (want >=4)" % (t['id'], len(t['extra'])))
        if len(t['explain']) < 3:
            ctx.warn('-', 0, "topic %s has %d explain Qs (want >=3)" % (t['id'], len(t['explain'])))
        if len(t['simplify']) < 2:
            ctx.warn('-', 0, "topic %s has %d simplify items (want >=2)" % (t['id'], len(t['simplify'])))


def report(ctx, quiet=False):
    errs = [i for i in ctx.issues if i[0] == 'ERROR']
    warns = [i for i in ctx.issues if i[0] == 'warn']
    for lvl, f, n, msg in ctx.issues:
        print("%s %s:%s  %s" % (lvl, f, n, msg))
    nl = sum(len(u['lessons']) for u in ctx.units)
    print("banks: %d" % len(ctx.banks))
    print("SUMMARY: %d units, %d lessons, %d topics, %d unique items | %d errors, %d warnings" % (
        len(ctx.units), nl, len(ctx.topics), len(ctx.items), len(errs), len(warns)))
    return len(errs)


if __name__ == '__main__':
    paths = sys.argv[1:]
    if not paths:
        print(__doc__)
        sys.exit(2)
    ctx = parse_files(paths)
    check_structure(ctx)
    sys.exit(1 if report(ctx) else 0)

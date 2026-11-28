# -*- coding: utf-8 -*-
"""Spanish syllabifier, stress finder and Hebrew (niqqud) transliterator.

Public API:
    words_info(text, override=None) -> list of {"s": [syllables...], "st": stressed_index_or_-1, "es_syl": n}
    spanish_syllables(word) -> list[str]   (orthographic, for validation)
"""
import re

ACC = {'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ú': 'u'}
CLUSTERS = {'pl', 'pr', 'bl', 'br', 'fl', 'fr', 'cl', 'cr', 'kl', 'kr', 'gl', 'gr', 'tr', 'dr'}

PATACH, SEGOL, HIRIQ, SHVA = 'ַ', 'ֶ', 'ִ', 'ְ'
DAGESH = 'ּ'
GERESH = '׳'
HOLAM_VAV = 'וֹ'      # וֹ
SHURUK = 'וּ'         # וּ


def _tokenize(w):
    """Return list of unit dicts for a lowercase word."""
    units = []
    i, n = 0, len(w)
    while i < n:
        c = w[i]
        nxt = w[i + 1] if i + 1 < n else ''
        if c in 'aeiouáéíóúü':
            base = ACC.get(c, 'u' if c == 'ü' else c)
            units.append({'k': 'V', 's': c, 'v': base, 'acc': c in ACC})
            i += 1
        elif c == 'y':
            if i == n - 1:
                units.append({'k': 'V', 's': 'y', 'v': 'i', 'acc': False, 'ygl': True})
            else:
                units.append({'k': 'C', 's': 'y', 'h': ('', 'י', '')})
            i += 1
        elif c == 'c' and nxt == 'h':
            units.append({'k': 'C', 's': 'ch', 'h': ('', 'צ', GERESH)}); i += 2
        elif c == 'l' and nxt == 'l':
            units.append({'k': 'C', 's': 'll', 'h': ('', 'י', '')}); i += 2
        elif c == 'r' and nxt == 'r':
            units.append({'k': 'C', 's': 'rr', 'h': ('ר', 'ר', '')}); i += 2
        elif c == 'q' and nxt == 'u':
            units.append({'k': 'C', 's': 'qu', 'h': ('', 'ק', '')}); i += 2
        elif c == 'g' and nxt == 'u' and i + 2 < n and w[i + 2] in 'eiéí':
            units.append({'k': 'C', 's': 'gu', 'h': ('', 'ג', '')}); i += 2
        elif c.isalpha():
            soft = nxt in ('e', 'i', 'é', 'í')
            if c in 'bv':
                h = ('', 'ב', '')
            elif c == 'c':
                h = ('', 'ס' if soft else 'ק', '')
            elif c == 'd':
                h = ('', 'ד', '')
            elif c == 'f':
                h = ('', 'פ', '')
            elif c == 'g':
                h = ('', 'ח' if soft else 'ג', '')
            elif c == 'h':
                h = None
            elif c == 'j':
                h = ('', 'ח', '')
            elif c == 'k':
                h = ('', 'ק', '')
            elif c == 'l':
                h = ('', 'ל', '')
            elif c == 'm':
                h = ('', 'מ', '')
            elif c == 'n':
                h = ('', 'נ', '')
            elif c == 'ñ':
                h = ('נ' + SHVA, 'י', '')
            elif c == 'p':
                h = ('', 'פ' + DAGESH, '')
            elif c == 'r':
                trill = (i == 0) or (w[i - 1] in 'nls')
                h = ('ר', 'ר', '') if trill else ('', 'ר', '')
            elif c == 's':
                h = ('', 'ס', '')
            elif c == 't':
                h = ('', 'ט', '')
            elif c == 'w':
                h = ('', 'ו', '')
            elif c == 'x':
                h = ('ק', 'ס', '')
            elif c == 'z':
                h = ('', 'ס', '')
            else:
                h = ('', '?', '')
            units.append({'k': 'C', 's': c, 'h': h})
            i += 1
        else:
            i += 1
    return units


def _can_join(a, b):
    wa = a['v'] in 'iu' and not a['acc']
    wb = b['v'] in 'iu' and not b['acc']
    return wa or wb


def _syllabify_units(units):
    """Return list of syllables; each syllable = dict(on=[C], nuc=[(role,V)], coda=[C])."""
    # group vowels
    groups = []   # list of (start_idx, end_idx_exclusive)
    i = 0
    n = len(units)
    pos = []
    while i < n:
        if units[i]['k'] == 'V':
            j = i + 1
            while j < n and units[j]['k'] == 'V' and _can_join(units[j - 1], units[j]):
                j += 1
            groups.append((i, j))
            i = j
        else:
            i += 1
    if not groups:
        return [{'on': [u for u in units], 'nuc': [], 'coda': []}]
    syls = []
    for gi, (a, b) in enumerate(groups):
        vs = units[a:b]
        # nucleus index inside group
        nidx = None
        for k, v in enumerate(vs):
            if v['v'] in 'aeo':
                nidx = k
                break
        if nidx is None:
            nidx = len(vs) - 1
        nuc = []
        for k, v in enumerate(vs):
            role = 'nuc' if k == nidx else ('on' if k < nidx else 'off')
            nuc.append((role, v))
        syls.append({'on': [], 'nuc': nuc, 'coda': []})
    # consonants before first group
    first_a = groups[0][0]
    syls[0]['on'] = units[:first_a]
    # between groups
    for gi in range(len(groups) - 1):
        cons = units[groups[gi][1]:groups[gi + 1][0]]
        L = len(cons)
        names = [c['s'] for c in cons]
        if L == 0:
            coda, onset = [], []
        elif L == 1:
            coda, onset = [], cons
        elif L == 2:
            if (names[0] + names[1]) in CLUSTERS:
                coda, onset = [], cons
            else:
                coda, onset = cons[:1], cons[1:]
        elif L == 3:
            if (names[1] + names[2]) in CLUSTERS:
                coda, onset = cons[:1], cons[1:]
            else:
                coda, onset = cons[:2], cons[2:]
        else:
            if (names[-2] + names[-1]) in CLUSTERS:
                coda, onset = cons[:-2], cons[-2:]
            else:
                coda, onset = cons[:-1], cons[-1:]
        syls[gi]['coda'] = coda
        syls[gi + 1]['on'] = onset
    syls[-1]['coda'] = units[groups[-1][1]:]
    return syls


def _orth_of(syl):
    s = ''.join(u['s'] for u in syl['on'])
    s += ''.join(v['s'] for _, v in syl['nuc'])
    s += ''.join(u['s'] for u in syl['coda'])
    return s


def _clean(word):
    w = word.lower()
    w = re.sub(r"[¿?¡!,.;:\"“”()«»…—–]", "", w)
    return w


def spanish_syllables(word):
    w = _clean(word)
    units = _tokenize(w)
    return [_orth_of(s) for s in _syllabify_units(units)]


def _stress_index(w, syls):
    n = len(syls)
    if n <= 1:
        return -1
    for k, s in enumerate(syls):
        for _, v in s['nuc']:
            if v['acc']:
                return k
    # no accent mark
    last = w[-1]
    ends_light = last in 'aeiouns' or (last == 'y' and False)
    if last == 'y':
        ends_light = False
    return n - 2 if ends_light else n - 1


VOWEL_MARK = {'a': PATACH, 'e': SEGOL}


def _render_syllable(syl, is_first_in_word):
    out = ''
    on = [u for u in syl['on']]
    # pronounced onset pieces
    onset_units = [u for u in on if u.get('h') is not None]
    nuc = syl['nuc']
    # Determine the 'base' letter that will take the vowel
    glides_on = [v for r, v in nuc if r == 'on']
    nucleus = [v for r, v in nuc if r == 'nuc'][0] if nuc else None
    offs = [v for r, v in nuc if r == 'off']

    def cons_text(u, with_mark=None, shva=False):
        pre, base, post = u['h']
        t = pre + base
        return t, post

    pieces = []   # list of (letters_str)
    base_letter_holder = None
    # build onset string leaving the last onset consonant to take the vowel
    onset_str = ''
    carrier = None
    if onset_units:
        for u in onset_units[:-1]:
            pre, base, post = u['h']
            onset_str += pre + base + SHVA + post if base not in ('ר',) else pre + base + SHVA + post
        last = onset_units[-1]
        carrier = last['h']   # (pre, base, post)
        if glides_on:
            g0 = glides_on[0]
            if g0['v'] == 'u':
                # u-glide reads clearer for Hebrew readers as "וּא": bueno -> בּוּאֶנוֹ, agua -> אַגוּאַה
                onset_str += carrier[0] + carrier[1] + carrier[2] + SHURUK
            else:
                # consonant before an i-glide gets shva: bien -> בְּיֶן
                onset_str += carrier[0] + carrier[1] + SHVA + carrier[2]
            carrier = None
    elif glides_on and glides_on[0]['v'] == 'u':
        onset_str += 'א' + SHURUK
    # glide as carrier
    if glides_on:
        g = glides_on[0]
        carrier = ('', 'י' if g['v'] == 'i' else 'א', '')
    if carrier is None and nucleus is not None and not glides_on:
        carrier = ('', 'א', '')
    # now attach nucleus vowel to carrier
    body = ''
    if nucleus is not None:
        pre, base, post = carrier
        v = nucleus['v']
        if v == 'a':
            body = pre + base + PATACH + post
        elif v == 'e':
            body = pre + base + SEGOL + post
        elif v == 'i':
            body = pre + base + HIRIQ + post + 'י'
        elif v == 'o':
            body = pre + base + post + HOLAM_VAV
        elif v == 'u':
            body = pre + base + post + SHURUK
        # secondary glide letters for 2-glide case ignored
        for o in offs:
            body += 'י' if o['v'] == 'i' else 'ו'
    else:
        # consonant-only (shouldn't happen)
        body = ''
        if carrier:
            body = carrier[0] + carrier[1] + carrier[2]
    coda_str = ''
    for u in syl['coda']:
        if u.get('h') is None:
            continue
        pre, base, post = u['h']
        # codas: no pre-trill doubling except rr
        if u['s'] == 'x':
            coda_str += 'קס'
        elif u['s'] in ('rr',):
            coda_str += 'רר'
        elif u['s'] == 'ñ':
            coda_str += 'ני'
        elif u['s'] == 'ch':
            coda_str += 'צ' + GERESH
        else:
            coda_str += pre + base + post if u['s'] not in ('r',) or not pre else pre + base
    out = onset_str + body + coda_str
    return out.replace(SHURUK + 'א' + HIRIQ + 'י', SHURUK + 'י')   # u+i diphthong: muy -> מוּי, cuidado -> קוּי…


def word_info(word, override=None):
    """word -> {"s":[hebrew syllables], "st": idx or -1}"""
    w = _clean(word)
    units = _tokenize(w)
    syls = _syllabify_units(units)
    st = _stress_index(w, syls)
    hs = [_render_syllable(s, k == 0) for k, s in enumerate(syls)]
    if hs:
        hs[-1] = _final_forms(hs[-1])
        last = syls[-1]
        nuc = [v for r, v in last['nuc'] if r == 'nuc']
        if nuc and nuc[0]['v'] in 'ae' and not [v for r, v in last['nuc'] if r == 'off'] and not [u for u in last['coda'] if u.get('h') is not None]:
            hs[-1] += 'ה'   # final a/e: add a silent ה so the vowel is visible (hola -> אוֹלַה, noche -> נוֹצֶ'ה)
    return {'s': hs, 'st': st, 'n': len(syls), 'es_syl': [_orth_of(s) for s in syls]}


_FINALS = {'נ': 'ן', 'מ': 'ם', 'כ': 'ך', 'פ': 'ף', 'צ': 'ץ'}


def _final_forms(s):
    if not s:
        return s
    if s[-1] == GERESH and len(s) >= 2 and s[-2] in _FINALS:
        return s[:-2] + _FINALS[s[-2]] + GERESH
    if s[-1] in _FINALS:
        return s[:-1] + _FINALS[s[-1]]
    return s


def parse_override(text):
    """override string: words separated by space; syllables by '·'; stressed syllable prefixed by 'ˈ'."""
    out = []
    for w in text.split():
        sy = w.split('·')
        st = -1
        clean = []
        for k, s in enumerate(sy):
            if s.startswith('ˈ'):
                st = k
                s = s[1:]
            clean.append(s)
        out.append({'s': clean, 'st': st, 'n': len(clean)})
    return out


# ---- lexicon for non-Spanish words (Hebrew/Arabic/English names) -------------------------
LEX_RAW = {
    'jaffa': 'ˈחַ·פַ', 'jazzar': 'ג׳ַ·ˈזַר', 'bokek': 'בּוֹ·ˈקֶק', 'boker': 'ˈבּוֹ·קֶר', 'sde': 'סְ·ˈדֵה',
    'emtsai': 'אֶמְ·צָ·ˈעִי', 'hashaná': 'הַ·שָׁ·ˈנָה', 'rosh': 'ˈרוֹש', 'kipur': 'כִּי·ˈפּוּר', 'kipá': 'כִּי·ˈפָּה',
    'kosher': 'כָּ·ˈשֵׁר', 'shabat': 'שַׁ·ˈבָּת', 'zakai': 'זַ·ˈכַּאי', 'kineret': 'כִּ·נֶ·ˈרֶת', 'snorkel': 'סְנוֹר·ˈקֵל',
    'qumrán': 'קוּם·ˈרַן', 'bauhaus': 'ˈבַּאוּ·חַאוּס', 'eliyahu': 'אֶ·לִי·ˈיָ·הוּ', 'hanavi': 'הַ·נָ·ˈבִיא',
    'istambuli': 'אִיס·טַם·בּוּ·ˈלִי', 'halevi': 'הַ·לֵ·ˈוִי', 'yehuda': 'יְ·הוּ·ˈדָה', 'yosef': 'יוֹ·ˈסֵף',
    'getsemaní': 'גֶת·סֶ·מַ·ˈנִי', 'mahané': 'מַ·חֲ·ˈנֶה', 'yehudá': 'יְ·הוּ·ˈדָה', 'shuk': 'שׁוּק', 'aqsa': 'ˈאַק·סַ', 'vashem': 'וָ·ˈשֵׁם',
    'yardenit': 'יַרְ·דֶה·ˈנִית', 'abu': 'ˈאַ·בּוּ', 'gosh': 'גוֹשׁ', 'knéset': 'ˈקְנֶ·סֶת', 'herzl': 'ˈהֶרְ·צְל', 'haifa': 'ˈחַי·פָה',
    'kibutz': 'קִי·ˈבּוּץ', 'tel': 'טֶל', 'ein': 'עֵין', 'karem': 'ˈכֶּ·רֶם', 'qasr': 'קַסְר', 'yahud': 'יַ·ˈהוּד',
    'hanikrá': 'הַ·נִיקְ·ˈרָה', 'mitzpé': 'מִצְ·ˈפֶּה', 'ramón': 'רָ·ˈמוֹן', 'timna': 'תִּמְ·ˈנָע', 'shean': 'שְׁ·ˈאָן', 'beit': 'בֵּית',
    'guvrín': 'גּוּבְ·ˈרִין', 'maresha': 'מָ·רֵ·ˈשָׁה', 'yaakov': 'יַ·עֲ·ˈקֹב', 'hula': 'ˈחוּ·לָה', 'nahalat': 'נַ·חֲ·ˈלַת',
    'binyamín': 'בִּנְ·יָ·ˈמִין', 'shearim': 'שְׁ·עָ·ˈרִים', 'ginosar': 'גִּי·נוֹ·ˈסָר', 'nimrod': 'נִים·ˈרוֹד', 'yafo': 'יָ·ˈפוֹ',
    'eta': 'ˈאֶ·טָה', 'il': 'אִיל', 'wolt': 'ווֹלְט', 'gett': 'גֶט', 'moovit': 'ˈמוּ·בִית', 'rav': 'רַב', 'kav': 'קַו', 'waze': 'ווֵייז',
    'chagall': 'שָׁ·ˈגָאל', 'marc': 'מַרְק', 'har': 'הַר', 'baal': 'ˈבַּ·עַל',
    'rothschild': 'ˈרוֹטְ·שִׁילְד', 'mishná': 'מִשְׁ·ˈנָה', 'majtesh': 'מַ·ˈחְטֵשׁ', 'eilat': 'אֵי·ˈלַת', 'gurión': 'גּוּר·ˈיוֹן',
    'kilómetros': 'קִי·ˈלוֹ·מֶה·טְרוֹס', 'kilómetro': 'קִי·ˈלוֹ·מֶה·טְרוֹ', 'banias': 'בַּאנְ·ˈיָאס',
    'shékel': 'ˈשֶׁ·קֶל', 'shékels': 'ˈשֶׁ·קֶלְס', 'ferran': 'פֶ·ˈרַאן', 'barça': 'ˈבַּר·סָה',
    'york': 'יוֹרְק',
    'rambam': 'רַם·ˈבַּם', 'abraham': 'אַ·בְּרַ·ˈאַם', 'báb': 'ˈבַּאב', 'tabgha': 'ˈטַב·גַ', 'hummus': 'ˈחוּ·מוּס', 'shekel': 'ˈשֶׁ·קֶל', 'shekels': 'ˈשֶׁ·קֶלְס', 'shakshuka': 'שַׁק·שׁוּ·ˈקָה',
}
LEX = {}


def _init_lex():
    for k, v in LEX_RAW.items():
        LEX[k] = parse_override(v)[0]


_UNITS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce',
          'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno',
          'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve']
_TENS = {3: 'treinta', 4: 'cuarenta', 5: 'cincuenta', 6: 'sesenta', 7: 'setenta', 8: 'ochenta', 9: 'noventa'}
_HUND = {1: 'ciento', 2: 'doscientos', 3: 'trescientos', 4: 'cuatrocientos', 5: 'quinientos', 6: 'seiscientos',
         7: 'setecientos', 8: 'ochocientos', 9: 'novecientos'}


def num_words(n):
    """0..9999 -> list of Spanish words"""
    if n < 30:
        return [_UNITS[n]]
    if n < 100:
        t, u = divmod(n, 10)
        return [_TENS[t]] + (['y', _UNITS[u]] if u else [])
    if n == 100:
        return ['cien']
    if n < 1000:
        h, r = divmod(n, 100)
        return [_HUND[h]] + (num_words(r) if r else [])
    th, r = divmod(n, 1000)
    pre = ['mil'] if th == 1 else num_words(th) + ['mil']
    return pre + (num_words(r) if r else [])


def roman_to_int(s):
    vals = {'I': 1, 'V': 5, 'X': 10, 'L': 50, 'C': 100}
    t = 0
    for i, c in enumerate(s):
        v = vals[c]
        if i + 1 < len(s) and vals[s[i + 1]] > v:
            t -= v
        else:
            t += v
    return t


def words_info(text, override=None):
    """Hebrew syllables for each word of `text`. Per-word lexicon handles foreign names, digits and roman numerals."""
    if not LEX:
        _init_lex()
    res = []
    for w in re.split(r"[\s]+", text.strip()):
        raw = w.strip("¿?¡!,.;:\"“”()«»…—–")
        if re.fullmatch(r"\d{1,4}", raw):
            toks = num_words(int(raw))
        elif re.fullmatch(r"[IVXLC]{1,6}", raw) and raw not in ('I',):
            toks = num_words(roman_to_int(raw))
        else:
            toks = [raw]
        for t in toks:
            cw = _clean(t)
            if not re.search(r"[a-záéíóúüñ]", cw):
                continue
            for part in cw.replace("’", "'").split('-'):
                part = part.replace("'", "")
                if not part:
                    continue
                if part in LEX:
                    d = LEX[part]
                    res.append({'s': list(d['s']), 'st': d['st'], 'n': d['n']})
                else:
                    wi = word_info(part)
                    res.append({'s': wi['s'], 'st': wi['st'], 'n': wi['n']})
    return res


if __name__ == '__main__':
    import sys
    tests = ['hola', 'gracias', 'buenos', 'días', 'cómo', 'está', 'usted', 'Jerusalén', 'mañana',
             'aeropuerto', 'ciudad', 'hotel', 'calle', 'queso', 'guitarra', 'pingüino', 'hielo',
             'agua', 'muy', 'rey', 'Uruguay', 'país', 'baúl', 'leer', 'también', 'avión', 'joven',
             'lápiz', 'dólares', 'templo', 'instrucción', 'construyó', 'iglesia', 'mezquita',
             'sinagoga', 'cristianos', 'musulmanes', 'judíos', 'bueno', 'carro', 'perro', 'río',
             'y', 'yo', 'excelente', 'examen', 'restaurante', 'Getsemaní', 'huevo', 'ahora', 'taxi',
             'auto', 'siglo', 'trescientos', 'cuántos', 'quiero', 'ciento']
    for t in tests:
        wi = word_info(t)
        print(t.ljust(14), '·'.join(wi['es_syl']).ljust(18), ' '.join(
            ('ˈ' if k == wi['st'] else '') + s for k, s in enumerate(wi['s'])).replace(' ', '·'))

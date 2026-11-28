# Content spec – "Español para Papá" (Spanish course for a Hebrew-speaking Israeli taxi driver / tour guide)

## Who the learner is
- A smart, experienced Israeli man in Jerusalem. Hebrew is his mother tongue; his English is good. He drives and guides tourists
  (1–3 day private tours, many are Spanish speakers from Argentina, Chile, Peru, Spain, Mexico, Colombia).
- He is an absolute beginner in Spanish. Goal: everyday speech + enough Spanish to explain what guests are seeing, make small talk, create friendship.
- No writing needed. Everything is heard, read and spoken. The app shows each phrase in Spanish, a Hebrew translation, an automatic
  Hebrew transliteration with the stressed syllable highlighted, and plays it with text-to-speech.
- The speaker is MALE. Dad's own lines ("Soy taxista", "Estoy contento", "Encantado") use masculine forms. Instructions in Hebrew are addressed to him as "אתה".
- Do NOT assume personal facts about him (family, children, age, religion, where exactly he lives beyond "Jerusalén"). Questions about the GUESTS are fine
  ("¿Tienen hijos?"). Sentences about the speaker must be generic/work-related ("Soy conductor", "Trabajo en Jerusalén", "Me gusta mi trabajo").

## Spanish rules
- General, neutral Spanish understood in all of Latin America and Spain. Use `usted` (singular) and `ustedes` (plural, groups) toward guests; also teach `tú` where relevant.
  Never use `vosotros` as the main form (mention it only in a tip).
- Always write correct accents (á é í ó ú ü ñ), ¿...? and ¡...!. Keep sentences short and natural, as a driver/guide would really say them.
- Where regions differ (coche/auto/carro, maleta/valija, jugo/zumo, estacionar/aparcar, boleto/entrada...), use the most widely understood form as the main text
  and put the variants in the Hebrew tip.
- Accuracy first. If you are not 100% sure of a Spanish form, a fact, a date or a spelling – leave it out.

## Hebrew rules
- Natural modern Hebrew, no machine-translation feel. Short.
- `he` = the Hebrew meaning of the Spanish text (translate meaning, not word for word).
- `tip` (optional, Hebrew, ≤ 200 chars): ONLY when it adds real value: pronunciation trap for Hebrew speakers (e.g. j = ח, rolled r, silent h), gender/number,
  false friend, regional variant, a memory hook. Many items need no tip. Never repeat the translation in the tip.
- Facts about sites/religions/history must be well-established and neutral. No political opinions, no disputed claims, no statements about who "owns" something.
  Phrase beliefs as beliefs ("los cristianos creen que...", "según la tradición...", "para los judíos es un lugar sagrado").
  Use precise numbers/dates only if you are certain; otherwise approximations ("hace casi dos mil años", "alrededor de").

## File format (UTF-8, one text file per agent)
Lines starting with `#` are comments. Blank lines are ignored. Fields are separated with ` | ` and values must NOT contain the pipe character or `<` `>`.

### Course units (for lesson files)
```
@unit id=u5 | title=<Hebrew title> | es=<Spanish title> | icon=<one emoji> | desc=<one Hebrew sentence>
@lesson id=u5l1 | title=<Hebrew> | goal=<Hebrew: "בסוף השיעור תדע ...">  | intro=<1–3 short Hebrew sentences that open the lesson>
es text | he text | optional Hebrew tip | tags=greet,road | tr=optional override
...more items (one per line)...
@homework
- Hebrew micro-task (real-life mission or practice instruction)
- another
@lesson id=u5l2 | ...
...
@dialog id=u5d1 | title=<Hebrew> | situation=<Hebrew one-liner>
T: tourist line in Spanish | Hebrew
D: Dad's reply in Spanish | Hebrew
T: ...
D: ...
```
- Items inside a lesson: 7–10 items for normal lessons (6–9 in unit 0). Order from easy to harder. Earlier items can be re-used inside later sentences (recycle vocabulary).
- Each lesson starts with the simplest, most useful pieces and ends with 1–2 short full sentences that use what was learned. Early units: ≤ 6 words per sentence. Later units: ≤ 12 words.
- `@homework`: 2–3 lines per lesson, each a SHORT concrete task (e.g. "בנסיעה הבאה ברך את הלקוח הראשון ב-Buenos días", "אמור בקול שלוש פעמים ...",
  "בחר שלושה אתרים בירושלים ותאר כל אחד במילה אחת בספרדית"). Nothing that requires writing.
- `@dialog`: put dialogs AFTER the lessons of the unit. T = tourist line, D = Dad's line. Strictly alternate T, D, T, D…, starting with T and ending with D. 4–8 turns. Dad's (D) lines are the target. Realistic and short.
  Each unit needs 1 dialog (units 0 may have none).
- IDs: use exactly the ids given in your assignment. Lessons `uNlM`, dialogs `uNdM`, topics `tNN`.

### Tags (optional, comma-separated, only these): `greet road site food bye fix num time hotel talk respect story`
Use them on phrases that are practical to fire off live while driving/guiding ("Driver mode" is built from them):
greet=welcome/hello, road=driving/car/directions, site=at a site, food=eating/drinking, bye=farewell, fix=repair when you don't understand,
num=numbers/prices, time=time/schedule, hotel=hotel, talk=small talk, respect=customs/etiquette, story=explaining history/background.

### `tr=` override (Hebrew transliteration)
The app generates the Hebrew transliteration automatically from the Spanish spelling (with niqqud, syllables separated, stress highlighted).
It is correct for Spanish words. It is WRONG for non-Spanish words (Hebrew/Arabic/English names, e.g. Yad Vashem, Al-Aqsa, Mahané Yehudá, Kotel, Shabat?, Haram al-Sharif).
For any item containing such a word you MUST add `tr=` with the transliteration of the WHOLE item (every word, same order, same number of words).
- Words separated by spaces, syllables separated by `·`, the stressed syllable prefixed with `ˈ`. Monosyllables get no `ˈ`; every word with ≥ 2 syllables gets exactly one `ˈ`.
- Use niqqud like the generator: a=ַ  e=ֶ  i=ִי  o=וֹ  u=וּ ; j/ge/gi=ח ; r=ר (rolled initial/rr = רר) ; c(a,o,u)/qu/k=ק ; c(e,i)/z/s=ס ; ch=צ׳ ; ll/y=י ; ñ=ני ; p=פּ ; f=פ ; b/v=ב ; h silent.
- Get a starting point with: `python3 build/translit.py "your Spanish phrase"` — it prints the automatic result in override format. Copy it and fix ONLY the foreign words.
  Example: `Visitamos Yad Vashem` -> `tr=בִּי·סִי·ˈטַ·מוֹס יַד וָ·ˈשֶם`
- Prefer the Spanish forms of place names where they exist (Jerusalén, Belén, Nazaret, Tiberíades, Jericó, Cafarnaúm, Getsemaní, Muro Occidental...) – those need no override.
  Where the local name is commonly used in Spanish (Yad Vashem, Masada→"Masada" is fine Spanish spelling) check if the auto result is right; if not, override.

### Topic files (for site/religion/heritage topics)
```
@topic id=t05 | title=<Hebrew> | es=<Spanish name> | icon=<emoji> | tags=<comma list from: jerusalem,judaism,christianity,islam,sephardic,history,archaeology,nature,food,modern,culture,latin> | blurb=<one Hebrew sentence: what this topic is>
@core
(7–9 items: key vocabulary/short phrases a guide needs for this topic. Same item syntax as lessons.)
@extra
(6–8 items: complete explanatory sentences a guide would actually say to guests at this place, short, simple, factual.)
@explain
Q: <Hebrew prompt asking him to explain something in one sentence> | <Spanish model answer, 5–10 words> | <Hebrew translation>
(4 lines. The app turns each model answer into a word-bank sentence-building exercise, so the answer must be a single clean sentence that re-uses words from core/extra.)
@simplify
S: <long Spanish sentence (15–30 words)> | <Hebrew> => <short Spanish gist (4–8 words)> | <Hebrew>
(3 lines. The app shows the long sentence and asks him to pick the simplest correct gist, so each short gist must be clearly the right summary of its long sentence and clearly different from the other topics' gists.)
```
- Topic core/extra sentences should build on beginner Spanish: present tense, `es/está/hay/se llama/fue construido/se construyó/vamos a ver/mire`, a little past tense for history.
- Mix vocabulary (nouns with article: "el muro", "la iglesia") and phrases.

## Validate before finishing (mandatory)
Run: `python3 build/contentlib.py content/<your_file>.txt` from /home/claude/spanish-app. Fix every ERROR. Reduce warnings (unknown tags, foreign words needing tr=, counts below targets).
Re-run until there are 0 errors. Do not touch any file other than your assigned output file. Do not run anything else.

## Final reply
After finishing, reply in ≤ 100 words: file path, counts (lessons/topics/items), and any facts/Spanish forms you were unsure about (list them so a human can double-check).

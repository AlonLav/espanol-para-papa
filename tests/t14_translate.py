from helpers import *
fails=[]
def check(n,c,i=''):
    print(('PASS ' if c else 'FAIL ')+n, '' if c else i, flush=True)
    if not c: fails.append(n)
MOCK = INIT + """
(() => {
  window.Translator = { availability: async () => 'downloadable', create: async (o) => { if (o.monitor) o.monitor({ addEventListener: (n, f) => f({ loaded: 1 }) }); return { translate: async q => '¿Dónde puedo comprar agua?' }; } };
  function R(){} R.prototype.processLocally=false;
  R.prototype.start=function(){ const he = this.lang==='he-IL'; setTimeout(()=>{ this.onresult && this.onresult({results:[[{transcript: he ? 'איפה אפשר לקנות מים' : 'hola'}]]}); this.onend && this.onend(); },50); };
  R.prototype.stop=function(){}; R.available=async()=> 'available'; R.install=async()=>true; window.SpeechRecognition=R;
})();
"""
with sync_playwright() as p:
    for w,hh,tag in [(1100,900,'desk'),(390,844,'mob')]:
        s=Session(p, init=MOCK, width=w, height=hh); pg=s.page; s.open()
        pg.evaluate("() => { S.profile.onboarded=true; save(true); }"); pg.evaluate("go('/translate')"); pg.wait_for_timeout(400)
        pg.fill('textarea', 'איפה אפשר לקנות מים?'); pg.click('button:has-text("תרגם לספרדית")'); pg.wait_for_timeout(600); s.shot('tr_'+tag)
        check(tag+' machine translation shown', pg.locator('.stage .es:has-text("comprar agua")').count()==1)
        check(tag+' slow button next to play', pg.locator('.stage button[aria-label="שמע לאט"]').count()>=1)
        check(tag+' matched app phrases', pg.locator('h3:has-text("ביטויים מוכנים")').count()==1 and pg.locator('.list .li').count()>=1)
        check(tag+' rows have slow buttons', pg.locator('.list .li button[aria-label="שמע לאט"]').count()==pg.locator('.list .li').count())
        pg.click('button:has-text("שמור ל")'); pg.wait_for_timeout(200)
        check(tag+' saved to my translations', pg.evaluate("() => (S.custom.find(c=>c.title==='התרגומים שלי')||{items:[]}).items.length")==1)
        pg.click('button:has-text("אמור בעברית")'); pg.wait_for_timeout(700)
        check(tag+' hebrew speech fills & translates', pg.evaluate("() => document.querySelector('textarea').value")=='איפה אפשר לקנות מים')
        ov=pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth"); check(tag+' no overflow translate', ov<=1, ov)
        pg.evaluate("go('/driver')"); pg.wait_for_timeout(300); s.shot('drv_'+tag)
        check(tag+' driver items have slow', pg.locator('.drv button[aria-label="שמע לאט"]').count()==pg.locator('.drv').count()>0)
        ov=pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth"); check(tag+' no overflow driver', ov<=1, ov)
        fs=pg.evaluate("() => { go('/lesson/u12l2'); return parseFloat(getComputedStyle(document.querySelector('.tr')).fontSize); }")
        check(tag+' bigger transliteration (>=20px)', fs>=20, fs)
        pg.evaluate("go('/lesson/u12l2')"); pg.wait_for_timeout(300); pg.click('button:has-text("מתחילים")'); pg.wait_for_timeout(400); s.shot('teach_big_tr_'+tag)
        ov=pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth"); check(tag+' no overflow teach', ov<=1, ov)
        pg.evaluate("() => abortRun()")
        errs=s.errors+s.csp_violations()+s.bad_logs(); check(tag+' no errors', not errs, errs[:3])
        s.close()
    # without translator: matches only
    s=Session(p); pg=s.page; s.open(); pg.evaluate("() => { S.profile.onboarded=true; save(true); }"); pg.evaluate("go('/translate')"); pg.wait_for_timeout(400)
    pg.fill('textarea', 'איפה השירותים'); pg.click('button:has-text("תרגם לספרדית")'); pg.wait_for_timeout(400)
    check('model not ready yet: checked phrases shown immediately', pg.locator('.list .li').count()>=1 and pg.locator('.list .li .es:has-text("baño")').count()>=1, pg.locator('#app').inner_text()[:300])
    check('model not ready yet: progress note', pg.locator('text=מכין תרגום חופשי').count()==1)
    print('matches:', pg.locator('.list .li').all_inner_texts()[:4])
    s.close()
print('FAILS:', fails)

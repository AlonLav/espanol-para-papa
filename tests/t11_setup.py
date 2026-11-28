from helpers import *
fails=[]
def check(n,c,i=''):
    print(('PASS ' if c else 'FAIL ')+n, '' if c else i, flush=True)
    if not c: fails.append(n)
ASR_MOCK = INIT + """
(() => {
  let installed = false;
  function R(){ this.processLocally=false; }
  R.prototype.processLocally = false;
  R.prototype.start = function(){ setTimeout(()=>{ this.onresult && this.onresult({results:[[{transcript:'buenos días'}]]}); this.onend && this.onend(); }, 50); };
  R.prototype.stop = function(){};
  R.available = async () => installed ? 'available' : 'downloadable';
  R.install = async () => { installed = true; return true; };
  window.SpeechRecognition = R;
})();
"""
with sync_playwright() as p:
    for w,hh,tag in [(1100,900,'desk'),(390,844,'mob')]:
        s=Session(p, init=ASR_MOCK, width=w, height=hh); pg=s.page; s.open()
        pg.evaluate("() => { S.profile.onboarded=true; save(true); }"); pg.evaluate("go('/home')"); pg.wait_for_timeout(300)
        check(tag+' home shows setup card', pg.locator('text=הכנה ראשונה של המחשב').count()==1)
        pg.click('button:has-text("להכנה")'); pg.wait_for_timeout(500); s.shot('s_setup_'+tag)
        check(tag+' voice step ready (mock local voice)', pg.locator('.setup.ok:has-text("קול ספרדי ברור")').count()==1)
        check(tag+' mic step ready (permission granted)', pg.locator('.setup.ok:has-text("מיקרופון")').count()==1)
        # simulate a computer without voices: links to Windows settings must appear
        pg.evaluate("() => { TTS.voices = []; TTS.heVoices = []; TTS.refresh = () => {}; vSetup(); }"); pg.wait_for_timeout(300)
        check(tag+' windows settings links when no voice', pg.locator('a[href="ms-settings:regionlanguage"]').count()==2 and pg.locator('a[href="ms-settings:speech"]').count()==1)
        s.shot('s_setup_novoice_'+tag)
        pg.reload(); pg.wait_for_timeout(300); pg.evaluate("go('/setup')"); pg.wait_for_timeout(400)
        pg.click('button:has-text("הורד חבילת זיהוי")'); pg.wait_for_timeout(800)
        check(tag+' asr step ready after install', pg.locator('.setup.ok:has-text("זיהוי דיבור")').count()==1)
        check(tag+' hebrew voice found', pg.locator('.setup.ok:has-text("קול עברי")').count()==1)
        ov=pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth"); check(tag+' no overflow', ov<=1, ov)
        s.shot('s_setup_done_'+tag)
        pg.click('button:has-text("מתחילים ללמוד")'); pg.wait_for_timeout(300)
        check(tag+' setup card gone when ready', pg.locator('text=הכנה ראשונה של המחשב').count()==0)
        # ASR now ready: speaking exercise uses recognition
        pg.evaluate("() => { startSpeakPractice(LESSONS[0].items.slice(0,1)); }"); pg.wait_for_timeout(300)
        pg.click('.mic'); pg.wait_for_timeout(400)
        check(tag+' speech recognized & scored', pg.locator('.fb:has-text("שמעתי")').count()==1)
        errs=s.errors+s.csp_violations()+s.bad_logs(); check(tag+' no errors', not errs, errs[:3])
        s.close()
    # onboarding zero -> setup
    s=Session(p); pg=s.page; s.open()
    for _ in range(2): pg.click('button:has-text("המשך")'); pg.wait_for_timeout(150)
    pg.click('button:has-text("מתחילים ללמוד")'); pg.wait_for_timeout(300)
    check('onboarding leads to setup', pg.evaluate("() => location.hash")=='#/setup')
    pg.click('button:has-text("אמשיך אחר כך")'); pg.wait_for_timeout(200)
    check('later -> home with reminder', pg.evaluate("() => location.hash")=='#/home' and pg.locator('text=עוד לא הכול מוכן').count()==1)
    s.close()
print('FAILS:', fails)

import os, sys, json, re
from playwright.sync_api import sync_playwright
URL = 'file:///home/claude/spanish-app/dist/espanol-para-papa.html'
SHOTS = '/home/claude/spanish-app/tests/shots'
os.makedirs(SHOTS, exist_ok=True)
INIT = """
(() => {
  const voices=[{name:'Mock Sabina',lang:'es-MX',localService:true,voiceURI:'mock-sabina',default:true},{name:'Google español',lang:'es-ES',localService:false,voiceURI:'g-es'},{name:'Mock Asaf',lang:'he-IL',localService:true,voiceURI:'mock-asaf'}];
  window.__spoken=[];
  const ss={ getVoices:()=>voices, speak:(u)=>{window.__spoken.push(u.text); setTimeout(()=>u.onend&&u.onend(),5)}, cancel:()=>{}, resume:()=>{}, paused:false, addEventListener:()=>{} };
  Object.defineProperty(window,'speechSynthesis',{value:ss,configurable:true});
  window.SpeechSynthesisUtterance=function(t){this.text=t};
})();
"""
class Session:
    def __init__(self, p, init=INIT, width=1100, height=900):
        self.b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
        self.ctx = self.b.new_context(viewport={'width':width,'height':height}, permissions=['microphone'], locale='he-IL')
        self.page = self.ctx.new_page()
        self.logs = []; self.errors = []; self.requests = []
        self.page.on('console', lambda m: self.logs.append((m.type, m.text)))
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.page.on('request', lambda r: self.requests.append(r.url))
        if init: self.page.add_init_script(init)
    def open(self): self.page.goto(URL); self.page.wait_for_timeout(300)
    def shot(self, name): self.page.screenshot(path=f'{SHOTS}/{name}.png')
    def close(self): self.b.close()
    def csp_violations(self): return [t for ty,t in self.logs if 'Content Security Policy' in t or 'Refused' in t]
    def bad_logs(self): return [(ty,t) for ty,t in self.logs if ty in ('error',) and 'favicon' not in t]

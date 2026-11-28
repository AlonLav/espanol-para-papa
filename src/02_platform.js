/* ===== platform layer: on Android the app runs inside a WebView and talks to the phone through window.AndroidBridge.
   The shims below give it the same browser APIs the desktop version uses (speech, recognition, translation),
   so every screen works the same on both. On a computer this block does nothing. ===== */
const PLATFORM = { android: !!(window.AndroidBridge && typeof window.AndroidBridge.platform === 'function') };
PLATFORM.label = PLATFORM.android ? 'טלפון' : 'מחשב';
if (PLATFORM.android) {
  const AB = window.AndroidBridge, cbs = {};
  let seq = 0;
  const nid = p => p + (++seq);
  window.__ab = {
    done(id) { const u = cbs[id]; delete cbs[id]; if (u && u.onend) try { u.onend(); } catch (e) { /* ignore */ } },
    asr(id, json) { const r = cbs[id]; delete cbs[id]; if (!r) return; let list = []; try { list = JSON.parse(json) || []; } catch (e) { /* ignore */ }
      if (list.length && r.onresult) r.onresult({ results: [list.map(t => ({ transcript: String(t) }))] }); if (r.onend) r.onend(); },
    err(id, code) { const r = cbs[id]; delete cbs[id]; if (r && r.onerror) r.onerror({ error: String(code || 'error') }); if (r && r.onend) r.onend(); },
    mt(id, text) { const f = cbs[id]; delete cbs[id]; if (f) f(text == null ? '' : String(text)); },
    voices() { if (window.speechSynthesis && window.speechSynthesis._vc) window.speechSynthesis._vc(); },
    gsi(id, tok, err) { const w = window.__ab.gsiWait || {}, f = w[id]; delete w[id]; if (f) f(tok ? String(tok) : '', String(err || '')); }
  };
  const voiceList = () => { try { return JSON.parse(AB.ttsVoices() || '[]').map(v => ({ name: v.name, lang: v.lang, localService: !!v.local, voiceURI: v.name, default: false })); } catch (e) { return []; } };
  window.SpeechSynthesisUtterance = function (t) { this.text = String(t); this.lang = 'es-ES'; this.rate = 1; this.pitch = 1; this.voice = null; this.onend = null; this.onerror = null; };
  const ss = {
    speaking: false, paused: false, _vc: null,
    getVoices: voiceList,
    speak(u) { const id = nid('t'); cbs[id] = u; try { AB.ttsSpeak(id, u.text, (u.voice && u.voice.lang) || u.lang || 'es-ES', String(u.rate || 1), u.voice ? u.voice.name : ''); } catch (e) { window.__ab.done(id); } },
    cancel() { try { AB.ttsStop(); } catch (e) { /* ignore */ } Object.keys(cbs).filter(k => k[0] === 't').forEach(k => window.__ab.done(k)); },
    resume() { }, pause() { },
    addEventListener(n, f) { if (n === 'voiceschanged') this._vc = f; }
  };
  try { Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true }); } catch (e) { /* ignore */ }
  function Rec() { this.lang = 'es-ES'; this.processLocally = false; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; this.onresult = this.onerror = this.onend = null; }
  Rec.prototype.processLocally = false;
  Rec.prototype.start = function () { const id = nid('r'); cbs[id] = this; try { AB.asrStart(id, this.lang || 'es-ES'); } catch (e) { window.__ab.err(id, 'error'); } };
  Rec.prototype.stop = function () { try { AB.asrStop(); } catch (e) { /* ignore */ } };
  Rec.available = async o => { try { return AB.asrAvailable(((o && o.langs) || ['es-ES'])[0]) === 'available' ? 'available' : 'unavailable'; } catch (e) { return 'unavailable'; } };
  Rec.install = async () => true;
  window.SpeechRecognition = Rec; window.webkitSpeechRecognition = Rec;
  window.Translator = {
    availability: async () => { try { return AB.mtAvailable(); } catch (e) { return 'unavailable'; } },
    create: async () => ({ translate: t => new Promise(res => { const id = nid('m'); cbs[id] = res; try { AB.mtTranslate(id, String(t)); } catch (e) { res(''); } }) })
  };
}
/* save a file: on a computer it downloads, on the phone it opens the share sheet (WhatsApp, Quick Share, email, Drive...) */
function saveOrShare(name, text) {
  if (PLATFORM.android) { try { window.AndroidBridge.shareFile(name, text); return true; } catch (e) { return false; } }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 3000);
  return true;
}

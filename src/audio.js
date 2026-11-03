// Audio sintetizado con WebAudio (sin archivos ni servicios)
export class Sfx {
  constructor() { this.ctx = null; this.on = false; }
  unlock() { if (this.ctx) { this.ctx.resume?.()?.catch?.(() => {}); return; } try { const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C(); const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.5; this.master.connect(c.destination);
    this.eng = c.createOscillator(); this.eng.type = 'sawtooth'; this.eng2 = c.createOscillator(); this.eng2.type = 'square';
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 600; this.eg = c.createGain(); this.eg.gain.value = 0;
    this.eng.connect(this.lp); this.eng2.connect(this.lp); this.lp.connect(this.eg); this.eg.connect(this.master); this.eng.start(); this.eng2.start();
    } catch (e) { this.ctx = null; } }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.5; }
  start() { this.on = true; } stop() { this.on = false; if (this.eg) this.eg.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); }
  update(x, boost) { if (!this.ctx || !this.on) return; const t = this.ctx.currentTime; const f = 60 + x * 140 + (boost ? 60 : 0);
    this.eng.frequency.setTargetAtTime(f, t, 0.05); this.eng2.frequency.setTargetAtTime(f * 1.505, t, 0.05); this.lp.frequency.setTargetAtTime(400 + x * 1600 + (boost ? 1500 : 0), t, 0.05); this.eg.gain.setTargetAtTime(0.10 + x * 0.06, t, 0.1); }
  blip(freq, dur, type = 'square', vol = 0.25, slide = 0) { if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq; if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur); o.connect(g); g.connect(this.master); o.start(); o.stop(c.currentTime + dur); }
  beep(go) { this.blip(go ? 880 : 440, go ? 0.5 : 0.2); }
  pad() { this.blip(300, 0.35, 'sawtooth', 0.2, 4); }
  shield() { this.blip(200, 0.6, 'sine', 0.3, 3); }
  hit() { this.blip(120, 0.15, 'triangle', 0.3, 0.5); }
}

// Música (Peka Música): WebAudio con bucles exactos. OGG donde se pueda, MP3 en iOS/Safari.
// Si un archivo no carga, el juego sigue con el audio sintetizado.
// Versión Suno (Peka Música). La sintetizada queda en music/sintetizada/ (76.8/128/123.0769/120/133.3333)
const LOOPS = { menu_tema: 76.7880, carrera_neotokyo: 152.9769, carrera_orion: 147.7074, carrera_cybercore: 148.5365, carrera_solaris: 157.8163 };
export class Music {
  constructor(sfx, isIOS) {
    this.sfx = sfx; const s = JSON.parse(localStorage.getItem('cyberpek.audio') || '{}');
    this.vol = s.vol ?? 0.7; this.muted = !!s.muted; this.bufs = {}; this.loading = {}; this.src = null; this.curName = null; this.loaded = [];
    const a = document.createElement('audio');
    this.ext = !isIOS && a.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
    this.base = (import.meta.env?.BASE_URL || './') + 'music/';
  }
  get ctx() { return this.sfx.ctx; }
  get hasAny() { return this.loaded.length > 0; }
  save() { localStorage.setItem('cyberpek.audio', JSON.stringify({ vol: this.vol, muted: this.muted })); }
  gainVal() { return this.muted ? 0 : this.vol * 0.9; }
  unlock() { this.sfx.unlock(); const c = this.ctx; if (!c) return; if (!this.gain) { this.gain = c.createGain(); this.gain.gain.value = this.gainVal(); this.gain.connect(c.destination); }
    if (c.state !== 'running') c.resume?.()?.catch?.(() => {});
    // iOS: un buffer vacío en el gesto desbloquea el audio
    try { const b = c.createBuffer(1, 1, 22050), x = c.createBufferSource(); x.buffer = b; x.connect(c.destination); x.start(0); } catch {}
    ['menu_tema', 'cuenta_atras', 'victoria'].forEach(n => this.load(n)); if (this.pending) { const p = this.pending; this.pending = null; this.play(p); } }
  load(name) { if (!this.ctx) return Promise.resolve(null); if (this.loading[name]) return this.loading[name];
    const get = ext => fetch(this.base + name + '.' + ext).then(r => { const t = r.headers.get('content-type') || ''; if (!r.ok || t.includes('text/html')) throw 0; return r.arrayBuffer(); });
    return this.loading[name] = get(this.ext).catch(() => this.ext === 'mp3' ? Promise.reject() : get('mp3'))
      .then(ab => new Promise((ok, ko) => this.ctx.decodeAudioData(ab, ok, ko))).then(b => { this.bufs[name] = b; this.loaded.push(name); return b; }).catch(() => null); }
  _stopSrc(fade = 0.4) { const s = this.src; if (!s) return; this.src = null; this.curName = null; const g = s._g, t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); try { s.stop(t + fade + 0.05); } catch {} }
  // Reproduce un tema; when = tiempo del AudioContext (para sincronizar), loop según LOOPS
  async play(name, when = 0, fadeIn = 0.3) {
    if (!this.ctx || !this.gain) { this.pending = name; return; }
    if (this.curName === name && this.src) return;
    this.want = name; const b = await this.load(name); if (!b || this.want !== name) return;
    this._stopSrc(0.5);
    const c = this.ctx, src = c.createBufferSource(), g = c.createGain(); src.buffer = b; src._g = g;
    const L = LOOPS[name]; let off = 0;
    if (L) { off = (b.duration - L) > 0.02 ? 1105 / 44100 : 0; src.loop = true; src.loopStart = off; src.loopEnd = off + L; }
    src.connect(g); g.connect(this.gain); const t0 = Math.max(c.currentTime, when);
    g.gain.setValueAtTime(fadeIn ? 0 : 1, t0); if (fadeIn) g.gain.linearRampToValueAtTime(1, t0 + fadeIn);
    src.start(t0, off); this.src = src; this.curName = name; return t0;
  }
  // efecto puntual (cuenta atrás, victoria) que no corta el tema
  oneShot(name, when = 0) { const b = this.bufs[name]; if (!b || !this.gain) return false; const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.gain); s.start(Math.max(this.ctx.currentTime, when)); this.lastShot = s; return true; }
  stop(fade = 0.6) { this.want = null; this.pending = null; if (this.ctx) this._stopSrc(fade); }
  pause() { this.ctx?.suspend?.()?.catch?.(() => {}); } resume() { this.ctx?.resume?.()?.catch?.(() => {}); }
  setVol(v) { this.vol = v; this.save(); if (this.gain) this.gain.gain.setTargetAtTime(this.gainVal(), this.ctx.currentTime, 0.05); }
  toggleMute() { this.muted = !this.muted; this.save(); this.setVol(this.vol); return this.muted; }
}

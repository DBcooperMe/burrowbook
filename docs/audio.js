'use strict';
/* Every sound is synthesised here, so there are no audio files. */
class Sound {
  constructor() { this.sfxVol = .7; this.musVol = .45; this.sky = 'day'; this.last = {}; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const A = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), g = v => { const n = A.createGain(); n.gain.value = v; return n; };
    const comp = A.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(A.destination); this.master = g(.9); this.master.connect(comp);
    this.sfx = g(this.sfxVol); this.sfx.connect(this.master); this.mus = g(this.musVol); this.mus.connect(this.master);
    const rv = A.createConvolver(), n = A.sampleRate * 2.6, b = A.createBuffer(2, n, A.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += ((Math.random()*2-1) - y) * (.55 - .42*t); d[i] = y * Math.pow(1 - t, 3.2); } } rv.buffer = b; this.wet = g(.5); this.wet.connect(rv); rv.connect(this.mus); this.wetS = g(.22); const rs = A.createConvolver(); rs.buffer = b; this.wetS.connect(rs); rs.connect(this.sfx);
    const N = A.sampleRate * 2, nb = this.noise = A.createBuffer(1, N, A.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < N; i++) nd[i] = Math.random()*2 - 1;
    // air and falling water
    for (const [f, q, v, r] of [[340,.5,.05,.07],[1900,.4,.010,.13]]) { const s = A.createBufferSource(); s.buffer = nb; s.loop = true; const bp = A.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const a = g(v), l = A.createOscillator(), lg = g(v*.5); l.frequency.value = r; l.connect(lg); lg.connect(a.gain); s.connect(bp); bp.connect(a); a.connect(this.mus); s.start(); l.start(); }
    this.next = A.currentTime + .6; this.bar = 0; this.root = 0; this.timer = setInterval(() => this.compose(), 180);
  }
  setVol(s, m) { this.sfxVol = s; this.musVol = m; if (this.ctx) { this.sfx.gain.setTargetAtTime(s, this.ctx.currentTime, .05); this.mus.gain.setTargetAtTime(m, this.ctx.currentTime, .15); } }
  tone(f, t, d, { type = 'sine', v = .2, to, a = .003, out = this.sfx, wet = 0, cut } = {}) { const A = this.ctx, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + d); let n = o; if (cut) { const l = A.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l); n = l; } n.connect(g); g.connect(out); if (wet) { const w = A.createGain(); w.gain.value = wet; g.connect(w); w.connect(out === this.sfx ? this.wetS : this.wet); } o.start(t); o.stop(t + d + .05); }
  puff(t, d, { f = 900, to, q = 1.2, v = .2, type = 'bandpass', out = this.sfx } = {}) { const A = this.ctx, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + d); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random()*1.5, d + .05); }
  pluck(f, t, v, out = this.mus, wet = 1) { const A = this.ctx, c = A.createOscillator(), m = A.createOscillator(), mg = A.createGain(), g = A.createGain(); c.frequency.value = f; m.frequency.value = f * 3.01; mg.gain.setValueAtTime(f * 1.3, t); mg.gain.exponentialRampToValueAtTime(1, t + .16); m.connect(mg); mg.connect(c.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0004, t + 1.9); c.connect(g); g.connect(out); if (wet) g.connect(out === this.sfx ? this.wetS : this.wet); c.start(t); m.start(t); c.stop(t + 2); m.stop(t + 2); }
  play(n, o) {
    if (!this.ctx || this.ctx.state !== 'running' || this.sfxVol <= 0) return; const t = this.ctx.currentTime + .002, r = (a, b) => a + Math.random()*(b-a); if (t - (this.last[n] || -1) < (n === 'key' ? .022 : .05)) return; this.last[n] = t;
    switch (n) {
      case 'key': { const f = r(210,330); this.tone(f, t, .07, { type:'triangle', v:.20, to:f*.62 }); this.puff(t, .028, { f:r(1500,2600), v:.10, q:2 }); break; }
      case 'space': this.tone(r(150,180), t, .09, { type:'triangle', v:.22, to:95 }); this.puff(t, .04, { f:800, v:.09 }); break;
      case 'enter': this.tone(190, t, .12, { type:'triangle', v:.26, to:88 }); this.tone(380, t+.05, .10, { type:'triangle', v:.12, to:300 }); this.puff(t, .06, { f:600, v:.14 }); break;
      case 'back': this.tone(r(260,300), t, .06, { type:'triangle', v:.13, to:420 }); this.puff(t, .05, { f:1300, to:2600, v:.07 }); break;
      case 'tap': this.tone(520, t, .06, { type:'triangle', v:.14, to:390 }); this.puff(t, .02, { f:3000, v:.05 }); break;
      case 'open': this.pluck(r(0,1) > .5 ? 587.3 : 659.3, t, .10, this.sfx); this.puff(t, .12, { f:900, to:2400, v:.045, q:.7 }); break;
      case 'sprout': this.puff(t, .13, { f:420, v:.26, type:'lowpass' }); [392,493.9,587.3,740].forEach((f, i) => this.pluck(f, t+.08+i*.075, .13, this.sfx)); break;
      case 'grow': [493.9,740,987.8].forEach((f, i) => this.pluck(f, t+i*.065, .11, this.sfx)); this.tone(240, t, .22, { v:.08, to:520 }); break;
      case 'crumble': for (let i = 0; i < 9; i++) { const k = t + i*.034 + r(0,.012); this.puff(k, .07, { f:r(300,1100), v:.17*(1-i/11), q:1.6 }); this.tone(r(110,240), k, .06, { type:'triangle', v:.09, to:70 }); } break;
      case 'tick': this.pluck(784, t, .15, this.sfx); this.pluck(1174.7, t+.09, .15, this.sfx); break;
      case 'untick': this.pluck(784, t, .10, this.sfx); this.pluck(587.3, t+.09, .10, this.sfx); break;
      case 'cheer': [587.3,740,880,1174.7,1480].forEach((f, i) => this.pluck(f, t+i*.08, .14, this.sfx)); this.puff(t+.3, .5, { f:3000, to:7000, v:.05, q:.6 }); break;
      case 'step': this.puff(t, .05, { f: o === 'ladder' ? 900 : o === 'top' ? 480 : 300, v: o === 'ladder' ? .055 : .045 }); this.tone(o === 'ladder' ? r(300,350) : r(105,130), t, .05, { type:'triangle', v:.035, to:80 }); break;
      case 'tuck': this.tone(330, t, .09, { type:'triangle', v:.16, to:520, cut:1800 }); this.tone(440, t+.11, .13, { type:'triangle', v:.16, to:640, cut:1800 }); break;
      case 'pip': [1318,1760,2093,1568].forEach((f, i) => this.tone(f, t+i*.05, .14, { v:.06, wet:.8 })); break;
      case 'boing': this.tone(480, t, .16, { type:'triangle', v:.18, to:130 }); this.tone(130, t+.15, .24, { type:'triangle', v:.13, to:250 }); break;
      case 'snore': this.puff(t, .9, { f:190, to:310, v:.03, q:1.4 }); break;
    }
  }
  /* A slow music-box piece that writes itself: it wanders between chords and never repeats. */
  compose() {
    const A = this.ctx; if (A.state !== 'running') { this.next = A.currentTime + .4; return; } if (this.musVol <= 0) { this.next = A.currentTime + .4; return; } const night = this.sky === 'night', beat = night ? .98 : this.sky === 'dusk' ? .86 : .76;
    while (this.next < A.currentTime + .7) {
      const t = this.next, base = 146.83, S = [0,2,4,6,7,9,11,12,14,16,18,19,21], chords = [[0,4,7,11],[9,12,16,19],[-5,2,6,11],[4,7,11,14],[-3,4,7,12]], hz = s => base * Math.pow(2, s/12);
      if (this.bar % 8 === 0) { this.root = pick([0,1,2,3,4].filter(x => x !== this.root)); chords[this.root].forEach((s, i) => { for (const d of [-3, 3]) { const o = A.createOscillator(), g = A.createGain(), l = A.createBiquadFilter(), D = beat*8; o.type = 'triangle'; o.frequency.value = hz(s); o.detune.value = d; l.type = 'lowpass'; l.frequency.value = 620; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.020, t + D*.35); g.gain.linearRampToValueAtTime(0, t + D*1.12); o.connect(l); l.connect(g); g.connect(this.mus); g.connect(this.wet); o.start(t); o.stop(t + D*1.15); } }); this.pluck(hz(chords[this.root][0]-12), t, .09); }
      const ch = chords[this.root], p = night ? .34 : .52; if (Math.random() < p) { let s; if (Math.random() < .6) s = pick(ch) + 12; else { this.walk = clamp((this.walk ?? 6) + pick([-2,-1,1,2]), 2, 12); s = S[this.walk] + 12; } this.pluck(hz(s), t + rand(0,.02), rand(.045,.10)); if (Math.random() < .2) this.pluck(hz(pick(ch)+24), t + beat*.5, .035); }
      if (!night && this.sky !== 'dusk' && Math.random() < .07) { const f = rand(2200,3400), k = t + rand(0,.4), m = 2 + Math.floor(rand(4)); for (let i = 0; i < m; i++) this.tone(f*rand(.92,1.1), k+i*.11, .09, { v:.012, to:f*rand(1.05,1.4), out:this.mus, wet:1.4 }); }
      if ((night || this.sky === 'dusk') && Math.random() < .3) { const f = rand(3900,4300); for (let i = 0; i < 5; i++) this.tone(f, t+i*.055, .04, { v:.007, out:this.mus, wet:.5 }); }
      this.bar++; this.next += beat;
    }
  }
}

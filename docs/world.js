'use strict';
/* The living part: sky, camera, plants, Tuck, Pip, Dobbin and particles. */
const hex3 = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const mul3 = (c, k) => c.map(v => v * k);
const SKIES = {
  dawn:  { top:'#6f7fd0', mid:'#f3b3b8', bot:'#ffd9a8', sun:[2.0,1.35,1.0], ambTop:[.5,.49,.8], ambBot:[.5,.32,.42], orbCol:'#fff0c9', stars:.12, moon:0, lamp:1.1, sd:[-.72,.5,.52], orb:[.2,.62] },
  day:   { top:'#3f8fd9', mid:'#8fd3ee', bot:'#d8f3e6', sun:[1.95,1.72,1.4], ambTop:[.5,.6,.8], ambBot:[.36,.31,.42], orbCol:'#fffbe0', stars:0, moon:0, lamp:.75, sd:[-.5,.82,.5], orb:[.5,.89] },
  dusk:  { top:'#3c2f7c', mid:'#c4608f', bot:'#ffb27a', sun:[2.2,1.05,.75], ambTop:[.5,.4,.85], ambBot:[.42,.22,.4], orbCol:'#ffd9a0', stars:.4, moon:0, lamp:1.5, sd:[-.78,.42,.5], orb:[.18,.5] },
  night: { top:'#0f1238', mid:'#2b2a68', bot:'#51408c', sun:[.42,.5,.95], ambTop:[.2,.23,.52], ambBot:[.17,.13,.32], orbCol:'#f2ecff', stars:1, moon:1, lamp:2, sd:[-.5,.74,.52], orb:[.5,.88] }
};
for (const s of Object.values(SKIES)) for (const k of ['top','mid','bot','orbCol']) s[k] = hex3(s[k]);
const skyForHour = h => h < 5 || h >= 20.5 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'dusk';

class World {
  constructor(canvas, hooks = {}) {
    this.r = new Renderer(canvas); this.canvas = canvas; this.hooks = hooks; this.t = 0; this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const I = this.isle = buildIsle(); this.mGround = this.r.mesh(I.ground, 1, [0,0,0], I.light); this.mDecor = this.r.mesh(I.decor, .5, [0,0,0], I.light);
    this.decor = null; this.plantMesh = {}; this.plants = new Map(); this.parts = []; this.mTuck = {}; this.mPip = {}; this.mDob = {};
    for (const [k, v] of Object.entries(tuckParts())) this.mTuck[k] = this.r.mesh(v);
    for (const [k, v] of Object.entries(pipParts())) this.mPip[k] = this.r.mesh(v);
    for (const [k, v] of Object.entries(dobbinParts())) this.mDob[k] = this.r.mesh(v);
    this.mZed = this.r.mesh(zedVox());
    this.clouds = [0,1,2,3,4,5].map(i => ({ m: this.r.mesh(cloudVox(i + 3)), x: hash3(i,1,1)*110-55, y: [9,17,-24,-31,22,-14][i], z: [-34,-44,-26,-18,-55,-40][i], s: [1.1,1.3,1.2,1.5,1.4,1][i], v: .25 + hash3(i,2,2)*.35 }));
    this.islets = [{ m: this.r.mesh(isletVox(1)), x: -34, y: 6, z: -46, s: 1 }, { m: this.r.mesh(isletVox(5)), x: 33, y: -5, z: -38, s: .85 }];
    this.sky = JSON.parse(JSON.stringify(SKIES.day)); this.skyName = 'day'; this.yaw = -.12; this.pitch = .36; this.yawT = this.yaw; this.pitchT = this.pitch; this.zoom = 1; this.zoomT = 1; this.mouse = [0, 0];
    this.focus = false; this.near = 0; this.maxDpr = 2; this.gap = { x: 0, y: 0, w: 400, h: 600 }; this.gapNow = null; this.selected = null; this.search = null;
    this.tuck = new Tuck(this); this.pip = { p: [0, 8, 2], v: [0,0,0], yaw: 0, spin: 0, env: [1,0,0] }; this.dob = { p: [-13, 0, 3.4], yaw: 1.5, tx: -4, tz: 3.2, wait: 2, hide: 0, hideT: 0, env: [1,0,0] };
    this.dob.p[1] = I.height(-13, 3.4); this.probeI = 0; this.leafT = 0; this.running = true;
  }
  setSky(name, now) { this.skyName = name; if (now) this.sky = JSON.parse(JSON.stringify(SKIES[name])); }
  // ---------- plants
  meshFor(kind, stage) { const k = kind + stage; return this.plantMesh[k] ||= this.r.mesh(plantVox(kind, stage)); }
  sync(list, quiet) { // list: [{id, kind, stage, slot}]
    const seen = new Set();
    for (const n of list) {
      const s = this.isle.slots[n.slot]; if (!s) continue; seen.add(n.id); let p = this.plants.get(n.id);
      if (!p) { p = { id: n.id, kind: n.kind, stage: n.stage, slot: n.slot, pos: [s.x, s.y, s.z], s: quiet ? 1 : 0, sv: 0, st: 1, wig: 0, bx: 0, bz: 0, yaw: hash3(s.x, 3, s.z) * TAU, env: null, flash: 0, dim: 1 }; this.plants.set(n.id, p); if (!quiet) { this.burst(p.pos, ['#7d4663','#46c2a2','#86dca9'], 16, 3); this.hooks.sound?.('sprout'); } }
      else if (p.kind !== n.kind || p.stage !== n.stage) { const up = n.stage > p.stage || p.kind !== n.kind; p.kind = n.kind; p.stage = n.stage; p.s = .7; p.sv = 0; p.flash = .5; this.burst([p.pos[0], p.pos[1] + 1, p.pos[2]], [SPECIES[n.kind].hex, '#fff0b0'], 14, 3); if (up) this.hooks.sound?.('grow'); }
      p.st = 1; p.dead = false;
    }
    for (const p of this.plants.values()) if (!seen.has(p.id) && !p.dead) { p.dead = true; p.st = 0; const h = plantHeight(p.kind, p.stage); for (let i = 0; i < 3; i++) this.burst([p.pos[0], p.pos[1] + h * i / 3, p.pos[2]], [SPECIES[p.kind].hex, '#5cc39a', '#2c8576'], 10, 4); this.hooks.sound?.('crumble'); }
  }
  select(id) { if (this.selected !== id) { this.selected = id; const p = this.plants.get(id); if (p) { p.wig = 1; } } }
  // ---------- particles
  add(o) { if (this.parts.length < 700) this.parts.push(Object.assign({ x:0,y:0,z:0,vx:0,vy:0,vz:0,g:-9,s:.3,life:1,age:0,c:[1,1,1],e:0,r:rand(TAU),q:rand(TAU),vr:rand(-4,4),drag:0 }, o)); }
  burst(p, cols, n, sp = 3, up = 1) { for (let i = 0; i < n; i++) this.add({ x: p[0]+rand(-.6,.6), y: p[1]+rand(0,.8), z: p[2]+rand(-.6,.6), vx: rand(-sp,sp)*.7, vy: rand(.6,1.4)*sp*up, vz: rand(-sp,sp)*.7, s: rand(.16,.36), life: rand(.6,1.2), c: hex3(pick(cols)), e: .12 }); }
  confetti(p) { for (let i = 0; i < 46; i++) this.add({ x: p[0], y: p[1]+5, z: p[2], vx: rand(-6,6), vy: rand(5,12), vz: rand(-3,5), s: rand(.2,.42), life: rand(1.4,2.4), g: -10, drag: 1.2, c: hex3(pick(['#ff7a5c','#ffb52e','#25b8a5','#a98bf0','#5a9df5','#ee6fa3'])), e: .35, vr: rand(-9,9) }); }
  // ---------- picking
  project(p) { const c = M4.pt(this.cam.vp, p); return [(c[0]*.5+.5)*this.w, (.5-c[1]*.5)*this.h, c[3]]; }
  hit(mx, my) {
    if (!this.cam) return null; const u = this.ppu, best = { d: 1e9 }; const test = (type, id, p, rad) => { const q = this.project(p), d = Math.hypot(q[0]-mx, q[1]-my); if (d < rad * u && d / rad < best.d) Object.assign(best, { d: d / rad, type, id, at: q }); };
    test('tuck', 0, [this.tuck.p[0], this.tuck.p[1]+3.4, this.tuck.p[2]], 3.2); test('pip', 0, this.pip.p, 1.5); test('dobbin', 0, [this.dob.p[0], this.dob.p[1]+1.6, this.dob.p[2]], 2.2);
    for (const p of this.plants.values()) if (!p.dead) { const h = plantHeight(p.kind, p.stage); test('plant', p.id, [p.pos[0], p.pos[1]+h*.55, p.pos[2]], Math.max(1.5, h*.5)); }
    return best.type ? best : null;
  }
  poke(type) {
    if (type === 'tuck') this.tuck.poked(); else if (type === 'pip') { this.pip.spin = 1; this.hooks.sound?.('pip'); this.burst(this.pip.p, ['#ffe08a','#ffb52e'], 12, 3); }
    else if (type === 'dobbin') { this.dob.hideT = 3.2; this.hooks.sound?.('boing'); }
  }
  // ---------- frame
  updateCam(dt) {
    const g = this.gap; if (!this.gapNow) this.gapNow = { ...g }; for (const k of ['x','y','w','h']) this.gapNow[k] = this.still ? g[k] : damp(this.gapNow[k], g[k], 6, dt); const n = this.gapNow;
    this.yaw = damp(this.yaw, this.yawT + (this.still ? 0 : this.mouse[0] * .07), 5, dt); this.pitch = damp(this.pitch, this.pitchT + (this.still ? 0 : this.mouse[1] * .035), 5, dt); this.zoom = damp(this.zoom, this.zoomT, 7, dt);
    this.near = this.still ? +this.focus : damp(this.near, this.focus ? 1 : 0, 6, dt); const N = this.near, T = this.tuck.p, side = this.tuck.asleep ? 4.5 : 0;
    const fov = .42, tan = Math.tan(fov/2), ppu = this.ppu = lerp(Math.min(n.w / 47, n.h / 53) * this.zoom, n.h / 9.2, N), D = this.h / (2 * tan * ppu), tgt = [lerp(0, T[0] + side, N), lerp(-6.2, T[1] + 3.5 - side * .5, N), lerp(-1, T[2], N)];
    const e = [tgt[0] + Math.sin(this.yaw)*Math.cos(this.pitch)*D, tgt[1] + Math.sin(this.pitch)*D, tgt[2] + Math.cos(this.yaw)*Math.cos(this.pitch)*D];
    const sx = (n.x + n.w/2) / this.w * 2 - 1, sy = 1 - (n.y + n.h/2) / this.h * 2, view = M4.look(e, tgt), proj = M4.persp(fov, this.w/this.h, Math.max(1, D-90), D+110, sx, sy);
    this.cam = { vp: M4.mul(proj, view), right: [view[0], view[4], view[8]], up: [view[1], view[5], view[9]], eye: e };
  }
  tick(dt) {
    this.w = this.canvas.clientWidth; this.h = this.canvas.clientHeight; if (!this.w || !this.h) return; this.r.resize(this.w, this.h, Math.min(this.maxDpr, devicePixelRatio || 1));
    this.t += dt; const t = this.t, S = this.sky, T = SKIES[this.skyName], k = 1 - Math.exp(-1.6 * dt);
    for (const f of Object.keys(T)) { if (Array.isArray(T[f])) for (let i = 0; i < T[f].length; i++) S[f][i] = lerp(S[f][i], T[f][i], k); else S[f] = f === 'moon' ? T[f] : lerp(S[f], T[f], k); }
    const l = Math.hypot(...S.sd); S.sunDir = S.sd.map(v => v / l); this.updateCam(dt);
    const draws = [], pl = [], pc = [], I = this.isle, M = M4.trs, id = M(0, this.still ? 0 : 0, 0);
    draws.push({ mesh: this.mGround, model: id }, { mesh: this.mDecor, model: id });
    for (const c of this.clouds) { if (!this.still) c.x += c.v * dt; if (c.x > 62) c.x = -62; draws.push({ mesh: c.m, model: M(c.x, c.y + Math.sin(t*.2+c.x*.1)*.4, c.z, 0,0,0, c.s), cast: false, fog: clamp(.28 + -c.z/110), env: [1,0,0] }); }
    for (const c of this.islets) draws.push({ mesh: c.m, model: M(c.x, c.y + Math.sin(t*.25+c.z)*.7, c.z, 0,.3,0, c.s), cast: false, fog: .5, env: [1,0,0] });

    // plants
    const tk = this.tuck, wind = this.still ? 0 : 1, many = this.plants.size; let i = 0;
    for (const p of this.plants.values()) {
      i++; if (!p.env || (this.probeI % 240) === i) p.env = I.probe([p.pos[0], p.pos[1]+1.4, p.pos[2]]);
      p.sv += ((p.st - p.s) * 130 - p.sv * 13) * dt; p.s += p.sv * dt; if (p.dead && p.s < .06) { this.plants.delete(p.id); continue; }
      const dx = p.pos[0]-tk.p[0], dz = p.pos[2]-tk.p[2], d = Math.hypot(dx, dz), near = tk.region === 'top' && d < 3 ? (1 - d/3) : 0; const nx = d > .01 ? dx/d : 1, nz = d > .01 ? dz/d : 0;
      p.bx = damp(p.bx, nx*near*1.1, 8, dt); p.bz = damp(p.bz, nz*near*1.1, 8, dt); p.wig = Math.max(0, p.wig - dt*1.1); p.flash = Math.max(0, p.flash - dt); const H = Math.max(3, plantHeight(p.kind, p.stage)/PLANT_SCALE), a = p.wig*Math.sin(t*22)*1.0;
      const on = !this.search || this.search.has(p.id); p.dim = damp(p.dim, on ? 1 : .3, 7, dt); const sel = p.id === this.selected, sc = PLANT_SCALE * Math.max(.01, p.s) * (on ? 1 : .8), sq = 1 + p.sv*.03;
      draws.push({ mesh: this.meshFor(p.kind, p.stage), model: M(p.pos[0], p.pos[1], p.pos[2], 0, p.yaw, 0, sc/sq, sc*sq, sc/sq), env: [p.env[0]*p.dim, p.env[1]*p.dim, 0], flash: p.flash*.5 + (sel ? .05+.04*Math.sin(t*3) : 0) + (p.hover ? .12 : 0), sway: [p.bx + a*.6 + wind*Math.sin(t*1.3 + p.pos[0]*.4)*.28, p.bz + wind*Math.sin(t*1.7 + p.pos[2]*.5)*.16, 1/(H*H)] });
    }

    // Pip hovers over the open note's plant
    const P = this.pip, sp = this.plants.get(this.selected); let tg = sp && !sp.dead ? [sp.pos[0] + Math.sin(t*1.1)*.9, sp.pos[1] + plantHeight(sp.kind, sp.stage) + 1.9 + Math.sin(t*2.3)*.35, sp.pos[2] + .6 + Math.cos(t*1.1)*.7] : [Math.sin(t*.35)*11, 8 + Math.sin(t*.8), Math.cos(t*.35)*3];
    for (let a = 0; a < 3; a++) { P.v[a] += ((tg[a]-P.p[a])*9 - P.v[a]*4.6)*dt; P.p[a] += P.v[a]*dt; } if (Math.hypot(P.v[0],P.v[2]) > .8) P.yaw += angDiff(P.yaw, Math.atan2(P.v[0],P.v[2]))*Math.min(1,dt*6); else P.yaw += angDiff(P.yaw, .3)*Math.min(1,dt*2);
    P.spin = Math.max(0, P.spin - dt*1.2); const ps = .24, pr = M(P.p[0],P.p[1],P.p[2], -.1 + clamp(Math.hypot(...P.v)*.05,0,.5), P.yaw + smooth(0,1,P.spin)*TAU*2, 0, ps); draws.push({ mesh: this.mPip.body, model: pr, env: [1,.6,0] }); const fl = Math.sin(t*34)*.75;
    draws.push({ mesh: this.mPip.wing, model: M4.mul(pr, M(1.2,2,0, 0,0,.35+fl)), env: [1,.6,0], cast: false }, { mesh: this.mPip.wing, model: M4.mul(pr, M(-1.2,2,0, 0,Math.PI,.35+fl)), env: [1,.6,0], cast: false });
    const gk = .8 + .2*Math.sin(t*3.1); pl.push(P.p[0],P.p[1],P.p[2],9); pc.push(1.5*gk*S.lamp*.6, .95*gk*S.lamp*.6, .4*gk*S.lamp*.6);
    if (!this.still && Math.random() < dt*7) this.add({ x: P.p[0], y: P.p[1]-.4, z: P.p[2]-.2, vx: rand(-.4,.4), vy: rand(-.6,0), vz: 0, g: -.3, s: rand(.08,.16), life: rand(.6,1.3), c: hex3('#ffd27a'), e: .9 });

    this.dobbin(dt, draws); tk.tick(dt, draws, pl, pc); while (pl.length < 12) { pl.push(0,-99,0,1); pc.push(0,0,0); }

    // drifting leaves, waterfall spray, fireflies
    if (!this.still) {
      this.leafT -= dt; if (this.leafT < 0) { this.leafT = rand(.5,1.4); const a = Math.random() < .65; this.add({ x: a ? -14+rand(-5,5) : 13+rand(-3,3), y: a ? 11 : 8, z: a ? -5 : -7, vx: rand(.3,1.2), vy: -.5, vz: rand(-.2,.6), g: -.25, drag: .5, s: rand(.22,.36), life: 7, c: hex3(a ? pick(['#ffb08a','#ff8668']) : '#ffb457'), sway: rand(TAU), vr: rand(-2,2) }); }
      if (Math.random() < dt*26) this.add({ x: 16.5+rand(-1.2,1.2), y: -18+rand(-2,2), z: 7.4, vx: rand(-1,1), vy: rand(-7,-3), vz: rand(0,.8), s: rand(.14,.34), life: rand(.5,1), c: hex3('#c5f1ff'), e: .1 });
      if (S.stars > .3 && Math.random() < dt*2.4) this.add({ x: rand(-18,14), y: rand(1,6), z: rand(-9,4), vx: rand(-.4,.4), vy: rand(-.1,.3), vz: rand(-.3,.3), g: 0, s: .14, life: rand(2,4), c: hex3('#e8ff9a'), e: 1, fade: 1 });
    }
    let np = 0; const D = this.r.pData; for (let j = this.parts.length - 1; j >= 0; j--) {
      const q = this.parts[j]; q.age += dt; if (q.age > q.life) { this.parts.splice(j, 1); continue; }
      q.vy += q.g*dt; if (q.drag) { const f = Math.exp(-q.drag*dt); q.vx *= f; q.vy *= f; q.vz *= f; } q.x += (q.vx + (q.sway ? Math.sin(q.age*2+q.sway)*.9 : 0))*dt; q.y += q.vy*dt; q.z += q.vz*dt; q.r += q.vr*dt; q.q += q.vr*.7*dt;
      const u = q.age/q.life, sz = q.s * (q.fade ? Math.sin(u*Math.PI) : u > .7 ? (1-u)/.3 : 1); if (np < this.r.maxP) { D.set([q.x,q.y,q.z,sz,q.c[0],q.c[1],q.c[2],q.e,q.r,q.q], np*10); np++; }
    }
    let ng = 0; const G = this.r.gData, lk = S.lamp/2; for (const g of I.glows) { const f = 1 + (this.still ? 0 : Math.sin(t*5+g.p[0])*.04 + Math.sin(t*11+g.p[1])*.03); G.set([g.p[0],g.p[1],g.p[2]+.6,g.s*f, ...g.c, g.k*lk], ng*8); ng++; }
    G.set([P.p[0],P.p[1],P.p[2],2.6*gk, 1,.7,.3, .45*Math.max(.35,lk)], ng*8); ng++;
    const fk = 1 + (this.still ? 0 : Math.sin(t*7)*.03 + Math.sin(t*13.7)*.02), od = 0;
    this.r.frame({ cam: this.cam, sky: S, draws, np, ng, time: t, pl, pc, lamp: [2.5*S.lamp*.62*fk, 1.5*S.lamp*.62*fk, .72*S.lamp*.62*fk], cool: [.12,.95,.95].map(v => v*(.5+S.lamp*.4)), orb: [(this.gapNow.x + this.gapNow.w*S.orb[0])*this.r.dpr, (this.h - this.gapNow.y - this.gapNow.h*(1-S.orb[1]))*this.r.dpr, 26*this.r.dpr*(1+this.zoom*.2)] });
    this.probeI++;
  }
  dobbin(dt, draws) {
    const d = this.dob, M = M4.trs, s = .27; d.hideT = Math.max(0, d.hideT - dt); d.hide = damp(d.hide, d.hideT > 0 ? 1 : 0, d.hideT > 0 ? 16 : 3, dt); let mv = 0;
    if (d.wait > 0) d.wait -= dt; else if (d.hide < .1) { const dx = d.tx-d.p[0], dz = d.tz-d.p[2], l = Math.hypot(dx,dz); if (l < .3) { d.wait = rand(3,9); d.tx = rand(-16,-5); d.tz = rand(2.2,4); } else { d.yaw += clamp(angDiff(d.yaw, Math.atan2(dx,dz)), -dt*1.1, dt*1.1); if (Math.abs(angDiff(d.yaw, Math.atan2(dx,dz))) < .5) { mv = 1; d.p[0] += Math.sin(d.yaw)*dt*.42; d.p[2] = Math.min(4.6, d.p[2] + Math.cos(d.yaw)*dt*.42); } } }
    d.p[1] = damp(d.p[1], this.isle.height(d.p[0], d.p[2]), 5, dt); if (this.probeI % 20 === 0) d.env = this.isle.probe([d.p[0], d.p[1]+2, d.p[2]]); const st = 1 + (mv && !this.still ? Math.sin(this.t*4)*.07 : 0), h = 1 - d.hide, env = d.env;
    const root = M(d.p[0], d.p[1], d.p[2], 0, d.yaw, 0, s); draws.push({ mesh: this.mDob.body, model: M4.mul(root, M(0,0,-d.hide*2, 0,0,0, 1, .25+.75*h, st*(.35+.65*h))), env }); const b = d.hide > .5 ? Math.abs(Math.sin(d.hideT*9))*.08*(d.hideT/3) : 0;
    draws.push({ mesh: this.mDob.shell, model: M4.mul(root, M(0, -d.hide*.4, -1.5, 0,0, this.still?0:Math.sin(this.t*2)*.03 + b)), env: [env[0], Math.max(.3,env[1]), 0] }); const ew = Math.sin(this.t*1.6)*.16; for (const x of [-1, 1]) draws.push({ mesh: this.mDob.eye, model: M4.mul(root, M(x*1.3 - .5, 6*h, 6.2 - d.hide*7, .2 + ew*x*.6, 0, -x*.28 + ew, h < .15 ? .01 : h)), env });
    if (!this.still && Math.random() < dt*1.6) this.add({ x: d.p[0]-Math.sin(d.yaw)*.8, y: d.p[1]+3.6, z: d.p[2]-Math.cos(d.yaw)*.8, vx: rand(.1,.4), vy: rand(.5,.9), g: .1, s: rand(.18,.32), life: rand(1.2,2.2), c: hex3('#e4d8ec'), fade: 1 });
  }
}

/* Tuck keeps the burrow. He plans a route, walks or climbs it, then does the job. */
class Tuck {
  constructor(w) { this.w = w; this.p = [-7, DEN_Y, 2.6]; this.region = 'den'; this.yaw = .3; this.q = []; this.act = null; this.at = 0; this.env = [1,1,0]; this.gait = 0; this.speed = 0; this.blink = 2; this.pose = { al:0, ar:0, alz:.12, arz:-.12, hx:0, hy:0, lean:0, bob:0, sq:1, roll:0 }; this.lastType = -99; this.idleAt = 6; this.happy = 0; this.asleep = false; this.lastNote = 0; this.stepD = 0; this.quill = 0; this.can = 0; this.awakeAt = 0; }
  route(region, x, z) {
    const out = [], top = this.w.isle.height, ex = HOLE.x; let from = [this.p[0], this.p[2]], reg = this.region;
    if (this.act?.k === 'climb' || this.act?.k === 'hop') { const rest = [this.act, ...this.q.filter(a => a.k === 'climb' || a.k === 'hop')]; const g = rest.at(-1).to; this.act = rest.shift(); out.push(...rest); reg = g[1] > -1 ? 'top' : 'den'; from = [g[0], g[2]]; }
    const walkTop = (a, b) => { if ((a[0]-ex)*(b[0]-ex) < 0 && Math.max(a[1], b[1]) > .2) out.push({ k:'walk', to:[ex + Math.sign(a[0]-ex)*3.4, 0, -1] }, { k:'walk', to:[ex + Math.sign(b[0]-ex)*3.4, 0, -1] }); out.push({ k:'walk', to:[b[0],0,b[1]] }); };
    if (reg !== region) {
      if (reg === 'top') { walkTop(from, [ex, -.4]); out.push({ k:'hop', to:[ex, .4, HOLE.z] }, { k:'climb', to:[ex, DEN_Y, HOLE.z] }); from = [ex, HOLE.z]; }
      else { out.push({ k:'walk', to:[ex,0,HOLE.z] }, { k:'climb', to:[ex, .4, HOLE.z] }, { k:'hop', to:[ex, top(ex,-.6), -.6] }); from = [ex, -.6]; }
    }
    if (region === 'top') walkTop(from, [x, z]); else out.push({ k:'walk', to:[x,0,z] }); return out;
  }
  start(list) { this.wake(); const cur = this.act; const moving = cur?.k === 'climb' || cur?.k === 'hop'; this.q = list; if (!moving) this.act = null; }
  wake() { if (this.asleep) { this.asleep = false; this.act = null; this.p = [9, DEN_Y, 3.4]; } this.awakeAt = this.w.t; }
  typing() { this.lastType = this.w.t; this.awakeAt = this.w.t; if (this.job === 'write' || this.job === 'plant' || this.job === 'cheer') return; this.job = 'write'; this.start([...this.route('den', -9.4, 3.1), { k:'do', a:'write', d:1e9, yaw:-.72 }]); }
  planted(slot) { const s = this.w.isle.slots[slot]; if (!s) return; this.job = 'plant'; const side = s.x > 0 ? -1 : 1; const r = this.route('top', s.x + side*2.3, Math.min(4, s.z + .7)); r.push({ k:'do', a:'water', d:2.6, yaw: side > 0 ? -1.15 : 1.15 }, { k:'do', a:'cheer', d:.9 }); this.start(r); }
  cheer() { this.job = 'cheer'; this.start([{ k:'do', a:'cheer', d:1.9, yaw:0 }]); this.w.confetti(this.p); }
  poked(quiet) { this.happy = 1.6; this.w.hooks.sound?.('tuck'); if (this.asleep) { this.wake(); } if (!this.act || this.act.k === 'do') { this.job = 'cheer'; this.start([{ k:'do', a:'wave', d:1.7, yaw:.1 }]); } if (!quiet) this.w.hooks.say?.(); }
  idle() {
    const w = this.w, n = Math.random(); this.job = 'idle';
    if (w.t - this.awakeAt > (w.skyName === 'night' ? 45 : 110)) { this.job = 'sleep'; this.q = [...this.route('den', 9, 3.4), { k:'sleep' }]; return; }
    const live = [...w.plants.values()].filter(p => !p.dead);
    if (n < .4 && live.length) { const p = pick(live), side = p.pos[0] > 0 ? -1 : 1; this.q = [...this.route('top', p.pos[0]+side*2.4, Math.min(4, p.pos[2]+.6)), { k:'do', a: Math.random() < .5 ? 'water' : 'sniff', d:3, yaw: side > 0 ? -1.1 : 1.1 }]; }
    else if (n < .55) this.q = [...this.route('top', 12, -.6), { k:'do', a:'sit', d:7, yaw:.45 }];
    else if (n < .72) this.q = [...this.route('den', -8, 2.6), { k:'do', a:'read', d:5, yaw:Math.PI*.92 }];
    else if (n < .86) this.q = [...this.route(this.region, this.region === 'den' ? -8 : 1.5, this.region === 'den' ? 4 : -1.2), { k:'do', a:'dance', d:4.4, yaw:0 }];
    else this.q = [{ k:'do', a:'look', d:3.5, yaw: rand(-.6,.6) }];
  }
  tick(dt, draws, pl, pc) {
    const w = this.w, t = w.t, S = .3, P = { al:0, ar:0, alz:.14, arz:-.14, hx:0, hy:0, lean:0, bob:0, sq:1 }; let moving = 0, wantQ = 0, wantC = 0;
    if (!this.act) { this.act = this.q.shift() || null; this.at = 0; if (!this.act) { this.idleAt -= dt; if (this.job !== 'idle' && this.job !== 'sleep') { this.job = 'idle'; this.idleAt = 1.5; } if (this.idleAt < 0) { this.idle(); this.idleAt = rand(2,5); } } }
    const a = this.act; this.at += dt; const turn = (y, k = 9) => this.yaw += angDiff(this.yaw, y) * Math.min(1, dt*k);
    if (a?.k === 'walk') {
      const dx = a.to[0]-this.p[0], dz = a.to[2]-this.p[2], l = Math.hypot(dx,dz), v = this.job === 'idle' || this.job === 'sleep' ? 3.6 : 8.2;
      if (l < .12) this.act = null; else { const s = Math.min(l, v*dt); this.p[0] += dx/l*s; this.p[2] += dz/l*s; turn(Math.atan2(dx,dz), 12); moving = v; this.gait += s*1.5; this.stepD += s; if (this.stepD > 2.1) { this.stepD = 0; w.hooks.sound?.('step', this.region); if (this.region === 'top') w.burst([this.p[0],this.p[1],this.p[2]], ['#46c2a2','#7d4663'], 2, 1.2); } }
      this.p[1] = this.region === 'top' ? damp(this.p[1], w.isle.height(this.p[0],this.p[2]), 16, dt) : DEN_Y;
      const c = Math.sin(this.gait); P.al = c*.8; P.ar = -c*.8; P.bob = Math.abs(Math.cos(this.gait))*1.1; P.lean = v > 5 ? .18 : .07; this.leg = c*(v > 5 ? .95 : .7);
    } else if (a?.k === 'climb') {
      const dy = a.to[1]-this.p[1], s = Math.sign(dy)*Math.min(Math.abs(dy), 9*dt); this.p[1] += s; this.p[0] = damp(this.p[0], a.to[0], 10, dt); this.p[2] = damp(this.p[2], a.to[2], 10, dt); turn(Math.PI, 14); this.gait += Math.abs(s)*1.7; const c = Math.sin(this.gait); P.al = -2.3 + c*.5; P.ar = -2.3 - c*.5; this.leg = c*.6; this.stepD += Math.abs(s); if (this.stepD > 1.9) { this.stepD = 0; w.hooks.sound?.('step','ladder'); }
      if (Math.abs(dy) < .02) { this.region = a.to[1] > -1 ? 'top' : 'den'; this.act = null; }
    } else if (a?.k === 'hop') {
      a.from ||= [...this.p]; const u = clamp(this.at/.32); for (let i = 0; i < 3; i++) this.p[i] = lerp(a.from[i], a.to[i], u); this.p[1] += Math.sin(u*Math.PI)*1.5; P.al = P.ar = -1.6*Math.sin(u*Math.PI); turn(Math.atan2(a.to[0]-a.from[0], a.to[2]-a.from[2]) || 0, 14); if (u >= 1) { this.region = 'top'; this.act = null; }
    } else if (a?.k === 'do') {
      if (a.yaw !== undefined) turn(a.yaw); const u = this.at; this.leg = 0; P.bob = Math.sin(t*2.4)*.12;
      if (a.a === 'write') { wantQ = 1; const busy = t - this.lastType < .5 ? 1 : .15; P.ar = -1.25 + Math.sin(t*21)*.22*busy; P.arz = .25 + Math.sin(t*13)*.18*busy; P.al = -1; P.lean = .06; P.hx = .1 + Math.sin(t*5)*.03; if (busy === 1 && Math.random() < dt*9) w.add({ x:-11.9+rand(-.4,.4), y:DEN_Y+3.6, z:3.2+rand(-.6,.6), vx:rand(-.6,.6), vy:rand(1.4,2.6), g:-3, s:rand(.12,.22), life:.8, c:hex3(pick(['#fff6fb','#ffd27a','#8df0d2'])), e:.6 }); if (t - this.lastType > 5) this.act = null; }
      else if (a.a === 'water') { wantC = 1; P.ar = -1.5; P.al = -1.35; P.lean = .12; P.hx = .15; if (u > .4 && Math.random() < dt*40) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); w.add({ x:this.p[0]+s*2.6+rand(-.2,.2), y:this.p[1]+2.9, z:this.p[2]+c*2.6+rand(-.2,.2), vx:s*rand(.3,1.4), vy:.4, vz:c*rand(.3,1.4), s:rand(.13,.24), life:.62, c:hex3('#8fe3ff'), e:.2 }); } }
      else if (a.a === 'cheer') { const j = Math.abs(Math.sin(u*8.4)); P.bob = j*5; P.al = P.ar = -2.7 + Math.sin(u*17)*.25; P.alz = .5; P.arz = -.5; P.sq = 1 + (j-.4)*.13; this.happy = .3; }
      else if (a.a === 'wave') { P.ar = -2.6; P.arz = -.5 + Math.sin(u*13)*.42; P.hy = .05; P.bob = Math.abs(Math.sin(u*6))*1.2; }
      else if (a.a === 'dance') { P.bob = Math.abs(Math.sin(u*5))*1.4; P.al = -1 + Math.sin(u*5)*1; P.ar = -1 - Math.sin(u*5)*1; P.hy = Math.sin(u*2.5)*.3; this.yaw += Math.sin(u*2.5)*dt*1.4; this.leg = Math.sin(u*5)*.3; this.happy = .2; }
      else if (a.a === 'sit') { P.bob = -1 + Math.sin(t*2)*.1; this.leg = 0; P.hx = -.12 + Math.sin(t*.7)*.06; P.hy = Math.sin(t*.4)*.25; }
      else if (a.a === 'sniff') { P.lean = .32; P.hx = .12 + Math.sin(t*9)*.05; }
      else if (a.a === 'read') { P.al = P.ar = -1.1; P.hx = .2; P.hy = Math.sin(t*1.1)*.2; }
      else { P.hy = Math.sin(u*1.7)*.55; }
      if (u > a.d) { this.act = null; if (a.a !== 'write' && this.job !== 'idle' && !this.q.length) this.job = 'done'; }
    } else if (a?.k === 'sleep') { this.asleep = true; this.p = [7.2, DEN_Y + 3.6, .4]; if (Math.random() < dt*.7) { this.zeds ||= []; this.zeds.push({ t:0, x:12, y:DEN_Y+5.2 }); w.hooks.sound?.('snore'); } if (t - this.awakeAt > 1e8) this.act = null; }
    else { P.bob = Math.sin(t*2.2)*.15; P.hy = Math.sin(t*.6)*.2; this.leg = 0; turn(.15, 3); }
    const o = this.pose; for (const k of ['al','ar','alz','arz','hx','hy','lean','sq']) o[k] = damp(o[k], P[k], moving || a?.k === 'climb' ? 26 : 13, dt); o.bob = damp(o.bob, P.bob, 24, dt); this.legN = damp(this.legN || 0, this.leg || 0, 24, dt); this.quill = damp(this.quill, wantQ, 10, dt); this.can = damp(this.can, wantC, 10, dt);
    this.happy = Math.max(0, this.happy - dt); this.blink -= dt; if (this.blink < -.13) this.blink = rand(1.8,5); const lid = this.asleep ? .14 : this.happy > 0 ? .34 : this.blink < 0 ? .1 : 1;
    if (w.probeI % 7 === 0) this.envT = w.isle.probe([this.p[0], this.p[1]+3, Math.max(this.p[2], 1)]); if (this.envT) for (let i = 0; i < 3; i++) this.env[i] = damp(this.env[i], this.envT[i], 8, dt);
    const M = M4.trs, X = M4.mul, env = this.env, D = (m, model) => draws.push({ mesh: w.mTuck[m], model, env }); let root;
    if (this.asleep) { const b = 1 + Math.sin(t*1.5)*.03; root = M(this.p[0], this.p[1], this.p[2], 0, 0, -Math.PI/2, S*b, S, S*b); } else root = M(this.p[0], this.p[1], this.p[2], 0, this.yaw, 0, S/Math.sqrt(o.sq), S*o.sq, S/Math.sqrt(o.sq));
    for (const [n, x, s] of [['footL',2.8,1],['footR',-2.8,-1]]) D(n, X(root, M(x, Math.max(0, this.legN*s*1.4) + (a?.a === 'cheer' ? o.bob*.92 : 0), this.legN*s*2.6, -this.legN*s*.5)));
    const body = X(root, M(0, 1 + o.bob, 0, o.lean)); D('body', body); const head = X(body, M(0, 8.6, .3, o.hx - o.lean*.6, o.hy)); D('head', head);
    for (const x of [-3.2, 3.2]) D('eyeL', X(head, M(x, 5.4 + (1-lid)*1.2, 4.75, 0,0,0, 1, lid, .7)));
    const AL = X(body, M(5, 7.6, .4, o.al, 0, o.alz)), AR = X(body, M(-5, 7.6, .4, o.ar, 0, o.arz)); D('armL', AL); D('armR', AR);
    if (this.quill > .05) D('quill', X(AR, M(0,-6,1.4, 1.1,0,.2, this.quill))); if (this.can > .05) D('can', X(AR, M(1.5,-5.6,2, 1.5,0,0, this.can*1.15)));
    if (this.zeds) { for (const z of this.zeds) { z.t += dt/3.4; if (z.t < 1) draws.push({ mesh: w.mZed, model: M(z.x + Math.sin(z.t*7)*.4, z.y + z.t*4.4, 3 + z.t*2.4, 0,0,Math.sin(z.t*6)*.2, .3*Math.sin(Math.min(1,z.t*1.15)*Math.PI)), env:[1,.7,0], cast:false }); } this.zeds = this.zeds.filter(z => z.t < 1); }
  }
}

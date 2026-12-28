'use strict';
/* Every model in the burrow, built from code. */
const GROUND_FRONT = 6, DEN_Y = -12, HOLE = { x: .5, z: 3.4 };

const SPECIES = {
  emberbell: { name: 'Emberbell', hex: '#ff7a5c' },
  moonpuff:  { name: 'Moonpuff',  hex: '#a98bf0' },
  sunspindle:{ name: 'Sunspindle',hex: '#ffb52e' },
  tidefern:  { name: 'Tidefern',  hex: '#25b8a5' },
  rosecap:   { name: 'Rosecap',   hex: '#ee6fa3' },
  frostberry:{ name: 'Frostberry',hex: '#5a9df5' }
};
const SPECIES_KEYS = Object.keys(SPECIES);
const PLANT_SCALE = .36;

function plantVox(kind, stage) {
  const v = new Vox(), st = C('#2c8576'), st2 = C('#3da38c'), lf = C('#5cc39a'), lf2 = C('#86dca9');
  const leaf = (x, y, z, s) => { for (let i = 0; i < 3; i++) v.set(x + s * i, y + (i > 1 ? 1 : i), z, i ? lf2 : lf); v.set(x + s, y, z, lf); };
  if (stage === 0) { v.box(0,0,0,0,2,0,st2); leaf(1,2,0,1); leaf(-1,3,0,-1); v.set(0,3,0,C(SPECIES[kind].hex,.35)); return v; }
  if (kind === 'emberbell') {
    const H = [0,7,12,17][stage], a = C('#ff7a5c',.12), b = C('#ff9f73',.18), g = C('#ffe0a0',.9); let px = 0;
    for (let y = 0; y < H; y++) { const x = Math.round(Math.sin(y / H * 2.6) * 2); v.set(x,y,0,y%5?st:st2); if (x !== px) v.set(px,y,0,st); px = x; }
    const bell = (x,y,z) => { v.box(x-1,y-1,z-1,x+1,y,z+1,a); v.box(x-1,y-2,z-1,x+1,y-2,z+1,b); v.del(x,y-2,z); v.set(x,y-2,z,g); v.set(x,y+1,z,st2); };
    for (let i = 0, y = H - 1; y > 4; y -= 4, i++) { const s = i % 2 ? -1 : 1, x = Math.round(Math.sin(y / H * 2.6) * 2); v.set(x+s,y+1,0,st2); v.set(x+2*s,y+1,0,st2); bell(x+3*s, y-1, i%3-1); }
    leaf(1,1,0,1); leaf(-1,2,0,-1); if (stage > 1) leaf(1,4,1,1);
  } else if (kind === 'moonpuff') {
    const put = (x,z,H,r) => { v.box(x,0,z,x,H,z,st); v.ball(x+.5,H+r,z+.5,r,r,r,(a,b,c,q)=> q>.55 ? (hash3(a,b,c)>.5?C('#c6b0ff',.12):C('#a98bf0',.1)) : C('#efe6ff',.5), (a,b,c,q)=> q<.72 || (a+b+c)%2===0); };
    put(0,0,[0,4,7,10][stage],[0,1.9,2.6,3.5][stage]); if (stage > 1) put(-3,2,3,1.8); if (stage > 2) put(4,1,5,2.2); leaf(1,1,0,1); leaf(-1,1,1,-1);
  } else if (kind === 'sunspindle') {
    const H = [0,8,13,18][stage]; v.box(0,0,0,0,H,0,st);
    for (let y = 3; y <= H; y++) { const t = (y-3)/(H-3), r = Math.max(0, Math.round((1-t)*2.3)); for (let k = 0; k < 4; k++) { if ((y+k)%2) continue; const [dx,dz] = [[1,0],[0,1],[-1,0],[0,-1]][k]; for (let i = 1; i <= r; i++) v.set(dx*i,y,dz*i,i===r?C('#ffd35c',.3):C('#ffb52e',.1)); } v.set(0,y,0,C(t>.8?'#fff0b0':'#f39a1e',t>.8?.7:.08)); }
    leaf(1,1,0,1); leaf(-1,0,0,-1);
  } else if (kind === 'tidefern') {
    const n = [0,4,6,8][stage], L = [0,6,9,12][stage];
    for (let i = 0; i < n; i++) { const a = i/n*TAU+.35; for (let s = 0; s < L; s++) { const t = s/L, r = t*L*.5, y = Math.round(Math.sin(t*2.5)*L*.78), x = Math.round(Math.cos(a)*r), z = Math.round(Math.sin(a)*r); v.set(x,y,z,C(t>.72?'#8df0d2':t>.35?'#25b8a5':'#17867f',t>.72?.22:0)); v.set(x,Math.max(0,y-1),z,C('#17867f')); if (s%2 && t>.3) { v.set(x+Math.round(-Math.sin(a)),y,z+Math.round(Math.cos(a)),C('#25b8a5')); v.set(x-Math.round(-Math.sin(a)),y,z-Math.round(Math.cos(a)),C('#25b8a5')); } } }
    v.box(0,0,0,0,1,0,st);
  } else if (kind === 'rosecap') {
    const cap = (x,z,h,r) => { v.box(x-1,0,z-1,x,h,z,(a,b,c)=>C(b<h-1?'#ffe9e2':'#f7c9d0')); v.ball(x,h,z,r,r*.85,r,(a,b,c,q)=> b===h ? C('#ffc6d6',.25) : hash3(a>>1,b,c>>1)>.82?C('#ffe3ec',.2):C(b>h+r*.45?'#f78bb5':'#ee6fa3',.04), (a,b)=>b>=h); };
    cap(0,0,[0,3,6,9][stage],[0,3.2,4.4,5.8][stage]); if (stage>1) cap(-5,3,2,2.4); if (stage>2) cap(5,3,4,3);
  } else {
    const r = [0,2.6,3.9,5.2][stage]; v.ball(0,r*.75,0,r,r*.95,r,(a,b,c,q)=>hash3(a,b,c)>.5?C('#2f7d8f'):C('#3b97a3'),(a,b,c,q)=>b>=0&&(q<.7||hash3(a,b,c)>.35));
    const n=[0,6,13,22][stage]; for (let i=0;i<n;i++){ const y=1-(i+.5)/n*1.35, a=i*2.4, q=Math.sqrt(Math.max(0,1-y*y)); const X=Math.round(Math.cos(a)*q*r-.5),Y=Math.max(1,Math.round(y*r*.95+r*.75-.5)),Z=Math.round(Math.sin(a)*q*r-.5); v.set(X,Y,Z,C('#7fb8ff',.75)); }
  }
  return v;
}
const plantHeight = (vox => { const c = {}; return (k, s) => { const key = k + s; if (!(key in c)) { let h = 0; vox(k, s).each((x, y) => h = Math.max(h, y + 1)); c[key] = h * PLANT_SCALE; } return c[key]; }; })(plantVox);

/* Little isometric picture of a plant for the list and the picker. */
const iconCache = {};
function plantIcon(kind, stage) {
  const k = kind + stage; if (iconCache[k]) return iconCache[k];
  const list = []; plantVox(kind, stage).each((x, y, z, c) => list.push([x, y, z, c]));
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9; const S = 96;
  const pr = (x, y, z) => [(x - z) * .866, (x + z) * .5 - y];
  for (const [x, y, z] of list) for (const [i, j, l] of [[0,0,0],[1,0,0],[0,0,1],[1,1,1],[0,1,0],[1,0,1]]) { const p = pr(x+i, y+j, z+l); a = Math.min(a,p[0]); b = Math.max(b,p[0]); c = Math.min(c,p[1]); d = Math.max(d,p[1]); }
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), s = Math.min((S-8)/(b-a), (S-8)/(d-c), 9), ox = S/2-(a+b)/2*s, oy = S-4-d*s;
  list.sort((p, q) => (p[0]+p[1]+p[2]) - (q[0]+q[1]+q[2]));
  const face = (pts, col, m) => { g.beginPath(); pts.forEach((p, i) => { const q = pr(...p); g[i?'lineTo':'moveTo'](q[0]*s+ox, q[1]*s+oy); }); g.closePath(); g.fillStyle = g.strokeStyle = `rgb(${col.r*m|0},${col.g*m|0},${col.b*m|0})`; g.lineWidth = .6; g.fill(); g.stroke(); };
  for (const [x, y, z, ci] of list) { const o = PAL[ci]; face([[x,y+1,z],[x+1,y+1,z],[x+1,y+1,z+1],[x,y+1,z+1]], o, 1); face([[x,y,z+1],[x+1,y,z+1],[x+1,y+1,z+1],[x,y+1,z+1]], o, .82); face([[x+1,y,z],[x+1,y,z+1],[x+1,y+1,z+1],[x+1,y+1,z]], o, .66); }
  return iconCache[k] = cv.toDataURL();
}

/* ---------- The isle ---------- */
function buildIsle() {
  const v = new Vox(), tops = new Map(), key = (x, z) => x * 100 + z;
  const moss = [C('#2a9c89'), C('#36ab90'), C('#1f8b80'), C('#4bb795')], mossD = C('#17746f');
  const loam = [C('#7d4663'), C('#733f5d')], clay = [C('#d98c7a'), C('#cd7f72')], plum = [C('#5d3a63'), C('#553459')], rose = [C('#a55670'), C('#99506a')], deep = [C('#3f3666'), C('#383060')];
  const pebble = C('#e6cfc4'), amber = C('#ffb347', .55), root = C('#b98a62');
  for (let x = -23; x <= 23; x++) for (let z = -15; z <= GROUND_FRONT; z++) {
    const rn = Math.hypot((x + .5) / 22.5, (z - GROUND_FRONT) / 20.5) + (noise2(x * .17 + 9, z * .17) - .5) * .2;
    if (rn >= 1) continue;
    let top = Math.round(noise2(x * .1, z * .1 + 4) * 1.4 - .4 + 3.2 * smooth(-3, -13, z) * (.55 + .6 * noise2(x * .08 + 3, 2)));
    if (Math.abs(x) < 6 && z > -5) top = 0; if (x > 9 && z > -3) top = 0; top = Math.max(0, top);
    const bot = -Math.floor(27 * (1 - Math.pow(rn, 1.9)) + noise2(x * .5, z * .5) * 4) - 1;
    tops.set(key(x, z), top);
    const drip = 1 + Math.floor(hash3(x, 1, 5) * 3);
    for (let y = bot; y < top; y++) {
      const d = top - 1 - y, w = d + noise3(x * .13, y * .05, z * .13) * 4 - 2, h = hash3(x, y, z), two = h > .5 ? 1 : 0;
      let c;
      if (d < 1) c = moss[Math.floor(noise2(x * .35, z * .35) * 3.99)];
      else if (d < (z === GROUND_FRONT ? drip : 2)) c = mossD;
      else if (w < 6) c = loam[two]; else if (w < 8) c = clay[two]; else if (w < 15) c = plum[two]; else if (w < 17) c = rose[two]; else c = deep[two];
      if (d > 2) { const p = hash3(x >> 1, y >> 1, z >> 1); if (p > .972) c = pebble; else if (d > 11 && hash3(x, y + 40, z) > .991) c = amber; }
      v.set(x, y, z, c);
    }
    if (hash3(x, 9, z) > .72 && z < GROUND_FRONT) { const n = Math.floor(hash3(x, 3, z) * 5); for (let i = 1; i <= n; i++) v.set(x, bot - i, z, i === n ? C('#5fcfa6') : C('#2b8f86')); }
  }
  // roots seen through the cut face
  for (const [sx, len, dir] of [[-17, 15, 1], [-20, 7, 1], [17, 6, -1], [14, 5, -1]]) { let x = sx, y = -2; for (let i = 0; i < len; i++) { if (v.has(x, y, GROUND_FRONT)) v.set(x, y, GROUND_FRONT, root); y--; if (hash3(i, sx, 2) > .5) x += hash3(i, sx, 8) > .35 ? dir : -dir; } }

  // rooms
  const wood = [C('#c98a5a'), C('#bd7d50')], beam = C('#8a4f3d'), beamL = C('#a8634a'), plaster = [C('#f0c9a8'), C('#ebbf9d')], wains = [C('#d9836c'), C('#cf7863')];
  const inside = (x, y, z, r) => { if (z < r.z0 || y < r.y0 || y > r.y1 || x < r.x0 || x > r.x1) return false; const cx = (r.x0 + r.x1 + 1) / 2, hx = (r.x1 - r.x0 + 1) / 2, t = (y + .5 - (r.y1 - 3)) / 4; if (t <= 0) return true; return Math.pow(Math.abs(x + .5 - cx) / hx, 2.6) + Math.pow(t, 2.6) < 1; };
  const rooms = [{ x0: -14, x1: -4, y0: DEN_Y, y1: -4, z0: -3 }, { x0: 5, x1: 13, y0: DEN_Y, y1: -4, z0: -3 }];
  const hall = { x0: -6, x1: 7, y0: DEN_Y, y1: -5, z0: 1 }, shaft = { x0: -2, x1: 2, y0: DEN_Y, y1: 1, z0: 2 };
  const open = (x, y, z) => rooms.some(r => inside(x, y, z, r)) || inside(x, y, z, hall) || (x >= shaft.x0 && x <= shaft.x1 && z >= shaft.z0 && y >= DEN_Y && y < 3 && z <= GROUND_FRONT);
  const cav = (x, y, z) => { const a = (x + .5 - .5) / 6.2, b = (y + .5 + 19) / 3.6, c = (z - GROUND_FRONT) / 5; return a*a + b*b + c*c < 1; };
  for (let x = -16; x <= 16; x++) for (let y = -24; y <= 3; y++) for (let z = -5; z <= GROUND_FRONT; z++) if (open(x, y, z) || cav(x, y, z)) v.del(x, y, z);
  for (let x = -16; x <= 16; x++) for (let y = -14; y <= 0; y++) for (let z = -5; z <= GROUND_FRONT; z++) {
    if (!v.has(x, y, z)) continue;
    if (open(x, y + 1, z)) v.set(x, y, z, wood[(x + (z >> 2)) & 1]);
    else if (open(x, y, z + 1)) v.set(x, y, z, y < DEN_Y + 3 ? wains[x & 1] : y === DEN_Y + 3 ? beamL : plaster[hash3(x, y, z) > .5 ? 1 : 0]);
    else if (open(x, y - 1, z) || open(x - 1, y, z) || open(x + 1, y, z)) v.set(x, y, z, y > -3 ? loam[0] : (z === GROUND_FRONT || z % 3 === 0) ? beam : beamL);
  }
  for (const k of tops.keys()) { const x = Math.round(k / 100), z = k - x * 100; if (x >= shaft.x0 && x <= shaft.x1 && z >= shaft.z0) tops.set(k, 0); }

  // pond and the fall over the edge
  const wt = C('#4fc3e8', .06, 1), wt2 = C('#6bd3ee', .06, 1);
  const pond = (x, z) => Math.pow((x + .5 - 16) / 3.7, 2) + Math.pow((z - 4.2) / 4.4, 2) < 1;
  for (let x = 11; x <= 21; x++) for (let z = -3; z <= GROUND_FRONT; z++) if (tops.has(key(x, z))) {
    if (pond(x, z)) { v.del(x, 0, z); v.del(x, 1, z); v.set(x, -1, z, wt); }
    else if (pond(x+1,z)||pond(x-1,z)||pond(x,z+1)||pond(x,z-1)) v.set(x, 0, z, hash3(x,4,z) > .55 ? C('#e6cfc4') : C('#c9a9ab'));
  }
  for (let x = 15; x <= 17; x++) for (let y = -1; y >= -21 + Math.abs(x - 16) * 3; y--) v.set(x, y, GROUND_FRONT + 1, x === 16 ? wt2 : wt);

  /* ---------- finer scenery, half-size cubes ---------- */
  const d = new Vox(), lamps = [], cools = [], glows = [];
  const topAt = (x, z) => tops.get(key(Math.floor(x), Math.floor(z))) ?? 0;
  const bark = [C('#8b5566'), C('#7a4a5e')], tree = (wx, wz, h, cols, blobs, lean) => {
    const y0 = topAt(wx, wz) * 2; let x = wx * 2, z = wz * 2;
    for (let i = -2; i < h * 2; i++) { const t = i / (h * 2), r = Math.max(1, Math.round(2.4 * (1 - t * .6) + (i < 3 ? 1.4 - i * .4 : 0))); const ox = Math.round(Math.sin(t * 2.4) * lean); d.ball(x + ox, y0 + i + .5, z, r, .9, r, (a, b, c) => bark[hash3(a, b >> 1, c) > .5 ? 1 : 0]); }
    for (const [bx, by, bz, r] of blobs) d.ball(x + bx, y0 + h * 2 + by, z + bz, r, r * .78, r, (a, b, c, q) => { const t = (b - (y0 + h * 2 + by)) / r + (hash3(a, b, c) - .5) * .7; return cols[t > .45 ? 0 : t > -.15 ? 1 : 2]; }, (a, b, c, q) => q < .72 || hash3(a, b, c) > .42);
  };
  tree(-14.5, -7, 9, [C('#ffb08a'), C('#ff8668'), C('#dd5b63')], [[4,2,0,9],[-6,0,3,7.5],[9,-3,4,6.5],[1,7,-2,7],[-3,-4,-5,6]], 4);
  tree(13.5, -8, 6, [C('#ffd98a'), C('#ffb457'), C('#e98246')], [[0,1,0,7],[5,-2,3,5],[-5,-1,2,5]], -3);
  // hatch, its lantern and the ladder
  for (let a = 0; a < 40; a++) { const t = a / 40 * TAU, x = Math.round(.5 * 2 + Math.cos(t) * 6.4 - .5), z = Math.round(2 * 2 + Math.sin(t) * 5.4 - 2); if (z < 4 || Math.abs(x) > 5) if (z < 13) d.set(x, 0, z, C(a % 4 ? '#e6cfc4' : '#c9a9ab')); }
  for (let y = DEN_Y * 2; y < 3; y++) { d.set(-2, y, 4, C('#e0a36c')); d.set(3, y, 4, C('#e0a36c')); if ((y & 1) === 0) d.box(-1, y, 4, 2, y, 4, C('#f0bd86')); }
  const lantern = (x, y, z) => { d.box(x-1,y,z-1,x+1,y,z+1,C('#5a3550')); d.box(x-1,y+1,z-1,x+1,y+3,z+1,(a,b,c)=> C(a===x||c===z?'#ffcf74':'#ee9f45',.55)); d.box(x-1,y+4,z-1,x+1,y+4,z+1,C('#5a3550')); d.set(x,y+5,z,C('#5a3550')); const p=[x/2+.25,y/2+1.2,z/2+.25]; lamps.push({ p, r: 13, k: 1 }); glows.push({ p, s: 4.2, c: [1,.62,.28], k: .5 }); };
  d.box(-10,0,2,-10,8,2,C('#8a4f3d')); d.box(-10,8,2,-7,8,2,C('#8a4f3d')); lantern(-7,3,2);
  // study: books, desk, rug
  const books = ['#ff7a5c','#25b8a5','#ffb52e','#a98bf0','#5a9df5','#ee6fa3','#efe6ff'];
  const bx0 = -24, by0 = DEN_Y * 2;
  d.box(bx0, by0, -6, bx0 + 11, by0 + 12, -5, C('#8a4f3d'));
  for (let s = 0; s < 3; s++) { d.box(bx0, by0 + s*4, -4, bx0 + 11, by0 + s*4, -4, C('#a8634a')); for (let x = bx0 + 1; x < bx0 + 11; x++) { const h = 2 + (hash3(x, s, 1) > .45 ? 1 : 0); if (hash3(x, s, 7) > .12) d.box(x, by0 + s*4 + 1, -4, x, by0 + s*4 + h, -4, C(books[Math.floor(hash3(x, s, 3) * 7)])); } }
  d.box(bx0, by0, -4, bx0, by0 + 12, -4, C('#8a4f3d')); d.box(bx0 + 11, by0, -4, bx0 + 11, by0 + 12, -4, C('#8a4f3d')); d.box(bx0, by0 + 12, -4, bx0 + 11, by0 + 12, -4, C('#a8634a'));
  d.box(-27, by0 + 5, 3, -22, by0 + 5, 9, C('#e0a36c')); for (const [x, z] of [[-26,3],[-22,3],[-26,9],[-22,9]]) d.box(x, by0, z, x, by0 + 4, z, C('#a8634a'));
  d.box(-25, by0 + 6, 5, -23, by0 + 6, 8, C('#fff4e4', .12)); d.box(-24, by0 + 6, 5, -24, by0 + 6, 8, C('#d9b7a8')); d.set(-26, by0 + 6, 4, C('#5a3550')); d.set(-26, by0 + 7, 4, C('#ffd27a', 1)); glows.push({ p: [-12.7, DEN_Y + 3.8, 2.2], s: 2.2, c: [1,.6,.25], k: .5 });
  d.box(-19, by0, 2, -11, by0, 9, (x, y, z) => C(x === -19 || x === -11 || z === 2 || z === 9 ? '#ffb52e' : (x + z) % 4 === 0 ? '#ff9f73' : '#c2506c'));
  // bedroom: bed, round window lamp, plant pot
  d.box(12, by0, -4, 25, by0 + 2, 3, C('#a8634a')); d.box(12, by0 + 3, -4, 25, by0 + 3, 3, C('#efe6ff')); d.box(12, by0 + 4, -4, 18, by0 + 4, 3, (x, y, z) => C((x + z) % 3 ? '#25b8a5' : '#8df0d2')); d.box(21, by0 + 4, -3, 24, by0 + 4, 2, C('#fff6fb')); d.box(26, by0, -4, 26, by0 + 7, 3, C('#8a4f3d'));
  d.ball(17.5, by0 + 12, -5.5, 3.4, 3.4, 1, (x, y) => (x === 17 || y === by0 + 12) ? C('#8a4f3d') : C('#b9a3ff', .55)); 
  // hanging lamps
  for (const [x, z] of [[-11, 2], [11, 3]]) { d.box(x, -13, z, x, -9, z, C('#5a3550')); lantern(x, -18, z); }
  // crystal cellar
  for (const [x, z, h, c] of [[-6,6,5,'#5ef0d8'],[-3,4,8,'#7ff7e2'],[1,3,6,'#5ef0d8'],[4,5,9,'#8fd8ff'],[8,7,5,'#7ff7e2'],[-9,9,3,'#8fd8ff'],[10,10,3,'#5ef0d8']]) { const lean = hash3(x, z, 1) > .5 ? 1 : -1; let y0 = -45; while (y0 < -36 && v.has(Math.floor(x/2), Math.floor(y0/2), Math.floor(z/2))) y0++; for (let i = -1; i < h; i++) { const o = Math.round(i * .25) * lean, r = i > h - 3 ? 0 : 1; d.box(x+o, y0+i, z, x+o+r, y0+i, z+r, C(c, .62)); } }
  cools.push({ p: [.5, -19, 4.5], r: 12, k: 1 }); glows.push({ p: [.5, -19.2, 4], s: 7, c: [.2,.85,.8], k: .3 });
  // meadow bits
  for (const [k, top] of tops) {
    const x = Math.round(k / 100), z = k - x * 100; if (pond(x, z) || (Math.abs(x) < 6 && z > -2)) continue;
    const h = hash3(x, 20, z), Y = top * 2;
    if (h > .8) { const n = 1 + Math.floor(hash3(x, 21, z) * 3); const X = x * 2 + (h > .9 ? 1 : 0), Z = z * 2; d.box(X, Y, Z, X, Y + n - 1, Z, C(n > 2 ? '#86dca9' : '#46c2a2')); }
    else if (h < .035 && z < 4) { const X = x*2, Z = z*2; d.set(X,Y,Z,C('#2ba08f')); d.set(X,Y+1,Z,C(books[Math.floor(hash3(x,22,z)*6)],.15)); }
    else if (h < .05) { d.box(x*2,Y,z*2,x*2+1,Y,z*2+1,C('#c9a9ab')); d.set(x*2,Y+1,z*2,C('#e6cfc4')); }
  }
  // stone steps from hatch to pond
  for (const [x, z] of [[5,-1.5],[7.5,-1.8],[10,-1.2]]) d.box(x*2, 0, Math.round(z*2), x*2+2, 0, Math.round(z*2)+2, C('#d8bfc0'));
  // bench by the pond
  d.box(20, 0, -5, 20, 2, -3, C('#8a4f3d')); d.box(28, 0, -5, 28, 2, -3, C('#8a4f3d')); d.box(19, 3, -5, 29, 3, -2, C('#e0a36c')); d.box(19, 5, -6, 29, 6, -6, C('#e0a36c')); d.box(20, 3, -6, 20, 6, -6, C('#8a4f3d')); d.box(28, 3, -6, 28, 6, -6, C('#8a4f3d'));

  /* ---------- occupancy, for light baking ---------- */
  const NX = 108, NY = 150, NZ = 60, X0 = -27, Y0 = -36, Z0 = -18, G = new Uint8Array(NX * NY * NZ);
  const put = (i, j, k) => { if (i >= 0 && j >= 0 && k >= 0 && i < NX && j < NY && k < NZ) G[i + NX * (j + NY * k)] = 1; };
  v.each((x, y, z) => { for (let a = 0; a < 8; a++) put((x - X0) * 2 + (a & 1), (y - Y0) * 2 + (a >> 1 & 1), (z - Z0) * 2 + (a >> 2)); });
  d.each((x, y, z, c) => { if (PAL[c].e < .5) put(x - X0 * 2, y - Y0 * 2, z - Z0 * 2); });
  const occ = (x, y, z) => { const i = Math.floor((x - X0) * 2), j = Math.floor((y - Y0) * 2), k = Math.floor((z - Z0) * 2); return i >= 0 && j >= 0 && k >= 0 && i < NX && j < NY && k < NZ ? G[i + NX * (j + NY * k)] : 0; };
  const rays = []; for (let i = 0; i < 44; i++) { const y = 1 - (i + .5) / 44 * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; rays.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const seen = (p, x, y, z) => { const dx = p[0]-x, dy = p[1]-y, dz = p[2]-z, l = Math.hypot(dx,dy,dz), n = Math.floor(l / .5) - 2; for (let i = 1; i < n; i++) { const t = i * .5 / l; if (occ(x+dx*t, y+dy*t, z+dz*t)) return 0; } return 1; };
  const gather = (list, x, y, z, nx, ny, nz) => { let s = 0; for (const L of list) { const dx = L.p[0]-x, dy = L.p[1]-y, dz = L.p[2]-z, l = Math.hypot(dx,dy,dz); if (l > L.r) continue; const nd = nx||ny||nz ? Math.max(0,(dx*nx+dy*ny+dz*nz)/l)*.8+.2 : .75; if (nd <= .2) continue; const a = 1 - l / L.r; s += a * a * nd * L.k * seen(L.p, x, y, z); } return s; };
  const light = (x, y, z, nx, ny, nz) => {
    const sx = x + nx * .3, sy = y + ny * .3, sz = z + nz * .3; let s = 0, t = 0;
    for (const r of rays) { const q = r[0]*nx + r[1]*ny + r[2]*nz; if (q < .08) continue; const w = q * (.4 + .6 * Math.max(0, r[1])); t += w; let hit = 0; for (let i = 1; i < 26; i++) if (occ(sx + r[0]*i*.55, sy + r[1]*i*.55, sz + r[2]*i*.55)) { hit = 1; break; } if (!hit) s += w; }
    return [t ? .1 + .9 * s / t : 1, gather(lamps, sx, sy, sz, nx, ny, nz), gather(cools, sx, sy, sz, nx, ny, nz)];
  };
  const probe = p => { let s = 0, t = 0; for (const r of rays) { if (r[1] < -.2) continue; const w = .4 + .6 * r[1]; t += w; let hit = 0; for (let i = 1; i < 24; i++) if (occ(p[0] + r[0]*i*.55, p[1] + r[1]*i*.55, p[2] + r[2]*i*.55)) { hit = 1; break; } if (!hit) s += w; } return [.15 + .85 * s / t, gather(lamps, p[0], p[1], p[2], 0,0,0) * 1.2, gather(cools, p[0], p[1], p[2], 0,0,0)]; };

  /* ---------- where plants can grow, nearest the middle first ---------- */
  const cand = [];
  for (const [k, top] of tops) {
    const x = Math.round(k / 100), z = k - x * 100;
    if (z > 4 || pond(x, z) || Math.hypot(x - 16, z - 4) < 6 || (Math.abs(x - .5) < 5.4 && z > -2.5) || Math.hypot(x + 14, z + 7) < 3.6 || Math.hypot(x - 13.5, z + 8) < 3 || (x > 8.5 && x < 16 && z > -5) || Math.hypot(x + 5, z - 1) < 2) continue;
    let ok = true; for (const [a, b] of [[2,0],[-2,0],[0,-2],[0,1]]) { const n = tops.get(key(x+a, z+b)); if (n === undefined || Math.abs(n - top) > 1) ok = false; }
    if (ok) cand.push({ x: x + .5, z: z + .5, y: top, w: Math.abs(x + 1) * .5 + Math.abs(z + 1) * .9 + hash3(x, 50, z) * 5 });
  }
  cand.sort((a, b) => a.w - b.w); const slots = [];
  for (const c of cand) if (slots.every(s => Math.hypot(s.x - c.x, (s.z - c.z) * 1.1) > 3.5)) slots.push(c);
  const height = (x, z) => { const fx = Math.floor(x - .5), fz = Math.floor(z - .5), u = x - .5 - fx, w = z - .5 - fz, g = (a, b) => tops.get(key(a, b)) ?? topAt(clamp(x, -18, 18), clamp(z, -9, 4)); return lerp(lerp(g(fx, fz), g(fx+1, fz), u), lerp(g(fx, fz+1), g(fx+1, fz+1), u), w); };
  return { ground: v, decor: d, light, probe, slots, glows, height };
}

/* ---------- The cast. Units are small cubes, y up, facing +z ---------- */
function tuckParts() {
  const fur = [C('#7463a6'), C('#6c5b9d')], furL = C('#8d7bbd'), cream = C('#ffe6d2'), pink = C('#ff9c97'), pinkD = C('#f07f86'), ink = C('#241536'), white = C('#ffffff', .5), sc = C('#ffb52e'), scD = C('#f0951f'), cap = [C('#b06a3f'), C('#9a5833')], rim = C('#d9925b');
  const f = (x, y, z) => fur[hash3(x, y, z) > .5 ? 1 : 0], P = {};
  let v = new Vox(); v.ball(0,5,0,5.4,5.2,4.6,f); v.ball(0,4.6,1.6,3.9,4,3.6,cream,(x,y,z)=>z>1); v.ball(0,3,-4.4,1.8,1.8,1.8,furL);
  v.ball(0,9.2,0,5,1.5,4.6,(x,y,z)=>x%2?sc:scD); v.box(2,5,4,3,8,4,sc); v.box(2,4,4,3,4,4,scD); P.body = v;
  v = new Vox(); v.ball(0,4.6,0,6.4,5.2,5.4,f); v.ball(0,3.1,3.6,3.3,2.4,3,cream,(x,y,z)=>z>2);
  v.box(-1,4,6,0,4,6,pinkD); v.box(-1,5,6,0,5,6,pink); v.box(-2,4,5,1,5,5,pink); v.box(-5,2,4,-4,2,4,pink); v.box(3,2,4,4,2,4,pink);
  v.ball(-6,7.6,-1,2.1,2.3,1.4,(x,y,z)=>z>=-1&&y>6&&y<9&&x>-8&&x<-5?pink:f(x,y,z)); v.ball(6,7.6,-1,2.1,2.3,1.4,(x,y,z)=>z>=-1&&y>6&&y<9&&x>4&&x<7?pink:f(x,y,z));
  v.ball(0,8.2,-.4,5.4,4,5,(x,y,z)=>y===8?rim:cap[(x+y+z)&1],(x,y)=>y>=8); v.box(-1,12,-1,0,13,0,rim); v.set(0,14,-1,rim); P.head = v;
  v = new Vox(); v.box(-1,0,0,0,2,0,ink); v.set(-1,2,0,white); P.eyeL = v; P.eyeR = v;
  v = new Vox(); v.ball(0,-2,0,1.7,2.6,1.8,f); v.box(-2,-6,-1,1,-4,1,pink); v.set(-2,-7,1,cream); v.set(0,-7,1,cream); P.armL = v; P.armR = v;
  v = new Vox(); v.box(-2,0,-2,1,1,3,pink); v.box(-2,0,3,1,0,3,pinkD); P.footL = v; P.footR = v;
  v = new Vox(); v.box(0,0,0,0,6,0,C('#fff6fb')); v.box(-1,5,0,-1,7,0,C('#25b8a5')); v.set(0,7,0,C('#8df0d2')); P.quill = v;
  v = new Vox(); v.box(-2,-3,-1,1,0,2,C('#25b8a5')); v.box(-2,0,-1,1,0,2,C('#8df0d2')); v.box(-1,-1,3,-1,-1,4,C('#25b8a5')); v.set(-1,0,5,C('#8df0d2')); P.can = v;
  return P;
}
function pipParts() {
  const P = {}; let v = new Vox(); v.ball(0,0,-1.5,2.2,2.2,3.2,(x,y,z)=>C(z<-2?'#ffe08a':(z&1)?'#ffb52e':'#7a4a8a',z<-2?1:.1)); v.ball(0,.6,2.4,2.3,2.2,2,C('#6a4a9a')); v.set(-2,1,4,C('#ffffff',.8)); v.set(1,1,4,C('#ffffff',.8));
  v.box(-2,3,3,-2,4,3,C('#4a3270')); v.box(1,3,3,1,4,3,C('#4a3270')); v.set(-3,5,4,C('#ffd27a',.8)); v.set(2,5,4,C('#ffd27a',.8)); P.body = v;
  v = new Vox(); for (let x = 0; x < 6; x++) for (let z = -3; z < 3; z++) if (Math.hypot((x-3)/3.4,(z+.5)/3.1) < 1) v.set(x,0,z,C(Math.hypot(x-3,z+.5)<1.3?'#ff9f73':x>4?'#a98bf0':'#e4d8ff',.25)); P.wing = v; return P;
}
function dobbinParts() {
  const P = {}, skin = C('#9ed8b4'), skinD = C('#7cc4a4'); let v = new Vox();
  v.ball(0,1,0,2.6,2,8.4,(x,y)=>y<1?skinD:skin,(x,y)=>y>=0); v.ball(0,3.4,6,2.2,3.2,2.2,skin); v.set(-1,2,8,C('#ff9c97')); v.set(0,2,8,C('#ff9c97')); P.body = v;
  v = new Vox(); v.ball(0,5,0,3.9,5.2,5.2,(x,y,z)=>{ const r=Math.hypot(y+.5-5,z+.5), a=Math.atan2(y+.5-5,z+.5); return (Math.floor((r*1.1+a/TAU*4.4)/2.2)&1)?C('#ff7a5c'):C('#ffc09a'); });
  v.box(-1,10,-2,0,12,-1,C('#8a4f3d')); v.box(-2,12,-3,1,12,0,C('#d8bfc0')); v.del(-1,12,-2); for (const x of [3,-4]) { v.box(x,4,-1,x,6,1,C('#ffe08a',.95)); v.box(x,3,-1,x,3,1,C('#8a4f3d')); v.box(x,4,0,x,6,0,C('#8a4f3d')); } P.shell = v;
  v = new Vox(); v.box(0,0,0,0,3,0,skinD); v.box(0,4,0,0,4,0,C('#ffffff',.3)); v.set(0,4,1,C('#241536')); P.eye = v; return P;
}
function cloudVox(seed) { const v = new Vox(), n = 4 + Math.floor(hash3(seed,1,1)*3); for (let i=0;i<n;i++) { const r = 2.4 + hash3(seed,i,2)*2.6; v.ball((i-n/2)*3.4, r*.35, (hash3(seed,i,3)-.5)*3, r*1.2, r*.72, r*.9, C('#ffffff',.08), (x,y)=>y>=-1); } return v; }
function isletVox(seed) { const v = new Vox(); for (let x=-7;x<=7;x++) for (let z=-5;z<=5;z++) { const r=Math.hypot(x/7,z/5)+(hash3(x,seed,z)-.5)*.2; if (r>=1) continue; const b=-Math.floor(9*(1-r*r)); for (let y=b;y<=0;y++) v.set(x,y,z,C(y===0?'#46c2a2':y>-3?'#7d4663':'#5d3a63')); } v.box(1,1,0,1,4,0,C('#8b5566')); v.ball(1.5,7,0,3.6,3,3.4,(x,y)=>C(y>7?'#ffb08a':'#ff8668')); return v; }
function zedVox() { const v = new Vox(), c = C('#e4d8ff', .7); v.box(0,0,0,3,0,0,c); v.box(0,4,0,3,4,0,c); v.set(1,1,0,c).set(1,2,0,c).set(2,2,0,c).set(2,3,0,c); return v; }

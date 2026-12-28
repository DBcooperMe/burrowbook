'use strict';
/* Small voxel renderer: meshing, baked light, shadows, instanced cubes and glows. */
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const h = (a, b, c) => hash3(xi + a, yi + b, zi + c);
  return lerp(
    lerp(lerp(h(0,0,0), h(1,0,0), u), lerp(h(0,1,0), h(1,1,0), u), v),
    lerp(lerp(h(0,0,1), h(1,0,1), u), lerp(h(0,1,1), h(1,1,1), u), v), w);
}
const noise2 = (x, y) => noise3(x, 7.3, y);

const M4 = {
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
    return o;
  },
  persp(fov, asp, n, f, sx = 0, sy = 0) {
    const t = 1 / Math.tan(fov / 2);
    return new Float32Array([t/asp,0,0,0, 0,t,0,0, -sx,-sy,(f+n)/(n-f),-1, 0,0,2*f*n/(n-f),0]);
  },
  ortho(s, n, f) { return new Float32Array([1/s,0,0,0, 0,1/s,0,0, 0,0,-2/(f-n),0, 0,0,-(f+n)/(f-n),1]); },
  look(e, c) {
    let zx=e[0]-c[0], zy=e[1]-c[1], zz=e[2]-c[2]; let l=Math.hypot(zx,zy,zz); zx/=l; zy/=l; zz/=l;
    let xx=zz, xz=-zx; l=Math.hypot(xx,xz); xx/=l; xz/=l;
    const yx=zy*xz, yy=zz*xx-zx*xz, yz=-zy*xx;
    return new Float32Array([xx,yx,zx,0, 0,yy,zy,0, xz,yz,zz,0,
      -(xx*e[0]+xz*e[2]), -(yx*e[0]+yy*e[1]+yz*e[2]), -(zx*e[0]+zy*e[1]+zz*e[2]), 1]);
  },
  // translate * rotY * rotX * rotZ * scale
  trs(tx,ty,tz, rx=0,ry=0,rz=0, sx=1,sy=sx,sz=sx) {
    const a=Math.cos(rx),b=Math.sin(rx),c=Math.cos(ry),d=Math.sin(ry),e=Math.cos(rz),f=Math.sin(rz);
    return new Float32Array([
      (c*e+d*b*f)*sx, a*f*sx, (-d*e+c*b*f)*sx, 0,
      (-c*f+d*b*e)*sy, a*e*sy, (d*f+c*b*e)*sy, 0,
      d*a*sz, -b*sz, c*a*sz, 0, tx,ty,tz,1]);
  },
  pt(m, p) {
    const w = m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];
    return [(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w, (m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w, (m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14])/w, w];
  }
};

/* Palette: a colour, how much it glows, and a material (1 = water). */
const PAL = []; const palIdx = new Map();
function C(hex, glow = 0, mat = 0) {
  const k = hex + '|' + glow + '|' + mat;
  if (!palIdx.has(k)) {
    const n = parseInt(hex.slice(1), 16);
    palIdx.set(k, PAL.length); PAL.push({ r: n >> 16, g: n >> 8 & 255, b: n & 255, e: glow, m: mat, hex });
  }
  return palIdx.get(k);
}
const vkey = (x, y, z) => (x + 512) + (y + 512) * 1024 + (z + 512) * 1048576;
class Vox {
  constructor() { this.m = new Map(); }
  set(x, y, z, c) { this.m.set(vkey(x, y, z), c); return this; }
  get(x, y, z) { return this.m.get(vkey(x, y, z)); }
  has(x, y, z) { return this.m.has(vkey(x, y, z)); }
  del(x, y, z) { this.m.delete(vkey(x, y, z)); }
  box(x0, y0, z0, x1, y1, z1, c) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++)
      this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c);
    return this;
  }
  ball(cx, cy, cz, rx, ry, rz, c, keep) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) {
      const a = (x + .5 - cx) / rx, b = (y + .5 - cy) / ry, d = (z + .5 - cz) / rz, q = a*a + b*b + d*d;
      if (q > 1 || (keep && !keep(x, y, z, q))) continue;
      this.set(x, y, z, typeof c === 'function' ? c(x, y, z, q) : c);
    }
    return this;
  }
  each(f) { for (const [k, c] of this.m) { const x = k % 1024, r = (k - x) / 1024, y = r % 1024, z = (r - y) / 1024; f(x - 512, y - 512, z - 512, c); } }
}
const DIRS = [
  { n:[1,0,0], u:[0,1,0], v:[0,0,1] }, { n:[-1,0,0], u:[0,0,1], v:[0,1,0] },
  { n:[0,1,0], u:[0,0,1], v:[1,0,0] }, { n:[0,-1,0], u:[1,0,0], v:[0,0,1] },
  { n:[0,0,1], u:[1,0,0], v:[0,1,0] }, { n:[0,0,-1], u:[0,1,0], v:[1,0,0] }];
const QUV = [[0,0],[1,0],[1,1],[0,1]];

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec4 aCol;
layout(location=3) in vec4 aLgt; layout(location=4) in vec2 aUV;
uniform mat4 uVP,uModel,uShadow; uniform vec3 uSway;
out vec3 vW,vN; out vec4 vCol,vLgt,vSh; out vec2 vUV; out float vD;
void main(){
  vec4 w=uModel*vec4(aPos,1.); float h=max(aPos.y,0.);
  w.xz+=uSway.xy*h*h*uSway.z;
  vW=w.xyz; vN=mat3(uModel)*aNrm; vCol=aCol; vLgt=aLgt; vUV=aUV;
  vSh=uShadow*w; gl_Position=uVP*w; vD=gl_Position.w;
}`;
const LIGHT = `
uniform vec3 uSunDir,uSunCol,uAmbTop,uAmbBot,uLampCol,uCoolCol; uniform vec4 uPL[3]; uniform vec3 uPC[3];
vec3 toLin(vec3 c){return pow(c,vec3(2.2));}
vec3 tone(vec3 x){ x*=.92; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return pow(clamp(x,0.,1.),vec3(1./2.2)); }
vec3 pts(vec3 w,vec3 n){ vec3 s=vec3(0.); for(int i=0;i<3;i++){ vec3 d=uPL[i].xyz-w; float l=length(d); float a=clamp(1.-l/uPL[i].w,0.,1.); s+=uPC[i]*a*a*(.35+.65*max(dot(n,d/max(l,.01)),0.)); } return s; }
`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW,vN; in vec4 vCol,vLgt,vSh; in vec2 vUV; in float vD; out vec4 o;
uniform sampler2DShadow uSM; uniform vec3 uEnv; uniform vec4 uFog; uniform float uTime,uFlash;
${LIGHT}
float shadow(vec3 n){
  vec3 p=vSh.xyz*.5+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return 1.;
  float b=.0009+.0016*(1.-max(dot(n,uSunDir),0.)); float s=0.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++) s+=texture(uSM,vec3(p.xy+vec2(x,y)*1.3/2048.,p.z-b));
  return s/9.;
}
void main(){
  vec3 n=normalize(vN); vec3 c=toLin(vCol.rgb); float em=vCol.a;
  float mat=floor(vLgt.a*255.+.5);
  vec2 q=min(vUV,1.-vUV); float px=max(fwidth(vUV.x),fwidth(vUV.y));
  float edge=smoothstep(.0,.09+px,min(q.x,q.y)); c*=mix(mix(.84,1.,edge),1.,clamp(px*2.2,0.,1.));
  if(mat==1.){
    float k=n.y>.5? sin(vW.x*1.7+uTime*1.1)+sin(vW.z*2.1-uTime*.8) : sin(vW.y*1.4+uTime*7.+floor(vW.x*2.)*2.1)*1.5;
    c=mix(c,vec3(.82,.95,1.),smoothstep(.7,1.6,k)*.62);
  }
  float sky=vLgt.r*uEnv.x, lamp=vLgt.g*uEnv.y, cool=vLgt.b*uEnv.z;
  float nl=max(dot(n,uSunDir),0.); float sh=nl>0.?shadow(n):0.;
  vec3 L=uSunCol*nl*sh + mix(uAmbBot,uAmbTop,n.y*.5+.5)*sky + uLampCol*lamp + uCoolCol*cool + pts(vW,n);
  vec3 col=c*L + c*em*2.6 + c*uFlash;
  col=tone(col); col=mix(col,uFog.rgb,uFog.a); o=vec4(col,1.);
}`;
const SKYV = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,.9999,1.); }`;
const SKYF = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uRes; uniform vec3 uTop,uMid,uBot,uOrbCol; uniform vec4 uOrb; uniform float uStars,uTime,uDpr,uMoon;
float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.55); }
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; float y=uv.y;
  vec3 c=y>.5?mix(uMid,uTop,smoothstep(.5,1.05,y)):mix(uBot,uMid,smoothstep(-.05,.5,y));
  float cell=2.5*uDpr; vec2 g=floor(gl_FragCoord.xy/cell); float r=h(g);
  if(r>.9972){ float tw=.55+.45*sin(uTime*(1.+3.*h(g+3.))+r*900.); c+=uStars*tw*smoothstep(.15,.6,y)*vec3(.95,.92,1.)*(.35+.65*h(g+7.)); }
  float st=uOrb.z/9.; vec2 d=(floor((gl_FragCoord.xy-uOrb.xy)/st)+.5)*st; float l=length(d)/uOrb.z;
  float glow=exp(-length(gl_FragCoord.xy-uOrb.xy)/(uOrb.z*2.6)); c+=uOrbCol*glow*uOrb.w*.42;
  if(l<1.){ vec3 k=uOrbCol*(1.-.10*step(.72,l)); if(uMoon>.5){ float cr=length(d/uOrb.z-vec2(.42,.22)); if(cr<.82) k=mix(k,c,.86); } c=mix(c,k,uOrb.w); }
  o=vec4(c,1.);
}`;
const PV = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec4 iPos; layout(location=3) in vec4 iCol; layout(location=4) in vec2 iRot;
uniform mat4 uVP; out vec3 vN,vW; out vec4 vC;
void main(){ float c=cos(iRot.x),s=sin(iRot.x),d=cos(iRot.y),e=sin(iRot.y);
  mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c)*mat3(1.,0.,0.,0.,d,e,0.,-e,d);
  vN=R*aNrm; vW=iPos.xyz+R*aPos*iPos.w; vC=iCol; gl_Position=uVP*vec4(vW,1.); }`;
const PF = `#version 300 es
precision highp float; in vec3 vN,vW; in vec4 vC; out vec4 o;
${LIGHT}
void main(){ vec3 c=toLin(vC.rgb); vec3 L=uSunCol*max(dot(vN,uSunDir),0.)*.6+mix(uAmbBot,uAmbTop,vN.y*.5+.5)+pts(vW,vN); o=vec4(tone(c*L+c*vC.a*2.6),1.); }`;
const GV = `#version 300 es
precision highp float;
layout(location=0) in vec2 aP; layout(location=1) in vec4 iPos; layout(location=2) in vec4 iCol;
uniform mat4 uVP; uniform vec3 uR,uU; out vec2 q; out vec4 vC;
void main(){ q=aP; vC=iCol; gl_Position=uVP*vec4(iPos.xyz+(uR*aP.x+uU*aP.y)*iPos.w,1.); }`;
const GF = `#version 300 es
precision highp float; in vec2 q; in vec4 vC; out vec4 o;
void main(){ float l=length(q); float a=pow(max(1.-l,0.),2.4); o=vec4(vC.rgb*a*vC.a,1.); }`;

class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('WebGL2 is not available');
    this.canvas = canvas;
    this.pV = this.prog(VS, FS); this.pS = this.prog(VS, `#version 300 es
precision highp float; void main(){}`);
    this.pSky = this.prog(SKYV, SKYF); this.pP = this.prog(PV, PF); this.pG = this.prog(GV, GF);
    this.empty = gl.createVertexArray();
    const S = this.smSize = 2048; this.smTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.smTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, S, S);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.smFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.smFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.smTex, 0);
    gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.maxP = 900; this.pData = new Float32Array(this.maxP * 10); this.gData = new Float32Array(80 * 8);
    this.initInst();
  }
  prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); }
    return { p, u };
  }
  /* light(x,y,z,nx,ny,nz) -> [sky,lamp,cool] bakes static scenery; without it only corner shading is stored. */
  mesh(vox, scale = 1, off = [0, 0, 0], light = null) {
    let faces = 0; vox.each((x, y, z) => { for (const d of DIRS) if (!vox.has(x + d.n[0], y + d.n[1], z + d.n[2])) faces++; });
    const buf = new ArrayBuffer(faces * 4 * 28), f = new Float32Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf), idx = new Uint32Array(faces * 6);
    let v = 0, q = 0;
    vox.each((x, y, z, ci) => {
      const c = PAL[ci], j = c.e || c.m ? 1 : .955 + .09 * hash3(x, y, z);
      for (const { n, u, v: w } of DIRS) {
        if (vox.has(x + n[0], y + n[1], z + n[2])) continue;
        const base = v, ao = [];
        const bx = x + (n[0] > 0 ? 1 : 0), by = y + (n[1] > 0 ? 1 : 0), bz = z + (n[2] > 0 ? 1 : 0);
        for (const [a, b] of QUV) {
          const su = a ? 1 : -1, sv = b ? 1 : -1, ax = x + n[0], ay = y + n[1], az = z + n[2];
          const s1 = vox.has(ax + su*u[0], ay + su*u[1], az + su*u[2]), s2 = vox.has(ax + sv*w[0], ay + sv*w[1], az + sv*w[2]);
          const s3 = vox.has(ax + su*u[0] + sv*w[0], ay + su*u[1] + sv*w[1], az + su*u[2] + sv*w[2]);
          const k = s1 && s2 ? 0 : 3 - s1 - s2 - s3; ao.push(k);
          const o = v * 7, B = v * 28;
          const px = (bx + a*u[0] + b*w[0]) * scale + off[0], py = (by + a*u[1] + b*w[1]) * scale + off[1], pz = (bz + a*u[2] + b*w[2]) * scale + off[2];
          f[o] = px; f[o+1] = py; f[o+2] = pz;
          i8[B+12] = n[0]*127; i8[B+13] = n[1]*127; i8[B+14] = n[2]*127;
          u8[B+16] = Math.min(255, c.r*j); u8[B+17] = Math.min(255, c.g*j); u8[B+18] = Math.min(255, c.b*j); u8[B+19] = c.e*255;
          const A = .5 + .5 * k / 3; let L = [1, 1, 1];
          if (light) L = light(px, py, pz, n[0], n[1], n[2]);
          u8[B+20] = 255*clamp(L[0]*A); u8[B+21] = 255*clamp(L[1]*(.6+.4*A)); u8[B+22] = 255*clamp(L[2]*(.6+.4*A)); u8[B+23] = c.m;
          u8[B+24] = a*255; u8[B+25] = b*255; v++;
        }
        idx.set(ao[0] + ao[2] >= ao[1] + ao[3] ? [base, base+1, base+2, base, base+2, base+3] : [base+1, base+2, base+3, base+1, base+3, base], q); q += 6;
      }
    });
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    const at = (l, n, t, nm, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nm, 28, o); };
    at(0, 3, gl.FLOAT, false, 0); at(1, 3, gl.BYTE, true, 12); at(2, 4, gl.UNSIGNED_BYTE, true, 16); at(3, 4, gl.UNSIGNED_BYTE, true, 20); at(4, 2, gl.UNSIGNED_BYTE, true, 24);
    gl.bindVertexArray(null);
    return { vao, n: idx.length };
  }
  initInst() {
    const gl = this.gl, cube = [];
    for (const { n, u, v } of DIRS) { const c = QUV.map(([a, b]) => [0,1,2].map(i => (n[i] + (a*2-1)*u[i] + (b*2-1)*v[i]) * .5)); for (const i of [0,1,2,0,2,3]) cube.push(...c[i], ...n); }
    const mk = (geo, comps, data, layout) => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo), gl.STATIC_DRAW);
      const st = comps.reduce((a, b) => a + b) * 4; let o = 0;
      comps.forEach((c, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, st, o); o += c * 4; });
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      const s2 = layout.reduce((a, c) => a + c) * 4; o = 0;
      layout.forEach((c, i) => { const l = comps.length + i; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, s2, o); gl.vertexAttribDivisor(l, 1); o += c * 4; });
      gl.bindVertexArray(null); return { vao, b };
    };
    this.iP = mk(cube, [3, 3], this.pData, [4, 4, 2]);
    this.iG = mk([-1,-1, 1,-1, 1,1, -1,-1, 1,1, -1,1], [2], this.gData, [4, 4]);
  }
  resize(w, h, dpr) { const W = Math.round(w * dpr), H = Math.round(h * dpr); if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; } this.dpr = dpr; }
  /* f: { cam, sky, draws:[{mesh,model,env,sway,fog,flash,cast}], np, ng, time } */
  frame(f) {
    const gl = this.gl, S = f.sky, W = this.canvas.width, H = this.canvas.height;
    const sd = S.sunDir, sv = M4.look([sd[0]*60, sd[1]*60 - 6, sd[2]*60 - 2], [0, -6, -2]), sm = M4.mul(M4.ortho(34, 10, 120), sv);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.smFb); gl.viewport(0, 0, this.smSize, this.smSize); gl.clear(gl.DEPTH_BUFFER_BIT);
    let P = this.pS; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, sm); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    for (const d of f.draws) if (d.cast !== false) { gl.uniformMatrix4fv(P.u.uModel, false, d.model); gl.uniform3fv(P.u.uSway, d.sway || [0,0,0]); gl.bindVertexArray(d.mesh.vao); gl.drawElements(gl.TRIANGLES, d.mesh.n, gl.UNSIGNED_INT, 0); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT);
    P = this.pSky; gl.useProgram(P.p); gl.depthMask(false); gl.bindVertexArray(this.empty);
    gl.uniform2f(P.u.uRes, W, H); gl.uniform3fv(P.u.uTop, S.top); gl.uniform3fv(P.u.uMid, S.mid); gl.uniform3fv(P.u.uBot, S.bot); gl.uniform3fv(P.u.uOrbCol, S.orbCol);
    gl.uniform4f(P.u.uOrb, f.orb[0], f.orb[1], f.orb[2], 1); gl.uniform1f(P.u.uStars, S.stars); gl.uniform1f(P.u.uTime, f.time); gl.uniform1f(P.u.uDpr, this.dpr); gl.uniform1f(P.u.uMoon, S.moon);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    const lights = P => {
      gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, f.cam.vp); gl.uniform3fv(P.u.uSunDir, sd); gl.uniform3fv(P.u.uSunCol, S.sun); gl.uniform3fv(P.u.uAmbTop, S.ambTop); gl.uniform3fv(P.u.uAmbBot, S.ambBot);
      gl.uniform4fv(P.u.uPL, f.pl); gl.uniform3fv(P.u.uPC, f.pc);
    };
    P = this.pV; lights(P); gl.uniform3fv(P.u.uLampCol, f.lamp); gl.uniform3fv(P.u.uCoolCol, f.cool); gl.uniformMatrix4fv(P.u.uShadow, false, sm); gl.uniform1f(P.u.uTime, f.time);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.smTex); gl.uniform1i(P.u.uSM, 0);
    for (const d of f.draws) {
      gl.uniformMatrix4fv(P.u.uModel, false, d.model); gl.uniform3fv(P.u.uSway, d.sway || [0,0,0]); gl.uniform3fv(P.u.uEnv, d.env || [1,1,1]);
      gl.uniform4f(P.u.uFog, S.mid[0], S.mid[1], S.mid[2], d.fog || 0); gl.uniform1f(P.u.uFlash, d.flash || 0);
      gl.bindVertexArray(d.mesh.vao); gl.drawElements(gl.TRIANGLES, d.mesh.n, gl.UNSIGNED_INT, 0);
    }
    if (f.np) { P = this.pP; lights(P); gl.bindBuffer(gl.ARRAY_BUFFER, this.iP.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pData, 0, f.np * 10); gl.bindVertexArray(this.iP.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, f.np); }
    if (f.ng) {
      P = this.pG; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, f.cam.vp); gl.uniform3fv(P.u.uR, f.cam.right); gl.uniform3fv(P.u.uU, f.cam.up);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.bindBuffer(gl.ARRAY_BUFFER, this.iG.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.gData, 0, f.ng * 8);
      gl.bindVertexArray(this.iG.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, f.ng); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }
}

/* history-3d.js — объёмная сцена «Истории линии» курса «Биология»: WebGL 2, без сторонних библиотек. Собран из engine.js, parts.js, origin.js, история/engine2.js, история/модель.js, история/линия.js, история/популяции.js, история/места.js, история/оболочка.js. */
(function () {
"use strict";
/* Живой атлас · движок (WebGL 2, без библиотек и сети): геометрия мембран, отложенное освещение, тени, глубина резкости, выбор структуры под курсором */
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const HEX = {}, hex = h => HEX[h] || (HEX[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
const mixc = (a, b, t) => { a = hex(a); b = hex(b); return '#' + [0, 1, 2].map(i => Math.round(mix(a[i], b[i], t)).toString(16).padStart(2, '0')).join(''); };
/* базис: z вдоль d */
function frameZ(d) { const z = norm(d), u = Math.abs(z[1]) > .94 ? [1, 0, 0] : [0, 1, 0], x = norm(cross(u, z)), y = cross(z, x); return [x, y, z]; }
const mat = (o, B = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], s = 1) => { const S = Array.isArray(s) ? s : [s, s, s]; return { o, x: mul(B[0], S[0]), y: mul(B[1], S[1]), z: mul(B[2], S[2]), B }; };
const rotB = (rx = 0, ry = 0, rz = 0) => { const R = v => { let [x, y, z] = v, c = Math.cos(rx), s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; c = Math.cos(ry); s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c]; c = Math.cos(rz); s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c]; return [x, y, z]; }; return [R([1, 0, 0]), R([0, 1, 0]), R([0, 0, 1])]; };
const n3 = (x, y, z) => Math.sin(x * 1.7 + 1.3 * Math.sin(y * 1.1 + z)) * .5 + Math.sin(y * 2.1 + 1.7 * Math.sin(z * .9 + x * .7)) * .3 + Math.sin(z * 1.9 + 1.1 * Math.sin(x * 1.3 + y)) * .2;
/* типы поверхности: 0 белок/гладкая, 1 липидные головки, 2 срез мембраны, 3 свечение, 4 микротрубочка, 5 след маршрута, 6 канат, 7 хроматин, 8 окончатый эндотелий */
const T_P = 0, T_L = 1, T_R = 2, T_E = 3, T_MT = 4, T_TR = 5, T_ROPE = 6, T_CHR = 7, T_FEN = 8;
const ICO = (() => { const t = (1 + Math.sqrt(5)) / 2; let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm),
  f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const out = [{ v, f }]; for (let l = 0; l < 4; l++) { v = v.slice(); const c = {}, m = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (c[k] == null) { v.push(norm(add(v[a], v[b]))); c[k] = v.length - 1; } return c[k]; }, g = [];
    f.forEach(([a, b, d]) => { const x = m(a, b), y = m(b, d), z = m(d, a); g.push([a, x, z], [b, y, x], [d, z, y], [x, y, z]); }); f = g; out.push({ v, f }); } return out; })();
class Geo {
  constructor() { this.cap = 1 << 17; this.ab = new ArrayBuffer(this.cap * 32); this.view(); this.n = 0; this.ix = new Uint32Array(1 << 19); this.m = 0; this.M = null; this.id = 0; }
  view() { this.f = new Float32Array(this.ab); this.b = new Uint8Array(this.ab); this.i8 = new Int8Array(this.ab); }
  at(M, fn) { const old = this.M; this.M = old ? { o: this.pt(M.o, old), x: this.dr(M.x, old), y: this.dr(M.y, old), z: this.dr(M.z, old) } : M; fn(); this.M = old; return this; }
  pt(p, M) { return [M.o[0] + p[0] * M.x[0] + p[1] * M.y[0] + p[2] * M.z[0], M.o[1] + p[0] * M.x[1] + p[1] * M.y[1] + p[2] * M.z[1], M.o[2] + p[0] * M.x[2] + p[1] * M.y[2] + p[2] * M.z[2]]; }
  dr(p, M) { return [p[0] * M.x[0] + p[1] * M.y[0] + p[2] * M.z[0], p[0] * M.x[1] + p[1] * M.y[1] + p[2] * M.z[1], p[0] * M.x[2] + p[1] * M.y[2] + p[2] * M.z[2]]; }
  v(p, n, c, m, u = 0, w = 0) {
    if (this.n >= this.cap) { this.cap *= 2; const a = new ArrayBuffer(this.cap * 32); new Uint8Array(a).set(this.b); this.ab = a; this.view(); }
    if (this.M) { p = this.pt(p, this.M); n = norm(this.dr(n, this.M)); }
    const i = this.n * 8, j = this.n * 32, f = this.f, b = this.b; f[i] = p[0]; f[i + 1] = p[1]; f[i + 2] = p[2]; this.i8[j + 12] = n[0] * 127; this.i8[j + 13] = n[1] * 127; this.i8[j + 14] = n[2] * 127;
    if (typeof c === 'string') c = hex(c); b[j + 16] = c[0]; b[j + 17] = c[1]; b[j + 18] = c[2]; b[j + 19] = 255; b[j + 20] = m[0]; b[j + 21] = m[1]; b[j + 22] = m[2]; b[j + 23] = m[3] || 0; f[i + 6] = u; f[i + 7] = w; return this.n++;
  }
  t(a, b, c) { if (this.m + 3 > this.ix.length) { const x = new Uint32Array(this.ix.length * 2); x.set(this.ix); this.ix = x; } this.ix[this.m++] = a; this.ix[this.m++] = b; this.ix[this.m++] = c; }
  /* сетка (u, v) → точка; нормали — по граням */
  grid(nu, nv, fn, { c, m, wrap = false, flip = false, uv = null }) {
    const W = nu + 1, N = W * (nv + 1), P = new Array(N), Q = new Float32Array(N * 3);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P[j * W + i] = fn(i / nu, j / nv);
    const ac = (a, n) => { Q[a * 3] += n[0]; Q[a * 3 + 1] += n[1]; Q[a * 3 + 2] += n[2]; };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, d = a + W, e = d + 1, n = cross(sub(P[e], P[a]), sub(P[d], P[b])); ac(a, n); ac(b, n); ac(d, n); ac(e, n); }
    if (wrap) for (let j = 0; j <= nv; j++) { const a = j * W, b = a + nu; for (let k = 0; k < 3; k++) { const s = Q[a * 3 + k] + Q[b * 3 + k]; Q[a * 3 + k] = Q[b * 3 + k] = s; } }
    const base = this.n, s = flip ? -1 : 1;
    for (let k = 0; k < N; k++) { const n = norm([Q[k * 3] * s, Q[k * 3 + 1] * s, Q[k * 3 + 2] * s]), u = (k % W) / nu, w = (k / W | 0) / nv, U = uv ? uv(u, w) : [u, w]; this.v(P[k], n, typeof c === 'function' ? c(u, w, P[k]) : c, m, U[0], U[1]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * W + i, b = a + 1, d = a + W, e = d + 1; this.t(a, b, e); this.t(a, e, d); }
  }
  /* оболочка с окном: эллипсоид с показателем n, окно вокруг направления dir до угла th(φ); толщина t; виден срез бислоя */
  shell({ r, n = 2, dir = [0, 0, 1], th = 0, t = .1, co, ci, id = this.id, lip = 60, seg = [64, 40], kind = 0, rimc = null, noise = 0, ns = 1, seed = 0 }) {
    const [ex, ey, ez] = frameZ(dir), thf = typeof th === 'function' ? th : () => th;
    const D = (th, ph) => { const s = Math.sin(th), a = Math.cos(ph) * s, b = Math.sin(ph) * s, c = Math.cos(th); return [ex[0] * a + ey[0] * b + ez[0] * c, ex[1] * a + ey[1] * b + ez[1] * c, ex[2] * a + ey[2] * b + ez[2] * c]; };
    const S = (th, ph, off) => { const d = D(th, ph), k = Math.pow(Math.pow(Math.abs(d[0] / r[0]), n) + Math.pow(Math.abs(d[1] / r[1]), n) + Math.pow(Math.abs(d[2] / r[2]), n), -1 / n); let p = mul(d, k);
      if (noise) p = mul(p, 1 + noise * n3(d[0] * 2.2 * ns + seed, d[1] * 2.2 * ns, d[2] * 2.2 * ns));
      if (off) { const g = norm([0, 1, 2].map(i => Math.sign(p[i]) * Math.pow(Math.abs(p[i] / r[i]), n - 1) / r[i])); p = sub(p, mul(g, off)); } return p; };
    const [nu, nv] = seg, F = off => (u, v) => { const ph = u * TAU, t0 = thf(ph); return S(t0 + (Math.PI - t0) * v, ph, off); };
    this.grid(nu, nv, F(0), { c: co, m: [id, T_L, lip, 0], wrap: true, flip: true });
    if (ci) this.grid(nu, nv, F(t), { c: ci, m: [id, T_L, lip, Math.max(...r) > 3 ? 1 : 0], wrap: true, flip: false });
    if (ci && thf(0) > .001) { let L = 0, pr = null; const nr = nu * 2, A = [], B = [], NN = [], U = []; for (let i = 0; i <= nr; i++) { const ph = i / nr * TAU, t0 = thf(ph), a = S(t0, ph, 0), b = S(t0, ph, t), q = S(t0 + .03, ph, 0); if (pr) L += len(sub(a, pr)); pr = a; A.push(a); B.push(b); NN.push(norm(sub(a, q))); U.push(L / t); }
      const k = Math.round(L / t / .36) * .36 / (L / t), bs = this.n; for (let i = 0; i <= nr; i++) { this.v(A[i], NN[i], rimc || co, [id, T_R, kind, 0], U[i] * k, 0); this.v(B[i], NN[i], rimc || co, [id, T_R, kind, 0], U[i] * k, 1); }
      for (let i = 0; i < nr; i++) { const a = bs + i * 2; this.t(a, a + 1, a + 3); this.t(a, a + 3, a + 2); } }
    return { at: (ph, off = t / 2) => { const t0 = thf(ph), p = S(t0, ph, off), q = S(t0, ph, off + .05); return { p, n: norm(sub(p, q)), f: norm(sub(S(t0, ph, 0), S(t0 + .03, ph, 0))) }; }, S };
  }
  /* лист с просветом (цистерна ЭПР): fn(u, v, w) → точка, w ∈ [-1, 1] — поперёк */
  sheet(nu, nv, fn, { co, id = this.id, lip = 70, th = .24, rimc = null, kind = 1 }) {
    const e = .02, up = sub(fn(.5, .5, 1), fn(.5, .5, -1)), nn = cross(sub(fn(.5 + e, .5, 1), fn(.5 - e, .5, 1)), sub(fn(.5, .5 + e, 1), fn(.5, .5 - e, 1))), pos = dot(up, nn) > 0;
    this.grid(nu, nv, (u, v) => fn(u, v, 1), { c: co, m: [id, T_L, lip, 0], flip: !pos }); this.grid(nu, nv, (u, v) => fn(u, v, -1), { c: co, m: [id, T_L, lip, 0], flip: pos });
    const edge = (k, f, inn) => { let L = 0, pr = null; const b = this.n; for (let i = 0; i <= k; i++) { const s = i / k, a = f(s, 1), z = f(s, -1), q = inn(s), nn = norm(sub(mul(add(a, z), .5), q)); if (pr) L += len(sub(a, pr)); pr = a; this.v(a, nn, rimc || co, [id, T_R, kind, 0], L / th, 0); this.v(z, nn, rimc || co, [id, T_R, kind, 0], L / th, 1); } for (let i = 0; i < k; i++) { const a = b + i * 2; this.t(a, a + 1, a + 3); this.t(a, a + 3, a + 2); } };
    edge(nu, (s, w) => fn(s, 0, w), s => fn(s, .04, 0)); edge(nu, (s, w) => fn(s, 1, w), s => fn(s, .96, 0)); edge(nv, (s, w) => fn(0, s, w), s => fn(.04, s, 0)); edge(nv, (s, w) => fn(1, s, w), s => fn(.96, s, 0));
  }
  tube(P, r, { c, m, seg = 8, sub: K = 6, closed = false, rf = null, end = false, us = 1, raw = false }) {
    const pts = raw ? P : spline(P, K, closed), n = pts.length, tg = pts.map((p, i) => norm(sub(pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)])));
    let x = frameZ(tg[0])[0]; const L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + len(sub(pts[i], pts[i - 1]))); const tot = L[n - 1], b = this.n, cf = typeof c === 'function';
    for (let i = 0; i < n; i++) { x = norm(sub(x, mul(tg[i], dot(x, tg[i])))); const y = cross(tg[i], x), R = r * (rf ? rf(L[i] / tot) : 1); for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, d = add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); this.v(add(pts[i], mul(d, R)), d, cf ? c(L[i] / tot, L[i]) : c, m, (end ? tot - L[i] : L[i]) * us, j / seg); } }
    const W = seg + 1; for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = b + i * W + j; this.t(a, a + 1, a + W + 1); this.t(a, a + W + 1, a + W); }
    if (!closed) for (const [i, s] of [[0, -1], [n - 1, 1]]) { const R = r * (rf ? rf(i ? 1 : 0) : 1), k = this.v(add(pts[i], mul(tg[i], R * s * .6)), mul(tg[i], s), cf ? c(i ? 1 : 0, L[i]) : c, m, (end ? tot - L[i] : L[i]) * us, 0); for (let j = 0; j < seg; j++) this.t(k, b + i * W + j, b + i * W + j + 1); }
    return { pts, L, tot };
  }
  ball(p, r, c, m, { lv = 2, amp = 0, fr = 1, seed = 0, s = null } = {}) { const g = ICO[lv], b = this.n; g.v.forEach(d => { const k = r * (1 + (amp ? amp * n3(d[0] * fr + seed, d[1] * fr + seed * .7, d[2] * fr) : 0)), q = s ? [d[0] * k * s[0], d[1] * k * s[1], d[2] * k * s[2]] : mul(d, k); this.v(add(p, q), s ? norm([d[0] / s[0], d[1] / s[1], d[2] / s[2]]) : d, c, m); }); g.f.forEach(f => this.t(b + f[0], b + f[1], b + f[2])); }
  box(p, h, c, m) { const F = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]; F.forEach(([a, s]) => { const n = [0, 0, 0]; n[a] = s; const u = (a + 1) % 3, w = (a + 2) % 3, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const v = p.slice(); v[a] += s * h[a]; v[u] += x * h[u]; v[w] += y * h[w]; return this.v(v, n, c, m); }); this.t(q[0], q[1], q[2]); this.t(q[0], q[2], q[3]); }); }
}
function spline(P, K = 6, closed = false) { if (P.length < 3 && !closed) { const o = []; for (let i = 0; i <= K; i++) o.push(lerp3(P[0], P[1], i / K)); return o; } const n = P.length, o = [], g = i => closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)], N = closed ? n : n - 1;
  for (let i = 0; i < N; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); for (let k = 0; k < K; k++) { const t = k / K, t2 = t * t, t3 = t2 * t; o.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } } o.push(closed ? o[0].slice() : P[n - 1].slice()); return o; }
const fib = (n, k) => { const y = 1 - 2 * (k + .5) / n, r = Math.sqrt(1 - y * y), a = k * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; };

/* ---------- матрицы 4×4 (по столбцам) ---------- */
const m4mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
const look = (e, t, up = [0, 1, 0]) => { const z = norm(sub(e, t)), x = norm(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
const persp = (f, a, n, r, ox = 0, oy = 0) => new Float32Array([f / a, 0, 0, 0, 0, f, 0, 0, ox, oy, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]);
const orthoM = (R, n, f) => new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);

const VS = `#version 300 es
precision highp float;precision highp int;
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aM;layout(location=4) in vec2 aU;
layout(location=5) in vec4 iP;layout(location=6) in vec4 iC;layout(location=7) in vec4 iM;
uniform mat4 uVP,uV;uniform float uT,uInst,uSwell,uSway;uniform vec4 uFx[64];uniform vec3 uCR,uMTO,uDiv;
out vec3 vL,vN,vV;out vec4 vC;flat out vec4 vM;out vec2 vU;
void main(){vec3 p=aP;vec4 m=aM*255.;vC=aC;vec3 n=aN;
 if(uInst>.5){p=aP*iP.w+iP.xyz;vC=iC;m=iM*255.;vL=aP*iP.w;}else vL=aP;
 int id=int(m.x+.5);vec4 fx=uFx[id];
 if(uInst<.5){
  if(id==45){float h=m.w*.37;p+=(vec3(fract(h*1.3),fract(h*2.7),fract(h*4.1))-.5)*2.*fx.w*smoothstep(5.,0.,distance(p,uMTO));}
  else if(id==24){float x=p.x-uDiv.x;float k=1.-fx.w*exp(-x*x*.9);p.yz=uDiv.yz+(p.yz-uDiv.yz)*k;}
  else p.x+=fx.w;
 }
 if(uSwell>0.){float e=length(p/uCR);p*=1.+uSwell*smoothstep(.62,1.,e)*(1.-step(1.6,e));}
 p+=sin(uT*vec3(.61,.53,.47)+p.yzx*.55)*uSway;
 vM=m;vU=aU;vN=n;vec4 v=uV*vec4(p,1.);vV=v.xyz;gl_Position=uVP*vec4(p,1.);}`;
const FSG = `#version 300 es
precision highp float;precision highp int;
in vec3 vL,vN,vV;in vec4 vC;flat in vec4 vM;in vec2 vU;
uniform mat4 uV;uniform vec4 uFx[64];uniform float uT,uTrail,uDim,uShadow;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec4 beads(vec3 p){vec3 g=floor(p-.5);float d=9.;vec3 r=vec3(0);for(int i=0;i<8;i++){vec3 c=g+vec3(i&1,(i>>1)&1,i>>2);vec3 e=p-(c+.5+(h33(c+91.)-.5)*.62);float l=dot(e,e);if(l<d){d=l;r=e;}}return vec4(r,sqrt(d));}
float head(vec2 p,float r){return 1.-smoothstep(r-.02,r+.02,length(p));}
void main(){int id=int(vM.x+.5),ty=int(vM.y+.5);vec4 fx=uFx[id];
 if(fx.x>.003){float h=h13(floor(vL*14.)+3.);if(h<fx.x*1.02)discard;}
 vec3 c=pow(vC.rgb,vec3(2.2));vec3 N=normalize(vN);if(ty!=2&&!gl_FrontFacing&&ty==8)N=-N;float a=.18;
 if(ty==8){vec2 q=vU*vec2(1.,1.1547);vec2 f=vec2(q.x+.5*mod(floor(q.y),2.),q.y);if(length((fract(f)-.5)*vec2(1.,.866))<.27)discard;}
 if(ty==4){float s=vM.z*.02;if(vU.x<s*(.5+.5*sin(uT*.55+vM.w*2.1)))discard;}
 if(ty==5){if(vU.x>uTrail)discard;}
 if(uShadow<.5){
 if(ty==0||ty==1){float k=vM.z/8.;if(k>.0){vec3 q=vL*k;float fw=length(fwidth(q));float fd=1.-smoothstep(.1,.42,fw);if(fd>.01){vec4 b=beads(q);vec3 t=b.xyz-N*dot(b.xyz,N);float s=ty==1?1.5:.9;float qt=ty==1&&vM.w>.5?.3:1.;N=normalize(N+t*s*fd*qt);float g=smoothstep(.72,.22,b.w);c*=mix(1.,mix(ty==1?.55:.7,1.12,g),fd*qt);if(ty==1)c*=mix(1.,.9+.2*h13(floor(q)),fd*qt);}}a=ty==1?.3:.16;}
 else if(ty==2){float y=vU.y,x=vU.x;vec3 tail=vec3(.93,.72,.38);float fd=1.-smoothstep(.25,.9,fwidth(x)*3.);
  if(vM.z<.5){float r=.155;vec2 q=vec2((fract(x/.36)-.5)*.36,0.);float h=max(head(q+vec2(0,y-.17),r),head(q+vec2(0,y-.83),r));float tl=.82+.18*sin(x/.36*TAUX*2.+1.57);vec3 tc=tail*mix(1.,tl,fd)*(1.-.35*smoothstep(.06,.0,abs(y-.5)));vec2 e=q+vec2(0,y<.5?y-.17:y-.83);c=mix(mix(tc,c,.12),c*(1.12-1.8*dot(e,e)/(r*r)*.25),max(h,1.-smoothstep(.0,.3,min(y,1.-y))*fd-(1.-fd)*.55));}
  else{float yy=min(y,1.-y)/.27;if(yy<1.){float w=.12;vec2 q=vec2((fract(x/w)-.5)*w,0.);float h=max(head((q+vec2(0,(yy-.2)*.27))/.055*.155,.155),head((q+vec2(0,(yy-.8)*.27))/.055*.155,.155));c=mix(tail*.9,c,max(h,1.-fd));}else c=mix(c,vec3(1.),.35)*.9;}a=.12;}
 else if(ty==3||ty==5){a=ty==5?.92:.8;if(ty==5)c*=.8+.45*smoothstep(.6,.0,uTrail-vU.x);}
 else if(ty==4){float fd=1.-smoothstep(.2,.8,fwidth(vU.y)*13.);float s=sin(vU.y*TAUX*13.),d=step(.5,fract(vU.x*7.+vU.y*1.5));c*=mix(1.,(.8+.22*s)*(.86+.28*d),fd);a=.25;}
 else if(ty==6){float fd=1.-smoothstep(.25,.9,fwidth(vU.x)*vM.z*.1);c*=mix(1.,.78+.3*sin((vU.x*vM.z*.1+vU.y)*TAUX),fd);}
 else if(ty==7){float f=fract(vU.x*vM.z*.1);float fd=1.-smoothstep(.2,.8,fwidth(vU.x*vM.z*.1));float g=smoothstep(.5,.12,abs(f-.5));c*=mix(1.,.55+.6*g,fd);}
 }
 float hl=fx.y;int tc=int(fx.z);float ta=fract(fx.z);if(uDim>0.&&ty!=3&&ty!=5){float g=dot(c,vec3(.3,.6,.1));c=mix(c,mix(vec3(g),c,.35),uDim*(1.-max(hl,ta)));}
 if(tc>0){vec3 q=tc==1?vec3(.027,.205,.638):tc==2?vec3(.527,.041,.024):tc==3?vec3(.027,.328,.095):vec3(.271,.202,.546);c=mix(c,q*(.5+1.5*dot(c,vec3(.3,.6,.1))),ta*.9);}
 c+=c*hl*.12;o0=vec4(pow(c,vec3(1./2.2)),a);o1=vec4(normalize(mat3(uV)*N)*.5+.5,1.);o2=vec4(vM.x/255.,hl,float(ty)/255.,1.);}`.replace(/TAUX/g, '6.2831853');
const VSQ = `#version 300 es
out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;
const COMMON = `#version 300 es
precision highp float;in vec2 uv;uniform sampler2D tD;uniform vec4 uPr;uniform vec2 uPz,uPx;uniform float uSplit;
vec2 loc(vec2 u){return uSplit<.5?u:uSplit<1.5?vec2(fract(u.x*2.),u.y):vec2(u.x,fract(u.y*2.));}
vec2 glo(vec2 l,vec2 u){return uSplit<.5?l:uSplit<1.5?vec2((clamp(l.x,.002,.998)+floor(u.x*2.))*.5,l.y):vec2(l.x,(clamp(l.y,.002,.998)+floor(u.y*2.))*.5);}
float lz(float d){return uPz.y/((d*2.-1.)+uPz.x);}
vec3 vp(vec2 u){float z=lz(texture(tD,u).r);vec2 n=loc(u)*2.-1.;return vec3((n+uPr.zw)*uPr.xy*z,-z);}`;
const FSAO = COMMON + `uniform sampler2D tN;uniform float uR;uniform vec2 uF;out float o;
void main(){float d0=texture(tD,uv).r;if(d0>=1.){o=1.;return;}vec3 P=vp(uv),N=normalize(texture(tN,uv).xyz*2.-1.);float z=-P.z;
 float rn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float s=0.,w=0.;vec2 l=loc(uv);
 for(int i=0;i<14;i++){float f=(float(i)+rn)/14.;float R=uR*mix(.12,1.,f*f)*(i%3==0?2.6:1.);float a=(float(i)*2.399963+rn*6.283);vec2 q=l+vec2(cos(a),sin(a))*uF*R/z*.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)continue;vec3 S=vp(glo(q,uv))-P;float L=length(S)+1e-4;float k=max(0.,dot(N,S/L)-.12)*(1.-smoothstep(R*.8,R*2.6,L));s+=k;w+=1.;}
 o=clamp(1.-1.75*s/max(w,1.),0.,1.);o=o*o*.55+o*.45;}`;
const FSBL = COMMON + `uniform sampler2D tA;out float o;void main(){float z=lz(texture(tD,uv).r),s=0.,w=0.;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 q=uv+(vec2(i,j)+.5)*uPx;float k=exp(-abs(lz(texture(tD,q).r)-z)*6./max(1.,z*.12));s+=texture(tA,q).r*k;w+=k;}o=w>.001?s/w:texture(tA,uv).r;}`;
const FSC = COMMON + `uniform sampler2D tC,tN,tI,tA;uniform highp sampler2DShadow tS;uniform mat4 uSM;uniform vec3 uL,uBg0,uBg1,uHi;uniform float uDark,uFog,uSc,uRef,uLine;out vec4 o;
float shd(vec3 P,vec3 N){vec4 s=uSM*vec4(P+N*.05*uSc,1.);vec3 q=s.xyz*.5+.5;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.)return 1.;float rn=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.28;float r=0.;for(int i=0;i<8;i++){float a=float(i)*2.4+rn,k=sqrt((float(i)+.5)/8.)*.0042;r+=texture(tS,vec3(q.xy+vec2(cos(a),sin(a))*k,q.z-.0018));}return r/8.;}
void main(){vec2 l=loc(uv);vec2 e=(l-vec2(.5,.52))*vec2(1.15,1.);vec3 bg=mix(uBg0,uBg1,smoothstep(.05,.85,length(e)));
 vec4 I=texture(tI,uv);float d=texture(tD,uv).r;vec4 C=texture(tC,uv);float gl=0.;for(int i=0;i<12;i++){float a=float(i)*.5236;gl+=texture(tI,uv+vec2(cos(a),sin(a))*uPx*(i%2==0?2.5:6.)).g;}gl/=12.;
 if(d>=1.){vec3 c=mix(bg,uHi,gl*.75);o=vec4(c,1.);return;}
 vec3 P=vp(uv),N=normalize(texture(tN,uv).xyz*2.-1.);float ao=texture(tA,uv).r,z=-P.z;vec3 al=pow(C.rgb,vec3(2.2));vec3 V=normalize(-P),H=normalize(uL+V);
 float sh=shd(P,N);float nl=dot(N,uL),df=clamp(nl*.62+.38,0.,1.);df*=df;vec3 sky=mix(vec3(.88,.94,1.),vec3(.34,.46,.66),uDark),gr=mix(vec3(.86,.78,.72),vec3(.16,.13,.24),uDark);
 vec3 amb=mix(gr,sky,N.y*.5+.5)*mix(.74,.62,uDark);vec3 key=mix(vec3(1.05,1.,.92),vec3(1.05,.98,.9),uDark)*mix(.98,1.08,uDark);
 float s2=mix(.3,1.,sh);vec3 c=al*(amb*mix(vec3(ao),vec3(1.),al*.25*ao)+key*df*s2*mix(.55,1.,ao));float fr=pow(1.-max(dot(N,V),0.),3.);
 c+=(C.a<.5?C.a:.1)*pow(max(dot(N,H),0.),38.)*sh*ao*.9;c+=fr*ao*mix(vec3(.16,.2,.26),vec3(.16,.3,.5),uDark)*mix(vec3(.7),vec3(1.),al);
 if(C.a>.5)c=al*mix(1.15,1.9,uDark)*(.75+.35*df)+al*fr;
 float ed=0.;vec3 id=vec3(I.r,0.,0.);for(int i=0;i<4;i++){vec2 q=uv+vec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0)*uPx;float zq=lz(texture(tD,q).r);ed=max(ed,smoothstep(.035,.13,(zq-z)/z*uRef/max(z,.001)*.35));}
 c*=1.-ed*mix(.42,.5,uDark)*uLine;
 c=mix(c,uHi*uHi*1.6,clamp((gl-I.g)*1.1,0.,.8));c+=uHi*uHi*I.g*.045;
 float fg=1.-exp(-max(0.,z-uRef)/min(uRef,14.)*uFog*.62);c=mix(c,pow(mix(bg,vec3(.80,.86,.93),.12*(1.-uDark)),vec3(2.2)),fg*.86);
 c=c*(1.+c*.12)/(1.+c*.33);o=vec4(pow(max(c*1.12,0.),vec3(1./2.2)),1.);}`;
const FSF = COMMON + `uniform sampler2D tC;uniform float uFocus,uAp;out vec4 o;float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
float coc(float z){return clamp(abs(z-uFocus)/z*uAp,0.,1.);}
void main(){vec3 c=texture(tC,uv).rgb;float a=lum(texture(tC,uv+vec2(-1,-1)*uPx).rgb),b=lum(texture(tC,uv+vec2(1,-1)*uPx).rgb),d=lum(texture(tC,uv+vec2(-1,1)*uPx).rgb),e=lum(texture(tC,uv+uPx).rgb),m=lum(c);
 float mn=min(m,min(min(a,b),min(d,e))),mx=max(m,max(max(a,b),max(d,e)));vec2 di=vec2(-((a+b)-(d+e)),((a+d)-(b+e)));float rd=max((a+b+d+e)*.03125,.0078);di=clamp(di/(min(abs(di.x),abs(di.y))+rd),-6.,6.)*uPx;
 vec3 r1=.5*(texture(tC,uv+di*(1./3.-.5)).rgb+texture(tC,uv+di*(2./3.-.5)).rgb),r2=r1*.5+.25*(texture(tC,uv-di*.5).rgb+texture(tC,uv+di*.5).rgb);float l2=lum(r2);c=(l2<mn||l2>mx)?r1:r2;
 if(uAp>.01){float z=lz(texture(tD,uv).r);float k=coc(z);float rn=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.28;vec3 s=c;float w=1.;for(int i=0;i<22;i++){float A=float(i)*2.4+rn,R=sqrt((float(i)+.5)/22.);vec2 q=uv+vec2(cos(A),sin(A))*uPx*R*11.;float zq=lz(texture(tD,q).r),kq=coc(zq);float t=smoothstep(R-.12,R+.12,zq<z?kq:min(k,kq));s+=texture(tC,q).rgb*t;w+=t;}c=s/w;}
 o=vec4(c,1.);}`;

class Engine {
  constructor(cv) {
    this.cv = cv; const gl = this.gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); if (!gl) throw new Error('webgl2'); const ri = gl.getExtension('WEBGL_debug_renderer_info'); if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(gl.getParameter(ri ? ri.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '')) throw new Error('webgl2: программная отрисовка');
    this.pG = this.prog(VS, FSG); this.pA = this.prog(VSQ, FSAO); this.pB = this.prog(VSQ, FSBL); this.pC = this.prog(VSQ, FSC); this.pF = this.prog(VSQ, FSF); this.vq = gl.createVertexArray();
    this.SZ = 2048; this.sT = this.tex(gl.DEPTH_COMPONENT24, this.SZ, this.SZ, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.sF = this.fbo([], this.sT); this.q = 1; this.w = 0;
    const g = new Geo(); g.ball([0, 0, 0], 1, '#ffffff', [0, 0, 0, 0], { lv: 2 }); this.balls = this.mesh(g, true);
    const h = new Geo(); h.grid(20, 12, (u, v) => { const a = u * TAU, t = v * Math.PI, r = Math.sin(t), z = .42 * Math.cos(t) * (.42 + 1.25 * r * r * (1.12 - r)); return [r * Math.cos(a), z, r * Math.sin(a)]; }, { c: '#ffffff', m: [0, 0, 0, 0], wrap: true, flip: true }); this.discs = this.mesh(h, true);
    this.fxA = new Float32Array(256); this.fxB = new Float32Array(256); this.trail = null; this.light = norm([-.42, .62, .66]);
  }
  sh(t, s) { const gl = this.gl, o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) + s.split('\n').slice(0, 4).join('|')); return o; }
  prog(v, f) { const gl = this.gl, p = gl.createProgram(); gl.attachShader(p, this.sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, this.sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return { p, u }; }
  tex(f, w, h, flt) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, flt || gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  fbo(cs, d) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cs.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c, 0)); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); gl.drawBuffers(cs.length ? cs.map((c, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); return f; }
  attr(o, st, inst) { const gl = this.gl; [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 16], [3, 4, gl.UNSIGNED_BYTE, true, 20], [4, 2, gl.FLOAT, false, 24]].forEach(([l, n, t, z, of]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, z, 32, of); }); }
  mesh(g, inst) { const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(g.ab, 0, g.n * 32), gl.STATIC_DRAW); this.attr();
    let ib = null; if (inst) { ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); [[5, 4, gl.FLOAT, false, 0], [6, 4, gl.UNSIGNED_BYTE, true, 16], [7, 4, gl.UNSIGNED_BYTE, true, 20]].forEach(([l, n, t, z, of]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, z, 24, of); gl.vertexAttribDivisor(l, 1); }); }
    const eb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.ix.subarray(0, g.m), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, vb, eb, ib, m: g.m, n: g.n }; }
  free(o) { if (!o) return; const gl = this.gl; gl.deleteVertexArray(o.vao); gl.deleteBuffer(o.vb); gl.deleteBuffer(o.eb); }
  size(w, h) { w = Math.max(16, w | 0); h = Math.max(16, h | 0); if (w === this.w && h === this.h) return; const gl = this.gl; (this.ts || []).forEach(t => gl.deleteTexture(t)); (this.fs || []).forEach(f => gl.deleteFramebuffer(f)); this.w = w; this.h = h; this.cv.width = w; this.cv.height = h; const a = this.aw = w >> 1, b = this.ah = h >> 1;
    this.c0 = this.tex(gl.RGBA8, w, h); this.c1 = this.tex(gl.RGB10_A2, w, h); this.c2 = this.tex(gl.RGBA8, w, h); this.dt = this.tex(gl.DEPTH_COMPONENT24, w, h); this.a0 = this.tex(gl.R8, a, b, gl.LINEAR); this.a1 = this.tex(gl.R8, a, b, gl.LINEAR); this.ct = this.tex(gl.RGBA8, w, h, gl.LINEAR); this.ts = [this.c0, this.c1, this.c2, this.dt, this.a0, this.a1, this.ct];
    this.fG = this.fbo([this.c0, this.c1, this.c2], this.dt); this.f0 = this.fbo([this.a0]); this.f1 = this.fbo([this.a1]); this.fC = this.fbo([this.ct]); this.fs = [this.fG, this.f0, this.f1, this.fC]; }
  /* список экземпляров: [x, y, z, r, '#цвет', id, тип, параметр] */
  upload(mesh, L) { const gl = this.gl, n = L.length, ab = new ArrayBuffer(n * 24), f = new Float32Array(ab), b = new Uint8Array(ab); for (let i = 0; i < n; i++) { const e = L[i], j = i * 6, k = i * 24, c = typeof e[4] === 'string' ? hex(e[4]) : e[4]; f[j] = e[0]; f[j + 1] = e[1]; f[j + 2] = e[2]; f[j + 3] = e[3]; b[k + 16] = c[0]; b[k + 17] = c[1]; b[k + 18] = c[2]; b[k + 19] = 255; b[k + 20] = e[5]; b[k + 21] = e[6]; b[k + 22] = e[7]; } gl.bindBuffer(gl.ARRAY_BUFFER, mesh.ib); gl.bufferData(gl.ARRAY_BUFFER, b, gl.DYNAMIC_DRAW); return n; }
  geom(P, S, fx, st, balls, discs, trail) { const gl = this.gl, u = P.u; gl.uniform4fv(u.uFx, fx); gl.uniform1f(u.uSwell, st.swell || 0); gl.uniform1f(u.uInst, 0); if (S.mesh) { gl.bindVertexArray(S.mesh.vao); gl.drawElements(gl.TRIANGLES, S.mesh.m, gl.UNSIGNED_INT, 0); } if (trail && this.trail) { gl.uniform1f(u.uTrail, this.trail.p); gl.bindVertexArray(this.trail.vao); gl.drawElements(gl.TRIANGLES, this.trail.m, gl.UNSIGNED_INT, 0); }
    gl.uniform1f(u.uInst, 1); for (const [ms, L] of [[this.balls, balls], [this.discs, discs]]) if (L && L.length) { const n = this.upload(ms, L); gl.bindVertexArray(ms.vao); gl.drawElementsInstanced(gl.TRIANGLES, ms.m, gl.UNSIGNED_INT, 0, n); } }
  render(S, cam, t, th, views, split) {
    const gl = this.gl, w = this.w, h = this.h, V = look(cam.e, cam.t), sw = split === 1 ? w >> 1 : w, shh = split === 2 ? h >> 1 : h, asp = sw / shh, f = 1 / Math.tan(cam.fov / 2), nr = cam.d * .06, fr = cam.d * 6 + 60, Pm = persp(f, asp, nr, fr, cam.ox, cam.oy), VP = m4mul(Pm, V); this.V = V; this.VP = VP; this.asp = asp;
    const us = P => { const u = P.u; gl.useProgram(P.p); gl.uniformMatrix4fv(u.uV, false, V); gl.uniform1f(u.uT, t); gl.uniform1f(u.uSway, S.sway == null ? .02 : S.sway * Math.min(1, cam.d / 9)); gl.uniform3fv(u.uCR, S.cr || [1e3, 1e3, 1e3]); gl.uniform3fv(u.uMTO, S.mto || [0, 0, 0]); gl.uniform3fv(u.uDiv, S.div || [0, 0, 0]); };
    /* тень */
    const R = Math.min(S.R || 13, cam.d * .75), LV = look(add(cam.t, mul(this.light, 40)), cam.t), NM = m4mul(orthoM(R, 1, 80), LV); us(this.pG); const u = this.pG.u; const redo = S !== this.sS || (this.fr = (this.fr | 0) + 1) % (this.lite ? 6 : 2) === 0; if (redo) { this.sS = S; this.SM = NM; } const SM = this.SM; gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sF); gl.viewport(0, 0, this.SZ, this.SZ); if (redo) gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(u.uVP, false, SM); gl.uniform1f(u.uShadow, 1); gl.uniform1f(u.uDim, 0); gl.uniform1f(u.uTrail, 0); if (redo) this.geom(this.pG, S, views[0].fx, views[0].st, views[0].balls, views[0].discs, false);
    /* буферы поверхности */
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fG); gl.viewport(0, 0, w, h); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [.5, .5, 1, 1]); gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1f(u.uShadow, 0);
    views.forEach((v, i) => { if (split) gl.viewport(split === 1 ? i * sw : 0, split === 2 ? (1 - i) * shh : 0, sw, shh); gl.uniform1f(u.uDim, v.dim || 0); this.geom(this.pG, S, v.fx, v.st, v.balls, v.discs, true); });
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vq); const A = -(fr + nr) / (fr - nr), pz = [-A, 2 * fr * nr / (fr - nr) ];
    const full = (P, fb, W, H, tx) => { gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); tx.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u[n], i); }); gl.uniform4f(P.u.uPr, asp / f, 1 / f, cam.ox, cam.oy); gl.uniform2fv(P.u.uPz, [-pz[0], -pz[1]]); gl.uniform2f(P.u.uPx, 1 / W, 1 / H); gl.uniform1f(P.u.uSplit, split); };
    const go = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    full(this.pA, this.f0, this.aw, this.ah, [['tD', this.dt], ['tN', this.c1]]); gl.uniform1f(this.pA.u.uR, S.ao ? S.ao * Math.min(1, cam.d / 20) : .55 * Math.min(1, cam.d / 20)); gl.uniform2f(this.pA.u.uF, f / asp, f); go();
    full(this.pB, this.f1, this.aw, this.ah, [['tD', this.dt], ['tA', this.a0]]); go();
    full(this.pC, this.fC, w, h, [['tD', this.dt], ['tC', this.c0], ['tN', this.c1], ['tI', this.c2], ['tA', this.a1], ['tS', this.sT]]); const c = this.pC.u, IV = V, L = this.light, lv = [0, 1, 2].map(i => IV[i] * L[0] + IV[4 + i] * L[1] + IV[8 + i] * L[2]);
    const e = cam.e, inv = new Float32Array([V[0], V[4], V[8], 0, V[1], V[5], V[9], 0, V[2], V[6], V[10], 0, e[0], e[1], e[2], 1]); gl.uniformMatrix4fv(c.uSM, false, m4mul(SM, inv)); gl.uniform3fv(c.uL, lv); const bg = (S.bg && S.bg[th.dark]) || th; gl.uniform3fv(c.uBg0, bg.bg0); gl.uniform3fv(c.uBg1, bg.bg1); gl.uniform3fv(c.uHi, th.hi); gl.uniform1f(c.uDark, th.dark); gl.uniform1f(c.uFog, th.dark && S.fogD ? S.fogD : S.fog == null ? 1 : S.fog); gl.uniform1f(c.uSc, Math.min(1, cam.d / 20)); gl.uniform1f(c.uRef, cam.d); gl.uniform1f(c.uLine, S.line == null ? 1 : S.line); go();
    full(this.pF, null, w, h, [['tD', this.dt], ['tC', this.ct]]); gl.uniform1f(this.pF.u.uFocus, cam.d); gl.uniform1f(this.pF.u.uAp, this.lite ? 0 : cam.ap); go(); gl.bindVertexArray(null);
  }
  pick(x, y) { const gl = this.gl, b = new Uint8Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fG); gl.readBuffer(gl.COLOR_ATTACHMENT2); gl.readPixels(clamp(x * this.w | 0, 0, this.w - 1), clamp((1 - y) * this.h | 0, 0, this.h - 1), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return b[0]; }
}
/* Детали: белки, рибосома, митохондрия, пузырьки, ДНК */
const PAL = { pm: '#5C8FCB', pmI: '#A9C1DF', head: '#5C8FCB', nuc: '#7C8FC4', nucI: '#A7B2DC', er: '#7FB2D9', ribo: '#7A67D8', ribo2: '#9C8CE8', gol: ['#F0CF7A', '#EDBE5F', '#E8AC4E', '#E29845', '#DB8541'], mito: '#D98C72', mitoI: '#EBB49C', cri: '#E79C80', mt: '#2E8E9E', act: '#6E8FB2', ifi: '#B08A52', lys: '#E58C88', enz: '#C0392B', ee: '#F0A874', le: '#E5936A', per: '#86BC80', aut: '#B49AD6', gran: '#F1D25C', prot: '#8595A6', prot2: '#B3BFCB', chan: '#2E9B57', pump: '#C8432F', carr: '#7C4DBE', aqp: '#3B9BD6', rec: '#E8912A', mrna: '#D2452F', chr: ['#6C7FB5', '#8D77BE', '#5E93AE', '#A98BB4', '#7E9A8D', '#B59A78'], hi: '#E07B00' };
const P0 = (id, k = 0) => [id, T_P, k, 0];
const Parts = {
  ribosome(g, p, d, id, s = 1) { const B = frameZ(d); g.at(mat(p, B, s), () => { g.ball([0, 0, .055], .082, PAL.ribo, P0(id, 160), { lv: 1, amp: .16, fr: 2.2, seed: p[0] }); g.ball([0, .015, .145], .06, PAL.ribo2, P0(id, 160), { lv: 1, amp: .16, fr: 2, seed: p[1], s: [1.25, .8, .8] }); }); },
  /* пучок трансмембранных спиралей */
  bundle(g, M, id, { n = 6, R = .2, r = .085, h = .5, c, tilt = .25, off = 0, top = 0, k = 90 }) { g.at(M, () => { for (let i = 0; i < n; i++) { const a = i / n * TAU + off, x = Math.cos(a), y = Math.sin(a), t = tilt; g.tube([[x * R - y * t * .1, y * R + x * t * .1, -h / 2], [x * R * 1.05, y * R * 1.05, 0], [x * R + y * t * .1, y * R - x * t * .1, h / 2]], r, { c, m: [id, T_ROPE, 90, 0], seg: 10, sub: 5 }); if (top) g.ball([x * R, y * R, h / 2 + .02], top, c, P0(id, k), { lv: 1, amp: .15, fr: 2, seed: i }); } }); },
  channel(g, M, id) { this.bundle(g, M, id, { n: 5, R: .2, r: .1, h: .62, c: PAL.chan, top: .11 }); },
  pump(g, M, id) { this.bundle(g, M, id, { n: 7, R: .2, r: .085, h: .5, c: PAL.pump }); g.at(M, () => { g.ball([0, 0, 0], .13, PAL.pump, P0(id, 90), { lv: 2, amp: .1 }); g.ball([.02, .1, -.5], .23, '#D9644F', P0(id, 90), { lv: 2, amp: .2, fr: 2 }); g.ball([-.16, -.13, -.62], .19, '#B53A28', P0(id, 90), { lv: 2, amp: .2, fr: 2, seed: 4 }); g.ball([.17, -.12, -.6], .17, '#E37A62', P0(id, 90), { lv: 2, amp: .2, fr: 2, seed: 7 }); }); },
  carrier(g, M, id) { g.at(M, () => { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = s * .15 + Math.cos(a) * .1, y = Math.sin(a) * .13; g.tube([[x + s * .07, y, -.31], [x, y, 0], [x - s * .02, y, .3]], .068, { c: s > 0 ? PAL.carr : '#9468CF', m: [id, T_ROPE, 90, 0], seg: 8, sub: 4 }); } }); },
  aqp(g, M, id) { g.at(M, () => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.tube([[x * .16 + Math.cos(a) * .085, y * .16 + Math.sin(a) * .085, -.25], [x * .16 + Math.cos(a + .4) * .09, y * .16 + Math.sin(a + .4) * .09, .25]], .055, { c: (x * y > 0) ? PAL.aqp : '#6BB6E6', m: [id, T_ROPE, 90, 0], seg: 7, sub: 3 }); } }); },
  receptor(g, M, id) { g.at(M, () => { g.tube([[0, 0, -.42], [0, 0, 0], [0, 0, .35]], .075, { c: PAL.rec, m: [id, T_ROPE, 80, 0] }); g.ball([0, 0, -.45], .15, '#D47F1E', P0(id, 90), { lv: 2, amp: .15, fr: 2 }); for (const s of [-1, 1]) { g.ball([s * .13, 0, .5], .15, PAL.rec, P0(id, 90), { lv: 2, amp: .14, fr: 2, seed: s }); g.ball([s * .24, 0, .74], .13, '#F2AC52', P0(id, 90), { lv: 2, amp: .14, fr: 2, seed: s * 3 }); } g.ball([0, 0, .83], .14, '#F6D34A', P0(id, 90), { lv: 2, amp: .06, fr: 3 }); }); },
  atpsyn(g, p, d, id, s = 1) { g.at(mat(p, frameZ(d), s), () => { g.tube([[0, 0, -.02], [0, 0, .07]], .014, { c: '#C9702B', m: P0(id), seg: 5, sub: 1 }); g.ball([0, 0, .1], .042, '#F0A23C', P0(id), { lv: 1 }); }); },
  mito(g, M, id, { r = [1.9, .86, .86], open = true, sid = id, hi = true } = {}) { g.at(M, () => { const dir = [0, .38, 1], th = open ? 1.2 : 0;
    g.shell({ r, n: 2.5, dir, th, t: .1, co: PAL.mito, ci: open ? PAL.mitoI : null, id, lip: 100, seg: open ? [72, 34] : [40, 30], noise: .02 }); if (!open) return;
    const r2 = r.map(x => x - .17); g.shell({ r: r2, n: 2.5, dir, th: th + .05, t: .075, co: PAL.mitoI, ci: '#F3CDBB', id, lip: 110, seg: [72, 34], noise: .02, rimc: PAL.cri });
    const n = 10; for (let i = 0; i < n; i++) { const x = mix(-r2[0] * .8, r2[0] * .8, i / (n - 1)), k = Math.pow(1 - Math.pow(Math.abs(x / r2[0]), 2.5), .4), s = i % 2 ? 1 : -1, R = r2[1] * k;
      g.at(mat([x, s * R * .17, -.06], rotB(0, .12 * Math.sin(i * 2.1), .1 * Math.sin(i * 1.7))), () => { g.shell({ r: [.1, R * .8, R * .84], n: 3.2, dir: [0, s * .5, 1], th: .62, t: .035, co: PAL.cri, ci: '#B9543C', id, lip: 150, seg: [40, 20], rimc: '#D9785A' });
        for (let j = 0; j < 9; j++) for (const q of [-1, 1]) { const u = (j + .5 + (i % 2) * .25 + q * .2) / 9 * 2 - 1, y = u * R * .66, z = Math.sqrt(Math.max(0, 1 - u * u)) * R * .5; Parts.atpsyn(g, [q * .097, y, z], [q, 0, .15], sid, .62); } }); }
    g.tube(Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU; return [-.12 + .13 * Math.cos(a) + .03 * Math.sin(3 * a), -.02 + .1 * Math.sin(a), .56 + .03 * Math.cos(2 * a)]; }), .014, { c: '#5668B8', m: [id, T_ROPE, 200, 0], seg: 6, sub: 4, closed: true }); }); },
  cage(g, p, r, c, id, w = .02) { /* решётка: усечённый икосаэдр */ const { v, f } = ICO[0], E = {}; f.forEach(t => [[0, 1], [1, 2], [2, 0]].forEach(([a, b]) => { E[[t[a], t[b]].sort((x, y) => x - y).join()] = 1; })); const q = (a, b) => mul(norm(lerp3(v[a], v[b], 1 / 3)), r); g.at(mat(p), () => { Object.keys(E).forEach(k => { const [a, b] = k.split(',').map(Number); g.tube([q(a, b), q(b, a)], w, { c, m: P0(id), seg: 5, sub: 2 }); }); f.forEach(([a, b, d]) => [[a, b, d], [b, d, a], [d, a, b]].forEach(([x, y, z]) => g.tube([q(x, y), q(x, z)], w, { c, m: P0(id), seg: 5, sub: 2 }))); }); },
  vesicle(g, p, r, c, id, cage) { g.ball(p, r, c, [id, T_L, 130, 0], { lv: 3 }); if (cage) this.cage(g, p, r * 1.22, cage, id, r * .075); },
  /* двойная спираль вдоль пути; col(s) → цвета цепей и ступеней */
  dna(g, P, id, { r = .2, pitch = 1.15, w = .052, cA = '#3E6FB6', cB = '#7F9CC9', bp = ['#D9A441', '#6BA38C', '#C4645A', '#8C7BC0'], sub: K = 8, phase = 0, open = null, raw = false, rung = 10.5, m = null } = {}) {
    const pts = raw ? P : spline(P, K), L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + len(sub(pts[i], pts[i - 1]))); const tot = L[L.length - 1], N = Math.max(8, Math.round(tot / pitch * 16)), A = [], B = [], C = []; let j = 0, x = null;
    const R = rng(Math.round(tot * 1000) + id); for (let i = 0; i <= N; i++) { const s = tot * i / N; while (j < L.length - 2 && L[j + 1] < s) j++; const u = (s - L[j]) / (L[j + 1] - L[j] || 1), p = lerp3(pts[j], pts[j + 1], u), t = norm(sub(pts[Math.min(pts.length - 1, j + 1)], pts[Math.max(0, j)])); x = x ? norm(sub(x, mul(t, dot(x, t)))) : frameZ(t)[0]; const y = cross(t, x), a = s / pitch * TAU + phase, o = open ? open(s / tot) : 0, rr = r * (1 + o * 2.6), a1 = a, a2 = a + 2.45 + o * .7; const q = k => add(p, add(mul(x, Math.cos(k) * rr), mul(y, Math.sin(k) * rr))); A.push(q(a1)); B.push(q(a2)); C.push([s, o]); }
    const mm = m || [id, T_P, 0, 0]; g.tube(A, w, { c: cA, m: mm, seg: 7, raw: true }); g.tube(B, w, { c: cB, m: mm, seg: 7, raw: true });
    const nr = Math.round(tot / pitch * rung); for (let i = 1; i < nr; i++) { const k = i / nr * N, i0 = Math.floor(k), f = k - i0, a = lerp3(A[i0], A[Math.min(N, i0 + 1)], f), b = lerp3(B[i0], B[Math.min(N, i0 + 1)], f); if (C[i0][1] > .12) { const c1 = bp[R() * 4 | 0]; g.tube([a, lerp3(a, b, .22)], w * .5, { c: c1, m: mm, seg: 5, sub: 1 }); g.tube([b, lerp3(b, a, .22)], w * .5, { c: bp[R() * 4 | 0], m: mm, seg: 5, sub: 1 }); continue; } const z = R() * 4 | 0, md = lerp3(a, b, .5), pr = [1, 0, 3, 2][z]; g.tube([a, md], w * .55, { c: bp[z], m: mm, seg: 5, sub: 1 }); g.tube([md, b], w * .55, { c: bp[pr], m: mm, seg: 5, sub: 1 }); }
    return { A, B, tot }; },
  chromosome(g, M, idL, idR, idC, c1, c2, s = 1) { g.at(M, () => { for (const q of [-1, 1]) { const id = q < 0 ? idL : idR; g.tube([[q * .19, .85, .1], [q * .15, .5, .03], [q * .1, .06, 0], [q * .15, -.45, .03], [q * .2, -.8, -.06]].map(p => mul(p, s)), .13 * s, { c: q < 0 ? c1 : c2, m: [id, T_CHR, 60, 0], seg: 12, sub: 6, rf: u => .82 + .3 * Math.sin(u * Math.PI) - .28 * Math.exp(-Math.pow((u - .5) * 14, 2)) }); g.ball([q * .2 * s, .03, 0], .07 * s, '#F1C24A', P0(id, 0), { lv: 1 }); }
      g.tube(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU; return [Math.cos(a) * .24 * s, .16 * s, Math.sin(a) * .17 * s]; }), .03 * s, { c: '#E8912A', m: P0(idC), seg: 6, sub: 3, closed: true }); }); }
};
/* Клетка II · «происхождение»: протоклетка, LUCA, АТФ-синтаза в мембране, асгардархея, эндосимбиоз, клетка с митохондрией (маршруты 5 и 6). Все формы условны. */
function buildOrigin() {
  const g = new Geo(), A = {}, R = rng(4242), nrm = norm([.04, .16, 1]);
  const DN = { r: .1, w: .03, pitch: .62, rung: 7 }, ribs = (c, r, n, id, s = 1.5) => { for (let i = 0; i < n; i++) { const d = fib(n, i), q = .3 + .62 * R(); Parts.ribosome(g, [c[0] + d[0] * r[0] * q, c[1] + d[1] * r[1] * q, c[2] + d[2] * r[2] * q - .35], [R() - .5, 1, R() - .5], id, s); } };
  const ring = (c, a, b, id, o, w = .28) => { const P = Array.from({ length: 22 }, (_, i) => { const t = i / 22 * TAU; return [c[0] + a * Math.cos(t) * (1 + w * Math.sin(3 * t)), c[1] + b * Math.sin(t) * (1 + w * Math.cos(4 * t)), c[2] + .28 * Math.sin(2 * t)]; }); P.push(P[0]); Parts.dna(g, P, id, Object.assign({}, DN, o)); };
  const tang = (c, r, n, id, col, k = 60, w = .075) => { for (let j = 0; j < n; j++) { let p = add(c, mul(fib(n, j), r * .5)), d = fib(n, (j * 3) % n); const P = [p]; for (let i = 0; i < 40; i++) { d = norm(add(mul(d, .75), [R() - .5, R() - .5, R() - .5])); let q = add(p, mul(norm(add(d, mul(sub(c, p), .32 / r))), .27)); if (len(sub(q, c)) > r) q = add(p, mul(norm(sub(c, p)), .2)); P.push(q); p = q; } g.tube(P, w, { c: col[j % col.length], m: [id, T_CHR, k, 0], seg: 7, sub: 3 }); } };
  /* ---------- протоклетка ---------- */
  const PC = [-15.5, -.2, 0]; g.at(mat(PC), () => { g.shell({ r: [2.0, 1.8, 1.8], n: 2, dir: nrm, th: ph => 1.12 + .04 * Math.sin(3 * ph), t: .22, co: '#D7B15C', ci: '#EBD49A', id: 1, lip: 50, seg: [90, 44], noise: .04, rimc: '#D7B15C' });
    for (let j = 0; j < 7; j++) { let p = mul(fib(7, j), 1.05), d = norm([R() - .5, R() - .5, R() - .5]); const P = [p]; for (let i = 0; i < 9; i++) { d = norm(add(mul(d, .8), [R() - .5, R() - .5, R() - .5])); let q = add(p, mul(d, .22)); if (len(q) > 1.35) { d = norm(mul(q, -1)); q = add(p, mul(d, .2)); } P.push(q); p = q; } g.tube(P, .05, { c: j % 2 ? PAL.mrna : '#E98A6B', m: [2, T_ROPE, 120, 0], seg: 8, sub: 7 }); } for (let i = 0; i < 26; i++) g.ball(mul(fib(26, i), 1.4 * Math.cbrt(R())), .05, ['#F2A65A', '#E98A6B', '#D9B44A'][i % 3], P0(2), { lv: 1 }); }); A.PC = add(PC, [0, 1.0, 1.0]);
  /* ---------- LUCA: клеточная организация без ядра; рядом такие же клетки ---------- */
  const LU = [-4.6, 0, 0], ml = '#5FA3AC'; g.at(mat(LU), () => { g.shell({ r: [3.7, 2.6, 2.5], n: 2.5, dir: nrm, th: ph => 1.17 + .03 * Math.sin(4 * ph), t: .22, co: ml, ci: '#A9D0D4', id: 3, lip: 52, seg: [120, 54], rimc: ml }); ring([-1.0, .15, -.1], 1.35, .95, 4, { cA: '#3E6FB6', cB: '#7F9CC9' });
    const M = [[.5, -1.0, .75], [1.0, -.82, .85], [1.6, -1.0, .85], [2.2, -.85, .75], [2.75, -.95, .55]]; g.tube(M, .045, { c: PAL.mrna, m: P0(5), seg: 7, sub: 9 }); [[.95, -.82, .85], [1.65, -1.0, .85], [2.35, -.85, .72]].forEach((p, i) => { Parts.ribosome(g, add(p, [0, -.16, 0]), [.05, 1, .1], 5, 2.7); let q = add(p, [0, .42, .1]); for (let k = 0; k < 3 + i * 2; k++) { q = add(q, [(R() - .5) * .16, .1, (R() - .5) * .1]); g.ball(q, .055, '#5DAE8B', P0(5), { lv: 1 }); } });
    [[.35, -.2, 1.0, .2], [1.0, .55, .9, -.4], [2.2, .55, .7, .5]].forEach(([x, y, z, a]) => g.at(mat([x, y, z], rotB(0, 0, a), .72), () => { g.tube([[-.02, -.4, .03], [.03, -.22, 0], [-.02, -.04, .03], [.06, .12, 0], [.24, .2, .03], [.4, .22, 0]], .06, { c: '#2F9E77', m: [5, T_ROPE, 130, 0], seg: 8, sub: 6 }); g.ball([.5, .23, 0], .11, '#F0C64A', P0(5), { lv: 2 }); })); for (let i = 0; i < 90; i++) { const d = fib(90, i), q = .92 * Math.cbrt(R()); g.ball([d[0] * 3.1 * q, d[1] * 2.1 * q, d[2] * 1.9 * q - .35], .05 + R() * .05, ['#C9D6E6', '#D8CFE6', '#E6D6C6', '#C9E0D8'][i % 4], P0(30, 120), { lv: 1, amp: .2 }); } ribs([0, 0, -.4], [3, 2, 1.7], 40, 30, 1.1); });
  [[[-9.7, 3.9, -4.6], [2.4, 1.7, 1.7], .3], [[.9, 4.3, -5.2], [2.7, 1.8, 1.8], -.25]].forEach(([c, r, a], i) => g.at(mat(c, rotB(0, 0, a)), () => g.shell({ r, n: 2.5, co: mixc(ml, '#FFFFFF', .12), id: 6, lip: 50, seg: [60, 36], noise: .02, seed: i })));
  const HG = [-1.55, 2.95, -.9]; Parts.dna(g, [add(HG, [.75, .5, -.7]), add(HG, [.25, .2, -.2]), HG, add(HG, [-.5, -.32, .3])], 7, Object.assign({}, DN, { cA: '#E8912A', cB: '#F2B565', r: .13, w: .038 }));
  /* ---------- мембрана с АТФ-синтазой ---------- */
  const AS = [-4.6, -7.6, 0], slab = (u, v, w) => [mix(-5.2, 5.2, u), .06 * Math.sin(u * 14) + .05 * Math.sin(v * 7) + w * .3, mix(-3.4, .15, v)]; g.at(mat(AS), () => { g.sheet(90, 34, slab, { co: ml, id: 8, th: .6, lip: 50, kind: 0, rimc: ml });
    for (const [x, z, s] of [[0, .1, 1], [-3.3, -1.5, .92], [3.2, -1.7, .92]]) g.at(mat([x, 0, z], rotB(0, x * .2, 0), s), () => { for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; g.tube([[Math.cos(a) * .36, -.36, Math.sin(a) * .36], [Math.cos(a) * .38, 0, Math.sin(a) * .38], [Math.cos(a) * .36, .36, Math.sin(a) * .36]], .115, { c: k % 2 ? '#E0A03A' : '#EDBB62', m: [9, T_ROPE, 50, 0], seg: 10, sub: 4 }); }
      g.tube([[0, -.3, 0], [.03, -.8, .02], [-.02, -1.35, 0], [.02, -1.9, .02]], .13, { c: '#C9702B', m: [9, T_ROPE, 40, 0], seg: 12, sub: 6 }); g.ball([.06, -.52, .1], .2, '#D98236', P0(9, 90), { lv: 2, amp: .12 }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .3; g.ball([Math.cos(a) * .46, -1.6, Math.sin(a) * .46], .42, k % 2 ? '#C0574A' : '#E08A6C', P0(9, 70), { lv: 3, amp: .1, fr: 2.2, seed: k, s: [.82, 1.15, .82] }); }
      g.tube([[.62, .1, -.2], [.74, -.7, -.3], [.86, -1.4, -.34], [.62, -2.05, -.25], [.2, -2.16, -.05]], .085, { c: '#8C7BC0', m: [9, T_ROPE, 60, 0], seg: 9, sub: 8 }); g.ball([.58, .02, -.1], .3, '#7C6AB8', P0(9, 80), { lv: 3, amp: .1, s: [.8, 1.15, .9] }); }); });
  /* ---------- асгардархея: тело с длинными выростами, внутри нити гомолога актина ---------- */
  const AG = [13.2, .1, 0], ca = '#7C9E6B'; g.at(mat(AG), () => { g.shell({ r: [1.75, 1.6, 1.6], n: 2.1, dir: nrm, th: ph => 1.14 + .04 * Math.sin(3 * ph), t: .17, co: ca, ci: '#C3D6B5', id: 10, lip: 56, seg: [96, 46], noise: .03, rimc: ca });
    const arms = [[2.5, 1], [2.05, .8], [1.45, 1.1], [.75, .85], [.2, 1.1], [-.45, .9], [-1.2, 1.15], [-1.9, .9], [-2.55, 1.1], [3.1, .8]]; arms.forEach(([a, l], i) => { const d = [Math.cos(a), Math.sin(a), -.18 + .12 * Math.sin(i * 2)], n = [-d[1], d[0], 0], P = [mul(d, 1.5), add(mul(d, 2.1), mul(n, .16 * Math.sin(i * 3))), add(mul(d, 1.6 + 1.3 * l), mul(n, .5 * Math.sin(i * 2.1))), add(mul(d, 1.6 + 2.1 * l), mul(n, .75 * Math.sin(i * 2.1 + .5)))]; g.tube(P, .17, { c: ca, m: [10, T_L, 70, 0], seg: 14, sub: 14, rf: u => 1.5 - 1.1 * Math.min(1, u * 3) + .28 * Math.exp(-Math.pow((u - .62) * 12, 2)) + .4 * sstep(.93, 1, u) });
      if (i % 3 === 0) g.tube([P[2], add(P[2], add(mul(d, .4), mul(n, .5))), add(P[2], add(mul(d, .95), mul(n, .7)))], .085, { c: ca, m: [10, T_L, 70, 0], seg: 10, sub: 8 }); if (d[1] < 0 || i % 2) g.tube([mul(fib(9, i % 9), .5), mul(d, 1.0), mul(d, 1.45)], .035, { c: PAL.act, m: [11, T_ROPE, 120, 0], seg: 6, sub: 6 }); });
    for (let i = 0; i < 22; i++) { const a = R() * TAU, r = 1.1 + R() * .22, z = -.9 + R() * 1.1, k = Math.sqrt(Math.max(.1, 1 - z * z / 2.2)); g.tube([[Math.cos(a) * r * k, Math.sin(a) * r * k, z], [Math.cos(a + .35) * r * k, Math.sin(a + .35) * r * k, z + .1], [Math.cos(a + .7) * r * k, Math.sin(a + .7) * r * k, z]], .032, { c: PAL.act, m: [11, T_ROPE, 120, 0], seg: 6, sub: 5 }); } ring([0, 0, .1], .55, .5, 13, { cA: '#3E6FB6', cB: '#7F9CC9', r: .075, w: .024, pitch: .5 }); ribs([0, 0, -.2], [1.2, 1.1, 1], 18, 14, 1.1); });
  /* ---------- бактерия внутри клетки архейной линии ---------- */
  const E1 = [23.6, 0, 0], ch = '#7FA08C', BA = [1.45, -.55, .55], GN = [-1.65, .3, -.1]; g.at(mat(E1), () => { g.shell({ r: [4.1, 3.0, 2.9], n: 2.3, dir: nrm, th: ph => 1.18 + .035 * Math.sin(3 * ph + 1), t: .22, co: ch, ci: '#C6D8CB', id: 15, lip: 52, seg: [120, 54], noise: .02, rimc: ch }); tang(GN, 1.15, 5, 16, ['#6C7FB5', '#8D77BE', '#5E93AE', '#A98BB4'], 80); g.tube([add(GN, [.75, .35, .72]), add(GN, [.95, .1, .78]), add(GN, [1.0, -.2, .7])], .1, { c: '#E8912A', m: [17, T_CHR, 80, 0], seg: 9, sub: 7 }); ribs([0, 0, -.4], [3.3, 2.2, 1.9], 46, 30, 1.2);
    g.at(mat(BA, rotB(.1, -.15, .22)), () => { const o = { n: 2.6, dir: norm([0, .35, 1]), lip: 90, seg: [80, 38], noise: .015 }; g.shell(Object.assign({ r: [1.6, .84, .84], th: 1.18, t: .09, co: '#D0705A', ci: '#EBB49C', id: 18 }, o)); g.shell(Object.assign({ r: [1.44, .69, .69], th: 1.22, t: .08, co: '#E39A80', ci: '#F6D5C6', id: 18, rimc: '#D0705A' }, o)); ring([-.1, 0, .12], .72, .3, 19, { cA: '#B5473A', cB: '#E08A6C', r: .06, w: .021, pitch: .42 }, .2); ribs([0, .02, .1], [1.15, .5, .4], 16, 19, .85); }); });
  /* ---------- клетка с ядром и митохондрией ---------- */
  const E2 = [36.2, 0, 0], NU = [-1.55, .25, -.35], ce = '#6F9ACB', MI = [1.75, -.7, .65], M2 = mat(add(E2, MI), rotB(0, .05, .2), .92); g.at(mat(E2), () => { g.shell({ r: [4.6, 3.3, 3.2], n: 2.35, dir: nrm, th: ph => 1.19 + .03 * Math.sin(3 * ph), t: .22, co: ce, ci: '#BCD0E8', id: 20, lip: 52, seg: [120, 54], rimc: ce });
    g.at(mat(NU), () => { const o = { dir: norm([.25, .25, 1]), lip: 66, seg: [80, 40] }; g.shell(Object.assign({ r: [1.62, 1.62, 1.62], th: 1.12, t: .1, co: PAL.nuc, ci: '#8E9FD0', id: 21 }, o)); g.shell(Object.assign({ r: [1.44, 1.44, 1.44], th: 1.15, t: .09, co: '#8E9FD0', ci: PAL.nucI, id: 21, rimc: PAL.nuc }, o)); for (let i = 0; i < 40; i++) { const d = fib(40, i); if (Math.acos(clamp(dot(d, o.dir), -1, 1)) < 1.25) continue; g.at(mat(mul(d, 1.53), frameZ(d)), () => { for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; g.ball([Math.cos(a) * .15, Math.sin(a) * .15, .09], .055, '#3F5F86', P0(21), { lv: 1 }); } }); } tang([0, 0, 0], 1.05, 5, 22, PAL.chr, 80, .06); g.tube([[.3, .35, .95], [.55, .2, 1.0], [.72, -.05, .95]], .095, { c: '#E8912A', m: [23, T_CHR, 80, 0], seg: 9, sub: 7 }); });
    ribs([.4, .1, -.3], [3.7, 2.5, 1.9], 50, 30, 1.2); }); Parts.mito(g, M2, 25, { sid: 26 });
  const MP = p => g.pt(p, M2), F = {
    hout: { n: 34, r: .07, c: '#FF5A3C', em: 1, cloud: add(AS, [0, 1.35, -.6]), cr: 0, box: [4.6, .75, 1.9] }, hthr: { n: 6, r: .062, c: '#FF5A3C', em: 1, sp: .16, P: [add(AS, [.75, 1.2, .5]), add(AS, [.55, .45, .42]), add(AS, [.3, .05, .5]), add(AS, [-.25, -.2, .55]), add(AS, [-.45, -.75, .6])] }, atp: { n: 6, r: .1, c: '#F7C948', em: 1, sp: .1, P: [add(AS, [.1, -1.7, .85]), add(AS, [.9, -2.3, 1.3]), add(AS, [2.3, -2.6, 1.2])] },
    hgt: { n: 5, r: .075, c: '#E8912A', sp: .09, P: [[.6, 3.8, -3.2], HG, [-2.9, 1.9, .2], [-4.4, .9, .7]] }, egt: { n: 6, r: .085, c: '#E8912A', sp: .08, P: [add(E1, add(BA, [-.5, .3, .5])), add(E1, [.2, .55, 1.15]), add(E1, add(GN, [1.0, .1, .8]))] }, gene: { n: 4, r: .08, c: PAL.mrna, sp: .08, P: [add(E2, add(NU, [.6, .2, 1.0])), add(E2, [.15, 1.0, 1.35]), add(E2, [.9, .85, 1.35])] }, imp: { n: 6, r: .085, c: '#5DAE8B', sp: .09, P: [add(E2, [.9, .85, 1.35]), add(E2, [1.5, .55, 1.4]), MP([-.1, .35, .95]), MP([-.05, 0, .62])] } };
  { const q = F.hout; for (let i = 0; i < q.n; i++) g.ball(add(q.cloud, [(R() * 2 - 1) * q.box[0], (R() * 2 - 1) * q.box[1], (R() * 2 - 1) * q.box[2]]), q.r, q.c, [27, T_E, 0, 0], { lv: 2 }); delete F.hout; for (let i = 0; i < 5; i++) g.ball(add(AS, [(R() * 2 - 1) * 4, -1.2 - R() * 1.6, -R() * 2]), .07, '#FF5A3C', [27, T_E, 0, 0], { lv: 2 }); }
  const C3 = { 'Генетический код': add(LU, [1.65, -.75, 1.2]), 'LUCA (Last Universal Common Ancestor)': add(LU, [-1.2, 1.55, 1.3]), 'Электрохимический градиент': add(AS, [-2.0, 1.4, .3]), 'Хемиосмос': add(AS, [-.35, .25, .75]), 'АТФ-синтаза': add(AS, [0, -1.6, .7]), 'Горизонтальный перенос генов': add(HG, [.1, .1, .3]), 'Протоклетка': A.PC, 'Эндосимбиоз': add(E1, add(BA, [.1, .1, .75])), 'Митохондрия': MP([.35, .2, .8]), 'Эндосимбиотический перенос гена': add(E1, add(GN, [1.0, .1, 1.0])), 'Асгардархеи (Asgard Archaea)': add(AG, [0, .4, 1.2]) };
  const CAP = [['протоклетка', PC, -2.5], ['LUCA · реконструкция', LU, -3.1], ['мембрана с АТФ-синтазой', AS, -2.9], ['асгардархея', AG, -3.5], ['бактерия в клетке архейной линии · реконструкция', E1, -3.6], ['клетка с ядром и митохондрией', E2, -3.8]].map(([t, c, y]) => ({ t, p: add(c, [0, y, 0]) }));
  return { key: 'orig', geo: g, A: {}, F, C3, COND: {}, CAUSE: {}, SEL: {}, R: 14, sway: .02, fog: .8, home: { t: LU, d: 26, yaw: 0, pitch: .12 }, fit: [9, 6], main: [], caps: CAP, idOf: () => null, ids: {} };
}
/* История линии · дополнение движка: неподвижные экземпляры (копии генов, особи, клетки) одним вызовом
   и две разные сцены рядом (контроль и изменение) под одной камерой. */
class Engine2 extends Engine {
  constructor(cv) { super(cv); this.bd = {}; }
  bead(lv) { if (!this.bd[lv]) { const g = this.bd[lv] = new Geo(); g.ball([0, 0, 0], 1, '#ffffff', [0, 0, 0, 0], { lv }); } return this.bd[lv]; }
  /* сцена → буферы: геометрия и список экземпляров [x, y, z, r, '#цвет', id, тип, параметр] */
  scene(S) { if (!S.mesh) { S.mesh = this.mesh(S.geo); S.sz = [S.geo.n, S.geo.m / 3 + (S.inst ? S.inst.length : 0) * 20 * 4 ** (S.lv == null ? 1 : S.lv)]; S.geo = null; } if (S.inst && !S.im) { S.im = this.mesh(this.bead(S.lv == null ? 1 : S.lv), true); S.in = this.upload(S.im, S.inst); S.inst = null; } return S.mesh; }
  drop(S) { this.free(S.mesh); this.free(S.im); if (S.im) this.gl.deleteBuffer(S.im.ib); S.mesh = S.im = null; }
  geom(P, S, fx, st, balls, discs, view) {
    if (S.alt) { if (!view) return; if (fx === this.fxAlt) S = S.alt; }
    super.geom(P, S, fx, st, balls, discs, view);
    if (S.im) { const gl = this.gl; gl.uniform1f(P.u.uInst, 1); gl.bindVertexArray(S.im.vao); gl.drawElementsInstanced(gl.TRIANGLES, S.im.m, gl.UNSIGNED_INT, 0, S.in); }
  }
}
/* История линии · модель Райта–Фишера для сцены: три линии (К, Л, М), 20 копий в поколении.
   Число поколений на сцене выбрано так, чтобы отношение T = t/(2Nₑ) было тем же, что в шаге семинара 15.
   Новые варианты — мутационные события в отдельных копиях: дальше их судьбу решает только случайная выборка. */
const LN = 20, L_MODES = [{ t: 10000, Ne: 10000, T: .5 }, { t: 40000, Ne: 10000, T: 2 }, { t: 160000, Ne: 10000, T: 8 }, { t: 40000, Ne: 50000, T: .4 }];
function lineSim(T, flow, seed) {
  const R = rng(seed), G = Math.max(2, Math.round(LN * T)), POST = 26, ANC = 44, rows = n => Array.from({ length: n }, () => new Uint8Array(LN)), pick = () => R() * LN | 0;
  const S = { A: rows(ANC), Q: rows(G), K: rows(POST), L: rows(POST), M: rows(G + POST) }, brg = new Uint8Array(LN), rb = 12;
  for (const k in S) S[k].forEach(r => { for (let i = 0; i < LN; i++) r[i] = pick(); r.sort(); });
  if (flow) for (let i = 0; i < LN; i++) brg[i] = R() < .12 ? 1 : 0;
  const src = (k, r, i) => { const p = S[k][r][i]; if (k === 'L' && r === rb && brg[i]) return ['M', G + rb - 1, p]; if (r > 0) return [k, r - 1, p]; return k === 'A' ? null : k === 'K' || k === 'L' ? ['Q', G - 1, p] : ['A', ANC - 1, p]; };
  const m = { S, G, POST, ANC, brg, rb, src, flow, seed }; m.al = paint(m); return m;
}
/* окраска: 0 — исходный вариант; 1, 2, 3 — новый вариант, возникший в линии К, Л, М */
function paint(m) {
  const al = {}, n = { K: m.POST, L: m.POST, M: m.G + m.POST }; for (const k in m.S) al[k] = m.S[k].map(() => new Uint8Array(LN)); m.mut = {};
  const fate = (k, r0, i0) => { let s = new Uint8Array(LN); s[i0] = 1; const c = [1]; for (let r = r0 + 1; r < n[k]; r++) { const q = new Uint8Array(LN); for (let i = 0; i < LN; i++) { const p = m.src(k, r, i); if (p && p[0] === k && s[p[2]]) q[i] = 1; } s = q; c.push(q.reduce((a, b) => a + b, 0)); } return c; };
  const find = (k, a, b, ok) => { for (let r = a; r <= b; r++) for (let i = 0; i < LN; i++) if (ok(fate(k, r, i))) return [r, i]; return null; };
  m.mut.K = find('K', 5, 13, c => { const e = c[c.length - 1]; return e >= 8 && e <= 12; });
  m.mut.L = find('L', 14, 19, c => c[c.length - 1] === 0 && Math.max(...c) >= 3);
  m.mut.M = find('M', Math.max(3, m.G - 14), m.G + 4, c => c[c.length - 1] === LN && c.indexOf(LN) <= m.G + m.rb - 6 + 30);
  ['K', 'L', 'M'].forEach((k, j) => { const q = m.mut[k]; if (!q) return; al[k][q[0]][q[1]] = j + 1; for (let r = q[0] + 1; r < n[k]; r++) for (let i = 0; i < LN; i++) { const p = m.src(k, r, i); if (p && p[0] === k) al[k][r][i] = al[k][r - 1][p[2]]; } });
  if (m.flow) for (let r = m.rb; r < m.POST; r++) for (let i = 0; i < LN; i++) { const p = m.src('L', r, i), v = al[p[0]][p[1]][p[2]]; if (v && !(m.mut.L && al.L[r][i])) al.L[r][i] = v; }
  return al;
}
/* генеалогия трёх копий: пути назад и порядок слияния; first — какая пара слилась первой */
function lineTrace(m, iK, iL, iM) {
  const st = { K: ['K', m.POST - 1, iK], L: ['L', m.POST - 1, iL], M: ['M', m.G + m.POST - 1, iM] }, path = { K: [st.K], L: [st.L], M: [st.M] }, ev = [], cur = { K: st.K, L: st.L, M: st.M };
  let now = m.ANC + m.G + m.POST - 1, gr = [['K'], ['L'], ['M']]; const same = (x, y) => x && y && x[0] === y[0] && x[1] === y[1] && x[2] === y[2];
  while (now > 0 && gr.length > 1) { now--; for (const g of gr) { const q = m.src(...cur[g[0]]); if (!q) return { path, ev, first: null }; cur[g[0]] = q; path[g[0]].push(q); }
    for (let a = 0; a < gr.length; a++) for (let b = a + 1; b < gr.length; b++) if (same(cur[gr[a][0]], cur[gr[b][0]])) { ev.push({ g: [...gr[a], ...gr[b]], at: cur[gr[a][0]] }); gr[a] = [...gr[a], ...gr[b]]; gr.splice(b, 1); b--; } }
  return { path, ev, first: ev.length === 2 && ev[0].g.length === 2 ? ev[0].g.slice().sort().join('') : null, done: gr.length === 1, via: path.L.some(q => q[0] === 'M') };
}
/* первая тройка копий с нужным порядком слияния; via — через обмен генами */
function lineFind(m, first, via) { let best = null; for (let k = 0; k < LN; k++) for (let l = 0; l < LN; l++) for (let j = 0; j < LN; j++) { const t = lineTrace(m, k, l, j); if (t.done && t.first === first && t.via === via) { const w = Math.abs(k - 10) + Math.abs(l - 10) + Math.abs(j - 10); if (!best || w < best.w) best = Object.assign(t, { w, i: [k, l, j] }); } } return best; }
/* История линии · главная сцена: желоба — линии К, Л, М; в них поколения копий; перемычка — обмен генами; под линией М — интервал находок.
   Номера частей: 1–5 желоба, 6 перемычка, 7 связи родитель — потомок, 8 интервал и кости, 9 последовательности, 10 копии,
   11 генеалогия (К, Л), 12 (Л, М) — неполная сортировка, 13 (Л, М) — через обмен, 14 (К, М), 15 ось времени, 16–18 орудия, датирование, ДНК и белки, 19 концы генеалогии. */
const H_COL = { base: '#EFA24A', K: '#2B82C9', L: '#D6487E', M: '#23967F', KL: '#1F3A5F', LM: '#7C4DBE', KM: '#2E7D5B', net: '#B9770E', bone: '#EFE6CF' };
const H_CACHE = {};
function buildLine(o = {}) {
  const mode = o.mode == null ? 1 : o.mode, flow = !!o.flow, m = lineSim(L_MODES[mode].T, flow, o.seed || 415), g = new Geo(), big = L_MODES[mode].Ne > 20000 ? 1.34 : 1, W = 1 * big;
  const NOW = 11.2, dxP = .27, X2 = NOW - m.POST * dxP, Li = clamp(m.G * .19, 1.9, 9), dxQ = Li / m.G, X1 = X2 - Li, dxA = .15, X0 = X1 - m.ANC * dxA, ease = sstep, end = NOW + .3;
  const yA = -.45, yQ = 1.8, yK = 4.3, yL = .15, yM = -3.75, J = .56 * W, in1 = Math.min(3.2, Li * .85), in2 = 2.8;
  /* желоба расходятся и в глубину: К — дальше, М — ближе к зрителю */
  const cen = { A: () => yA, Q: x => mix(yA + J, yQ, ease(X1, X1 + in1, x)), M: x => mix(yA - J, yM, ease(X1, X1 + 3.6, x)), K: x => mix(yQ + J, yK, ease(X2, X2 + in2, x)), L: x => mix(yQ - J, yL, ease(X2, X2 + in2, x)) };
  const dep = { A: () => 0, Q: x => mix(0, -.7, ease(X1, X1 + in1, x)), M: x => mix(0, 1.1, ease(X1, X1 + 3.6, x)), K: x => mix(-.7, -1.7, ease(X2, X2 + in2, x)), L: x => mix(-.7, -.3, ease(X2, X2 + in2, x)) };
  const hw = { A: x => mix(W, J * 1.96, ease(X1 - 1.8, X1, x)), Q: x => mix(ease(X1, X1 + 1.2, x) * (W - J * .98) + J * .98, J * 1.96, ease(X2 - Math.min(1.8, Li * .5), X2, x)), M: x => mix(J * .98, W, ease(X1, X1 + 1.2, x)), K: x => mix(J * .98, W, ease(X2, X2 + 1.2, x)), L: x => mix(J * .98, W, ease(X2, X2 + 1.2, x)) };
  const range = { A: [X0 - .45, X1 + .02], Q: [X1, X2 + .02], M: [X1, end], K: [X2, end], L: [X2, end] }, zc = v => -.8 * W * Math.sqrt(Math.max(0, 1 - v * v * .985));
  const xr = (k, r) => k === 'A' ? X0 + (r + .5) * dxA : k === 'Q' ? X1 + (r + .5) * dxQ : k === 'M' ? (r < m.G ? X1 + (r + .5) * dxQ : X2 + (r - m.G + .5) * dxP) : X2 + (r + .5) * dxP;
  const pos = (k, r, i, up = .075) => { const x = xr(k, r), v = ((i + .5) / LN * 2 - 1) * .9, h = hw[k](x), n = norm([0, -v * .8, Math.sqrt(1 - v * v)]); return [x, cen[k](x) + v * h + n[1] * up, dep[k](x) + zc(v) * h / W + n[2] * up]; };
  const cc = { A: '#DCCFB6', Q: '#C4D3E3', K: '#8DB7DE', L: '#BBAADF', M: '#E5B7A4' }, id = { A: 1, Q: 2, K: 3, L: 4, M: 5 };
  for (const k in cen) { const [a, b] = range[k], n = Math.round((b - a) * 8) + 6; g.sheet(n, 26, (u, v, w) => { const x = mix(a, b, u), q = v * 2 - 1, h = hw[k](x), t = .055 * (1 - w), c = 1 + t; return [x, cen[k](x) + q * h * c, dep[k](x) + zc(q) * h / W * c]; }, { co: cc[k], id: id[k], th: .11, lip: 0, kind: 1, rimc: mixc(cc[k], '#44546A', .3) }); }
  /* перемычка: открытый желоб от линии М к линии Л */
  const xb = xr('L', m.rb), B0 = [xb - .45, yM + .86 * W, dep.M(xb) - .1], B1 = [xb, yL - .86 * W, dep.L(xb) - .1], bp = Array.from({ length: 13 }, (_, i) => { const u = i / 12, e = ease(0, 1, u); return [mix(B0[0], B1[0], e), mix(B0[1], B1[1], u), mix(B0[2], B1[2], e) - .34 * Math.sin(Math.PI * u)]; });
  if (flow) { const P = u => { const x = u * 12, i = Math.min(11, x | 0); return lerp3(bp[i], bp[i + 1], x - i); }; g.sheet(44, 16, (u, v, w) => { const p = P(u), q = v * 2 - 1, h = .62 + .5 * Math.pow(Math.abs(u - .5) * 2, 3), c = 1 + .06 * (1 - w); return [p[0] + q * h * c, p[1], p[2] - .42 * Math.sqrt(Math.max(0, 1 - q * q * .985)) * c + .3]; }, { co: '#EBCB86', id: 6, th: .1, lip: 0, kind: 1, rimc: '#A07A24' }); }
  /* связи родитель — потомок в последних поколениях */
  for (const k of ['K', 'L', 'M']) { const S = m.S[k], n = S.length; for (let r = Math.max(1, n - 15); r < n; r++) for (let i = 0; i < LN; i++) { const s = m.src(k, r, i); if (!s || s[0] !== k) continue; const p = pos(k, r - 1, s[2]), q = pos(k, r, i), v = m.al[k][r][i]; g.tube([p, [mix(p[0], q[0], .5), mix(p[1], q[1], .5), mix(p[2], q[2], .5) + .012], q], .0085, { c: v ? mixc([0, H_COL.K, H_COL.L, H_COL.M][v], '#8B98A8', .35) : '#A79C8E', m: [7, T_P, 0, 0], seg: 5, sub: 2 }); } }
  /* копии */
  const COL = [H_COL.base, H_COL.K, H_COL.L, H_COL.M], inst = [], zi = m.POST - 1; let i1 = 9; for (let d = 0; d < 9; d++) { const c = [9 - d, 9 + d].find(c => m.al.K[zi][c] !== m.al.K[zi][c + 1]); if (c != null) { i1 = c; break; } }
  for (const k in m.S) m.S[k].forEach((row, r) => { const rd = Math.min(.05, (k === 'A' ? dxA : k === 'Q' || (k === 'M' && r < m.G) ? dxQ : 1) * .4); for (let i = 0; i < LN; i++) { const p = pos(k, r, i); inst.push([p[0], p[1], p[2], rd, COL[m.al[k][r][i]], 10, T_P, 0]); } });
  /* из двух соседних копий вида К вытянут один и тот же участок ДНК: в нём одно отличие */
  const seq = [i1, i1 + 1].map((i, k) => { const p = pos('K', zi, i), s = k ? 1 : -1, P = [p, add(p, [.12, s * .012, .06]), add(p, [.3, s * .05, .12]), add(p, [.52, s * .075, .13]), add(p, [1.0, s * .08, .12]), add(p, [1.55, s * .085, .1])], v = m.al.K[zi][i]; Parts.dna(g, P, 9, { r: .036, w: .0105, pitch: .2, sub: 12, phase: k * .9, rung: 7 }); const c = add(p, [.86, s * .079, .124]); g.at(mat(c), () => { g.tube([[0, -.034, .012], [0, .034, -.012]], .0165, { c: COL[v], m: [9, T_E, 0, 0], seg: 10, sub: 2 }); g.tube(Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU; return [.0, .066 * Math.cos(a), .066 * Math.sin(a)]; }), .0052, { c: '#F2C230', m: [9, T_E, 0, 0], seg: 8, sub: 3, closed: true }); }); return { p: c, v }; });
  /* мутационное событие: участок ДНК копии-предка и копии-потомка рядом — в одной молекуле появилось изменение */
  const mu = m.mut.K, m0 = mu && m.src('K', ...mu), dna0 = mu ? [[m0, 0, .3], [['K', ...mu], m.al.K[mu[0]][mu[1]], -.3]].map(([q, v, s], k) => { const p = pos(...q), P = [p, add(p, [.03, s * .25, .2]), add(p, [.12, s * .8, .55]), add(p, [.42, s * 1.05, .75]), add(p, [.95, s * 1.1, .8]), add(p, [1.6, s * 1.12, .8])]; Parts.dna(g, P, 8 + 13, { r: .05, w: .0145, pitch: .28, sub: 12, phase: k * .9, rung: 7 }); const c = add(p, [.95, s * 1.1, .8]); g.at(mat(c), () => { g.tube([[0, -.048, .016], [0, .048, -.016]], .023, { c: COL[v], m: [21, T_E, 0, 0], seg: 10, sub: 2 }); g.tube(Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU; return [0, .092 * Math.cos(a), .092 * Math.sin(a)]; }), .0072, { c: '#F2C230', m: [21, T_E, 0, 0], seg: 8, sub: 3, closed: true }); }); return c; }) : null;
  /* интервал находок под линией М и ось времени */
  const f1 = mix(X1 + 3.6, NOW, .1), f2 = mix(X1 + 3.6, NOW, .7), yF = yM - 1.95, zF = 1.5, bone = (p, a, s) => g.at(mat(p, rotB(.25, .35, a), s), () => { g.tube([[-.42, 0, 0], [0, .03, 0], [.42, 0, 0]], .1, { c: H_COL.bone, m: [8, T_P, 0, 0], seg: 12, sub: 6, rf: u => 1.25 - .5 * Math.sin(u * Math.PI) }); for (const s of [-1, 1]) for (const q of [-1, 1]) g.ball([s * .47, q * .1, 0], .14, H_COL.bone, P0(8, 40), { lv: 2, amp: .06 }); });
  g.tube([[f1, yF, zF], [f2, yF, zF]], .13, { c: '#D9A63C', m: [8, T_P, 0, 0], seg: 18, sub: 2 }); [f1, f2].forEach(x => g.tube([[x, yF - .34, zF], [x, yF + .34, zF]], .07, { c: '#A9781E', m: [8, T_P, 0, 0], seg: 12, sub: 2 })); [0, .3, .56, 1].forEach((u, i) => bone([mix(f1, f2, u), yF + .55 + (i % 2) * .1, zF], .5 * Math.sin(i * 2.2 + .6), .72));
  const yT = yM - 3.1; g.tube([[X0 - .4, yT, zF], [NOW + .1, yT, zF]], .045, { c: '#7C8DA3', m: [15, T_P, 0, 0], seg: 10, sub: 2 }); g.tube([[NOW + .05, yT, zF], [NOW + .7, yT, zF]], .17, { c: '#7C8DA3', m: [15, T_P, 0, 0], seg: 14, sub: 6, rf: u => Math.max(.02, 1 - u) });
  /* генеалогии трёх копий */
  const pt = q => { const p = pos(...q, .13); return p; }, tr = {}, thread = (t, id, c) => { if (!t) return null; const seen = {}, out = { ev: [], tip: {} };
    for (const h of ['K', 'L', 'M']) { const P = []; for (let i = 0; i < t.path[h].length; i++) { const q = t.path[h][i], key = q.join(), pr = t.path[h][i - 1]; if (i && pr[0] === 'L' && q[0] === 'M') for (let k = 11; k > 0; k -= 2) P.push(add(bp[k], [0, 0, .1])); P.push(pt(q)); if (seen[key]) break; seen[key] = 1; } if (P.length > 1) g.tube(P, .06, { c, m: [id, T_P, 0, 0], seg: 10, sub: 3 }); out.tip[h] = P[0]; g.ball(P[0], .12, c, P0(id), { lv: 3 }); }
    t.ev.forEach(e => { const p = add(pt(e.at), [0, 0, .04]); g.ball(p, .13, '#FFFFFF', P0(id), { lv: 3 }); g.ball(add(p, [0, 0, .05]), .095, c, P0(id), { lv: 3 }); out.ev.push(p); }); return out; };
  for (const [k, id, f, via] of [['KL', 11, 'KL', false], ['LM', 12, 'LM', false], ['net', 13, 'LM', true], ['KM', 14, 'KM', false]]) if ((o.tr || []).includes(k)) tr[k] = thread(lineFind(m, f, via), id, k === 'net' ? H_COL.net : H_COL[f]);
  /* источники данных: орудие, слой с датировкой, ДНК и белок (рядом с интервалом находок) */
  const ev = o.ev ? evidence(g, [f1, f2], yF - 2.35, zF) : null;
  const mid = k => { const r = m.S[k].length - 13; return pos(k, r, 10, 0); }, flowP = bp.map(p => add(p, [0, 0, .06]));
  const S = { key: 'line' + mode + (flow ? 'f' : ''), geo: g, lv: mode === 2 ? 0 : 1, m, pos, inst, tr, seq, dna0, ev, X: [X0, X1, X2, NOW], y: { yA, yQ, yK, yL, yM, yF, yT }, f: [f1, f2], bp, i1, R: 13, sway: 0, fog: .28, ao: .8, line: .8, fit: [(NOW - X0) / 2 + 1.1, 6.4], home: { t: [(X0 + NOW) / 2 + .3, -.95, 0], d: 34, yaw: -.16, pitch: .1 }, A: {}, F: flow ? { net: { n: 7, r: .062, c: H_COL.M, sp: .11, P: flowP, k: 0 } } : {}, ids: {}, main: [], SEL: {}, COND: {}, CAUSE: {}, C3: {} };
  S.idOf = i => i >= 1 && i <= 5 ? 'E0' : i === 10 || i === 7 || i === 9 ? 'E1' : i === 6 ? 'E2' : i >= 11 && i <= 14 ? 'E3' : i === 8 ? 'E4' : null;
  S.P = { K: pos('K', zi, 10, 0), L: pos('L', zi, 10, 0), M: pos('M', m.S.M.length - 1, 10, 0), Kt: mid('K'), Lt: mid('L'), Mt: mid('M'), Q: pos('Q', m.G >> 1, 10, 0), A: pos('A', 20, 10, 0), br: bp[6], fi: [mix(f1, f2, .5), yF, zF], old: [X0 - .2, yT, zF], now: [NOW + .4, yT, zF], j1: [X1, yA, 0], j2: [X2, yQ, -.7], mK: m.mut.K && pos('K', ...m.mut.K), mL: m.mut.L && pos('L', ...m.mut.L), mM: m.mut.M && pos('M', ...m.mut.M) };
  return S;
}
/* четыре источника данных о прошлом: подписи — из схемы шага семинара 16 */
function evidence(g, [a, b], y, z) {
  const X = [0, 1, 2, 3].map(i => mix(a - .6, b + 2.2, i / 3)), R = rng(77);
  const stand = (x, c, id) => g.grid(40, 6, (u, v) => { const t = u * TAU, r = v < .5 ? 1.12 * v * 2 : 1.12 + (v - .5) * .08; return [x + r * Math.cos(t), y - .95 - Math.max(0, v - .5) * .3, z + r * Math.sin(t)]; }, { c, m: [id, T_P, 0, 0], wrap: true, flip: true }); X.forEach((x, i) => stand(x, '#D7DEE7', 22 + i));
  /* ископаемые: фрагмент нижней челюсти с зубами */
  g.at(mat([X[0], y - .32, z], rotB(.42, 0, 0), .95), () => { const J = Array.from({ length: 15 }, (_, i) => { const t = mix(-1.25, 1.25, i / 14); return [Math.sin(t) * .82, -.12, Math.cos(t) * .95 - .55]; }); g.tube(J, .17, { c: H_COL.bone, m: [22, T_P, 30, 0], seg: 14, sub: 6, rf: u => 1 + .25 * Math.abs(u - .5) }); J.forEach((p, i) => { if (i % 14) g.ball(add(p, [0, .2, 0]), i > 4 && i < 10 ? .075 : .1, '#FBF6E8', P0(22), { lv: 2, s: [1, 1.15, 1] }); }); for (const s of [-1, 1]) g.tube([add(J[s < 0 ? 0 : 14], [0, 0, 0]), add(J[s < 0 ? 0 : 14], [s * .02, .3, -.16]), add(J[s < 0 ? 0 : 14], [s * .02, .68, -.22])], .15, { c: H_COL.bone, m: [22, T_P, 30, 0], seg: 12, sub: 6, rf: u => 1 - .35 * u }); });
  /* орудия: двусторонне обработанный камень */
  g.at(mat([X[1], y - .08, z], rotB(.1, .3, .12)), () => { const N = 5, F = Array.from({ length: 46 }, () => { const d = norm([R() - .5, R() - .5, (R() - .5) * 2.6]); return [d, .8 + .1 * R()]; }); g.grid(64, 36, (u, v) => { const t = u * TAU, ph = v * Math.PI, d = [Math.cos(t) * Math.sin(ph), Math.cos(ph), Math.sin(t) * Math.sin(ph)]; let k = 1.1; F.forEach(([n, h]) => { const q = dot(d, n); if (q > .1) k = Math.min(k, h / q); }); const w = .66 * (1 - .42 * clamp(d[1])); return [d[0] * k * w, d[1] * k * .92, d[2] * k * .27]; }, { c: (u, v, p) => mixc('#8D8A86', '#5F6670', .5 + .5 * n3(p[0] * 4, p[1] * 4, p[2] * 6)), m: [23, T_P, 0, 0], wrap: true, flip: true }); });
  /* датирование: колонка слоёв; светлый слой — вулканический пепел */
  { const L = [['#A98B6A', .34], ['#C2A57F', .3], ['#ECE7DC', .13], ['#9A7A5C', .36], ['#7E6650', .4]]; let q = y + .62; L.forEach(([c, h], j) => { const y0 = q, y1 = q - h; g.grid(48, 4, (u, v) => { const t = u * TAU, r = .62 + .02 * n3(Math.cos(t) * 3, j * 3, Math.sin(t) * 3); return [X[2] + r * Math.cos(t), mix(y1, y0, v) + .035 * Math.sin(3 * t + j) * (v === 0 || v === 1 ? 1 : .5), z + r * Math.sin(t)]; }, { c, m: [24, T_P, 26, 0], wrap: true }); if (!j) g.grid(48, 5, (u, v) => { const t = u * TAU, r = .63 * v; return [X[2] + r * Math.cos(t), y0 + .035 * Math.sin(3 * t) * v, z + r * Math.sin(t)]; }, { c: '#B79A78', m: [24, T_P, 26, 0], wrap: true, flip: true }); q = y1; }); for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; g.ball([X[2] + .63 * Math.cos(t), y - .09, z + .63 * Math.sin(t)], .035, '#F2C230', P0(24), { lv: 1 }); } }
  /* ДНК и белки */
  Parts.dna(g, [[X[3] - .42, y - .72, z], [X[3] - .3, y - .3, z + .1], [X[3] - .38, y + .2, z], [X[3] - .22, y + .72, z - .05]], 25, { r: .19, w: .055, pitch: .95, sub: 10, rung: 6 });
  { let p = [X[3] + .42, y - .55, z], d = [0, 1, 0]; const P = [p], c = [X[3] + .42, y - .02, z]; for (let i = 0; i < 34; i++) { d = norm(add(mul(d, .8), [R() - .5, R() - .5, R() - .5])); let q = add(p, mul(norm(add(d, mul(sub(c, p), .7))), .19)); P.push(q); p = q; } g.tube(P, .07, { c: '#3E9C78', m: [25, T_ROPE, 60, 0], seg: 9, sub: 6 }); }
  return X.map(x => [x, y - 1.12, z]);
}
/* История линии · остальные места: «реки» поколений, два острова, поля особей, столбики, хромосома с участками, часы, бактерии, вирусы, опухоль, клетка с мтДНК.
   Расчёты — те же формулы и начальные значения, что в схемах шагов семинаров 13–16; где чисел в шаге нет, соотношение на сцене условное, и подпись об этом говорит. */
const P_A = '#2B82C9', P_a = '#EE8F22', P_V = '#7C4DBE', P_G = '#93A4BA';
const mb32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const wfRun = (N, p, G, seed, sizes) => { const r = mb32(seed), o = [p]; for (let g = 0; g < G; g++) { const n = 2 * (sizes ? sizes[g] : N); if (p > 0 && p < 1) { let k = 0; for (let i = 0; i < n; i++) if (r() < p) k++; p = k / n; } o.push(p); } return o; };
const BOT = Array.from({ length: 100 }, (_, g) => g >= 20 && g < 23 ? 10 : 1000);
const migRun = (m, G = 60) => { let p = .5; const o = [p]; for (let g = 0; g < G; g++) { const q = 1 - p, w = p * p + 1.8 * p * q + .8 * q * q; p = (p * p + .9 * p * q) / w; p = (1 - m) * p + m * .1; o.push(p); } return o; };
const shuf = (n, seed) => { const a = Array.from({ length: n }, (_, i) => i), r = mb32(seed); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const world0 = (key, g, inst, home, fit, x = {}) => Object.assign({ key, geo: g, inst, R: 12, sway: 0, fog: .25, ao: .8, line: .8, fit, home, A: {}, F: {}, ids: {}, main: [], SEL: {}, COND: {}, CAUSE: {}, C3: {}, P: {}, idOf: () => null }, x);
/* площадка со скруглёнными углами: полуразмеры a × b, верх на высоте y */
function plate(g, c, a, b, co, id, h = .22, r = .55) { const F = (t, k) => { const x = Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), r) * (a + k), z = Math.sign(Math.sin(t)) * Math.pow(Math.abs(Math.sin(t)), r) * (b + k); return [x, z]; };
  g.grid(96, 10, (u, v) => { const t = u * TAU, q = [[0, 0], [.55, 0], [.9, 0], [1, 0], [1, .05], [1, .05]]; let k, y; if (v <= .6) { const s = v / .6; const [x, z] = F(t, 0); return [c[0] + x * s, c[1], c[2] + z * s]; } const s = (v - .6) / .4, e = Math.sin(s * Math.PI); k = .1 * e; y = -h * s; const [x, z] = F(t, k); return [c[0] + x, c[1] + y, c[2] + z]; }, { c: co, m: [id, T_P, 0, 0], wrap: true, flip: true }); }
/* «река»: поколения слева направо, поперёк — копии; ширина русла — число копий на сцене */
function buildRiver(o) {
  const g = new Geo(), T = o.traj, G = T.length - 1, dx = 16 / G, dz = .088, cnt = k => Math.min(40, 2 * (o.sizes ? (k ? o.sizes[k - 1] : 1000) : o.N)), hs = Array.from({ length: G + 1 }, (_, k) => cnt(k) * dz / 2), inst = [], wd = x => { const q = clamp((x + 8) / dx, 0, G), i = Math.min(G - 1, q | 0); return mix(hs[i], hs[i + 1], sstep(0, 1, q - i)); };
  const zc = (v, h) => -.62 * h * Math.sqrt(Math.max(0, 1 - v * v * .985)), cy = .0;
  g.sheet(260, 24, (u, v, w) => { const x = mix(-8.35, 8.35, u), h = wd(x) + .14, q = v * 2 - 1, c = 1 + .035 * (1 - w); return [x, cy + q * h * c, zc(q, h) * c]; }, { co: '#C9D6E4', id: 1, th: .11, lip: 0, kind: 1, rimc: '#8C9DB2' });
  T.forEach((p, k) => { const n = cnt(k), a = Math.round(p * n), x = -8 + k * dx, h = hs[k]; for (let i = 0; i < n; i++) { const v = ((i + .5) / n * 2 - 1), e = norm([0, -v * .6, Math.sqrt(1 - v * v * .98)]); inst.push([x, cy + v * h + e[1] * .06, zc(v * h / (h + .14), h + .14) + e[2] * .06, Math.min(.052, dx * .42), i < n - a ? P_a : P_A, 10, T_P, 0]); } });
  return world0('river', g, inst, { t: [0, 0, 0], yaw: 0, pitch: .3 }, [8.9, 2.05], { sp: 2, traj: T, P: { a: [-8, 0, 0], b: [8, 0, 0], m: [0, 0, 0] } });
}
/* два острова по 100 копий; мост — поток генов (число точек на мосту условно) */
function buildIsles(o) {
  const g = new Geo(), inst = [], put = (c, n, seed, col) => { const ord = shuf(100, seed); for (let i = 0; i < 100; i++) { const q = ord[i], x = q % 10, z = q / 10 | 0; inst.push([c[0] + (x - 4.5) * .4, c[1] + .17, c[2] + (z - 4.5) * .4, .165, i < n ? col[0] : col[1], 10, T_P, 0]); } }, L = [-3.9, 0, 0], M = [3.9, 0, 0], col = o.col || [P_A, P_a];
  plate(g, L, 2.35, 2.35, '#D7DFE8', 1, .5); plate(g, M, 2.35, 2.35, '#E4DCCF', 2, .5); put(L, o.a, 11, col); put(M, o.b, 12, col);
  const w = o.m ? clamp(.35 + 3.6 * Math.sqrt(o.m), .35, 1.5) : 0, up = u => .75 * Math.sin(Math.PI * u); if (w) g.sheet(60, 10, (u, v, k) => [mix(-1.62, 1.62, u), -.06 + up(u) + k * .06, (v - .5) * w * 1.5], { co: '#EBCB86', id: 6, th: .12, lip: 0, kind: 1, rimc: '#A07A24' });
  const F = {}, N = o.m ? Math.round(clamp(3 + 60 * o.m, 3, 9)) : 0; for (let j = 0; j < (N > 5 ? 2 : N ? 1 : 0); j++) F['m' + j] = { n: Math.ceil(N / (N > 5 ? 2 : 1)), r: .15, c: o.b < 50 ? col[1] : col[0], sp: .13, P: [[2.4, .2, (j - .5) * .5 * (N > 5)], [1.2, .62, (j - .5) * .5 * (N > 5)], [0, .92, (j - .5) * .5 * (N > 5)], [-1.2, .62, (j - .5) * .5 * (N > 5)], [-2.4, .2, (j - .5) * .5 * (N > 5)]] };
  if (o.both && F.m0) { F.back = Object.assign({}, F.m0, { c: col[0], P: F.m0.P.slice().reverse().map(p => [p[0], p[1] + .02, p[2] + .34]) }); }
  return world0('isles', g, inst, { t: [0, 0, 0], yaw: -.18, pitch: .62 }, [6.6, 3.1], { F, sp: 1, P: { L: [L[0], .5, 0], M: [M[0], .5, 0], br: [0, 1, 0] }, lv: 2 });
}
/* поле особей: генотип — две копии; группы — отдельные площадки */
function buildGeno(o) {
  const g = new Geo(), inst = [], n = o.gr.length, W = o.w || 20, H = o.h || 10, s = .46, gw = W * s / 2 + .28, gap = n > 1 ? gw + .35 : 0;
  o.gr.forEach((c, k) => { const cx = n > 1 ? (k ? gap : -gap) : 0; plate(g, [cx, 0, 0], gw, H * s / 2 + .28, '#DCE3EB', 1, .4, .35); const N = W * H, ord = shuf(N, 21 + k); let i = 0; c.forEach((m, t) => { for (let q = 0; q < m; q++, i++) { const z = ord[i], x = cx + (z % W - (W - 1) / 2) * s, y = ((z / W | 0) - (H - 1) / 2) * s, C = [[P_A, P_A], [P_A, P_a], [P_a, P_a]][t]; inst.push([x - .082, .15, y, .125, C[0], 10, T_P, 0], [x + .082, .15, y, .125, C[1], 10, T_P, 0]); } }); });
  return world0('geno', g, inst, { t: [0, 0, 0], yaw: -.12, pitch: .82 }, [(n > 1 ? gap + gw : gw) + .75, H * s / 2 + .5], { sp: 1, P: { a: [-(n > 1 ? gap : gw * .5), .5, 0], b: [n > 1 ? gap : gw * .5, .5, 0] }, lv: 2 });
}
/* поле фигур: o.n = [[число, цвет], …], всего W × H */
function buildCrowd(o) {
  const g = new Geo(), inst = [], W = o.w, H = o.h, s = .4, N = W * H, ord = shuf(N, 31); plate(g, [0, 0, 0], W * s / 2 + .4, H * s / 2 + .4, '#DCE3EB', 1, .4, .16); let i = 0;
  o.n.forEach(([m, c]) => { for (let q = 0; q < m; q++, i++) { const z = ord[i], x = (z % W - (W - 1) / 2) * s, y = ((z / W | 0) - (H - 1) / 2) * s; inst.push([x, .13, y, .13, c, 10, T_P, 0], [x, .32, y, .082, c, 10, T_P, 0]); } });
  return world0('crowd', g, inst, { t: [0, 0, 0], yaw: -.12, pitch: .75 }, [W * s / 2 + .9, H * s / 2 + .5], { sp: 1, P: { a: [-W * s / 4, .6, 0], b: [W * s / 4, .6, 0] } });
}
/* столбики: значения в стеклянных стаканах высотой 1 */
function buildCols(o) {
  const g = new Geo(), n = o.v.length, H = 4.2, X = o.v.map((_, i) => (i - (n - 1) / 2) * 2.5); plate(g, [0, 0, 0], n * 1.25 + .5, 1.5, '#DCE3EB', 1, .35, .35);
  o.v.forEach(([v, c], i) => { const h = Math.max(.035, H * v); g.grid(48, 8, (u, w) => { const a = u * TAU, r = .72, y = w < .5 ? h * w * 2 : h, q = w < .5 ? r : r * (1 - (w - .5) * 2); return [X[i] + q * Math.cos(a), y, q * Math.sin(a)]; }, { c, m: [2, T_P, 0, 0], wrap: true, flip: true }); g.tube(Array.from({ length: 40 }, (_, k) => { const a = k / 40 * TAU; return [X[i] + .78 * Math.cos(a), H, .78 * Math.sin(a)]; }), .022, { c: '#8FA0B5', m: [3, T_P, 0, 0], seg: 6, sub: 2, closed: true }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .3; g.tube([[X[i] + .78 * Math.cos(a), 0, .78 * Math.sin(a)], [X[i] + .78 * Math.cos(a), H, .78 * Math.sin(a)]], .012, { c: '#A9B7C8', m: [3, T_P, 0, 0], seg: 5, sub: 1 }); } });
  return world0('cols', g, [], { t: [0, 2.0, 0], yaw: -.2, pitch: .2 }, [n * 1.25 + .7, 3.0], { sp: 1, P: { a: [X[0], H + .1, 0], b: [X[n - 1], H + .1, 0], top: X.map(x => [x, H, 0]) } });
}
/* пара хромосом человека через t поколений после смешения: доля архаичных участков одна и та же (условно 2 %), длина участка 100/t сМ; ниже — увеличенный отрезок 2 сМ */
function buildChrom(o) {
  const g = new Geo(), sap = '#6E8CA8', arc = '#D19A4C', L = 1 / o.t, n = Math.max(1, Math.round(.02 / L)), X = u => -8 + 16 * u, seg = Array.from({ length: n }, (_, i) => .015 + .95 * ((i + .5) / n + .35 / n * Math.sin(i * 2.3 + 1)) * (1 - L));
  const rf = c => u => { const e = Math.min(u, 1 - u) * 16, w = 1 - .42 * Math.exp(-Math.pow((u - c) * 34, 2)); return w * (e < .42 ? Math.sqrt(Math.max(.02, 1 - Math.pow(1 - e / .42, 2))) : 1); };
  const body = (y, z, sg) => { g.tube(Array.from({ length: 220 }, (_, i) => [X(i / 219), y + .08 * Math.sin(i / 219 * 7), z]), .42, { c: sap, m: [1, T_CHR, 46, 0], seg: 22, sub: 1, rf: rf(.36), raw: true }); if (sg) seg.forEach(a => { const p = u => [X(u), y + .08 * Math.sin(u * 7), z], k = rf(.36)(a + L / 2); g.tube([p(a), p(a + L / 2), p(a + L)], .45 * k, { c: arc, m: [2, T_P, 0, 0], seg: 22, sub: 2 }); }); };
  if (o.t > 1) { body(1.75, 0, true); } else { const p = Array.from({ length: 220 }, (_, i) => [X(i / 219), 1.75 + .08 * Math.sin(i / 219 * 7), 0]); g.tube(p, .42, { c: arc, m: [2, T_CHR, 46, 0], seg: 22, sub: 1, rf: rf(.36), raw: true }); } body(.55, 0, false);
  /* увеличение: 2 сМ хромосомы с одним участком средней длины */
  if (o.t > 1) { const c = seg[Math.min(n - 1, n >> 1)] + L / 2, w = L * 50 * 12, y = -1.9; const cone = (s, x) => g.tube([[X(c) + s * .16, 1.3, .1], [mix(X(c), x, .5), -.15, .4], [x, y + .62, .2]], .018, { c: '#8FA0B5', m: [3, T_P, 0, 0], seg: 6, sub: 8 }); cone(-1, -6); cone(1, 6); g.tube([[-6, y, 0], [6, y, 0]], .6, { c: sap, m: [1, T_CHR, 30, 0], seg: 26, sub: 60 }); g.tube([[-w / 2, y, 0], [w / 2, y, 0]], .635, { c: arc, m: [2, T_P, 0, 0], seg: 26, sub: 12 }); for (const s of [-1, 1]) g.tube(Array.from({ length: 30 }, (_, k) => { const a = k / 30 * TAU; return [s * w / 2, y + .67 * Math.cos(a), .67 * Math.sin(a)]; }), .03, { c: '#15202B', m: [4, T_P, 0, 0], seg: 6, sub: 2, closed: true }); }
  return world0('chrom', g, [], { t: [0, -.2, 0], yaw: -.1, pitch: .16 }, [8.7, 2.7], { sp: 2, L, n, P: { a: [X(seg[0] + L / 2), 2.2, 0], b: [0, o.t > 1 ? -1.2 : 1, .3], arc: [0, -1.9, .6], sap: [-5, .55, .4] } });
}
/* молекулярные часы: дерево в масштабе времени; кольца — замещения (одно кольцо — 0,002 замещения на сайт); ниже — ось и интервалы оценок */
function buildClock(o) {
  const g = new Geo(), T = o.max, X = t => 7.4 - 15 * t / T, tip = { K: [2.7, -.5], L: [.9, 0], M: [-1.2, .5], N: [-2.8, .8] }, S = o.nodes, col = { K: '#8DB7DE', L: '#BBAADF', M: '#E5B7A4', N: '#CBD3DC' }, yK = (tip.K[0] + tip.L[0]) / 2, yM = (yK + tip.M[0]) / 2, yN = S.N ? (yM + tip.N[0]) / 2 : yM, P = {}, r = .3;
  const br = (a, b, c, id, k) => { const m = 1.0, q = [a, [mix(a[0], b[0], .0) + .12, mix(a[1], b[1], .55), mix(a[2], b[2], .5)], [Math.min(b[0], a[0] + m), b[1], b[2]], b], pts = spline(q, 16); const t = g.tube(pts, r, { c, m: [id, T_P, 0, 0], seg: 20, sub: 1, raw: true }); if (k) for (let i = 0; i < k; i++) { const x = a[0] + (i + .5) / k * (b[0] - a[0]); let j = 0; while (j < pts.length - 2 && (pts[j + 1][0] < x || j < 20)) j++; const p = lerp3(pts[j], pts[j + 1], clamp((x - pts[j][0]) / (pts[j + 1][0] - pts[j][0] || 1))), B = frameZ(sub(pts[j + 1], pts[j])); g.tube(Array.from({ length: 22 }, (_, w) => { const a = w / 22 * TAU; return add(p, add(mul(B[0], Math.cos(a) * r * 1.08), mul(B[1], Math.sin(a) * r * 1.08))); }), .055, { c: '#C8432F', m: [7, T_P, 0, 0], seg: 7, sub: 2, closed: true }); } };
  const nK = [X(S.K), yK, -.25], nM = [X(S.M), yM, 0], nN = S.N ? [X(S.N), yN, .2] : null, R = o.rings || {}; br(nK, [X(0), ...tip.K], col.K, 3, R.K); br(nK, [X(0), ...tip.L], col.L, 4, R.L); if (o.M !== 0) { br(nM, nK, '#C4D3E3', 2, R.S); br(nM, [X(0), ...tip.M], col.M, 5, R.M); } if (nN) { br(nN, nM, '#DCCFB6', 1); br(nN, [X(0), ...tip.N], col.N, 6); }
  const root = nN || (o.M !== 0 ? nM : nK); g.tube([add(root, [-1.1, 0, 0]), add(root, [.1, 0, 0])], r, { c: '#DCCFB6', m: [1, T_P, 0, 0], seg: 20, sub: 2 }); [nK, o.M !== 0 && nM, nN].filter(Boolean).forEach(p => g.ball(p, r * 1.12, '#F4F1EA', P0(8), { lv: 3 }));
  const y0 = S.N ? -4.1 : o.M === 0 ? -1.1 : -2.7; g.tube([[X(T) - .2, y0, .8], [X(0) + .2, y0, .8]], .05, { c: '#7C8DA3', m: [15, T_P, 0, 0], seg: 10, sub: 2 }); for (let t = 0; t <= T; t += o.step || 1) g.tube([[X(t), y0 - .16, .8], [X(t), y0 + .16, .8]], .035, { c: '#7C8DA3', m: [15, T_P, 0, 0], seg: 8, sub: 1 });
  (o.bars || []).forEach(([a, b, c], i) => { const y = y0 - 1.7 - i * 1.15; g.tube([[X(b), y, .8], [X(a), y, .8]], .2, { c, m: [9, T_P, 0, 0], seg: 18, sub: 3 }); for (const t of [a, b]) g.tube([[X(t), y - .3, .8], [X(t), y + .3, .8]], .05, { c: mixc(c, '#15202B', .35), m: [9, T_P, 0, 0], seg: 8, sub: 1 }); P['bar' + i] = [X((a + b) / 2), y, 1]; });
  Object.assign(P, { K: [X(0), ...tip.K], L: [X(0), ...tip.L], M: [X(0), ...tip.M], nK, nM, ax: [X(T / 2), y0, .8], x: X, y0, bK: [X(S.K * .5), tip.K[0], tip.K[1]], bL: [X(S.K * .5), tip.L[0], tip.L[1]] }); const lo = y0 - .9 - (o.bars ? o.bars.length * 1.15 + .35 : 0), hi = 3.3; return world0('clock', g, [], { t: [0, (lo + hi) / 2, 0], yaw: -.12, pitch: .1 }, [8.4, (hi - lo) / 2 + .2], { sp: 1, P });
}
/* бактерии или вирусы: два наблюдения по 10 частиц (соотношения условны, как в схеме шага) */
function buildMicrobes(o) {
  const g = new Geo(), R = rng(9), A = '#8FA6C4', B = P_V, two = o.two !== false, dish = (cx, bad, id) => { g.grid(80, 14, (u, v) => { const t = u * TAU, q = v < .55 ? v / .55 : 1, r = 3.0 * q + (v > .55 ? .1 * Math.sin((v - .55) / .45 * Math.PI) : 0), y = v < .55 ? 0 : (v - .55) / .45 * .62; return [cx + r * Math.cos(t), y, r * Math.sin(t)]; }, { c: o.virus ? '#E3E8EF' : '#EADFC6', m: [id, T_P, 0, 0], wrap: true, flip: true });
    for (let i = 0; i < 10; i++) { const x = cx + ((i % 5) - 2) * 1.02 + .14 * (R() - .5), z = (i < 5 ? -.92 : .92) + .2 * (R() - .5), c = bad.includes(i) ? B : A, a = (R() - .5) * .9; g.at(mat([x, .42, z], rotB(0, a, 0)), () => { if (o.virus) { g.ball([0, .02, 0], .3, c, P0(10, 60), { lv: 3, amp: .04 }); for (let k = 0; k < 26; k++) { const d = fib(26, k); g.tube([mul(d, .28), mul(d, .4)], .022, { c: mixc(c, '#15202B', .15), m: P0(10), seg: 5, sub: 1 }); g.ball(mul(d, .43), .05, bad.includes(i) ? '#F2C230' : '#C9553F', P0(10), { lv: 1 }); } }
      else { g.tube([[-.32, 0, 0], [0, 0, .02], [.32, 0, 0]], .2, { c, m: [10, T_L, 90, 0], seg: 18, sub: 10, rf: u => { const e = Math.min(u, 1 - u) * 3.2; return e < 1 ? Math.sqrt(Math.max(.02, 1 - (1 - e) * (1 - e))) : 1; } }); for (let k = 0; k < 3; k++) { const s = k === 1 ? 1 : -1; g.tube(Array.from({ length: 9 }, (_, j) => [s * (.42 + j * .055), .05 * Math.sin(j * 1.5 + k), .05 * Math.cos(j * 1.5) + (k - 1) * .06]), .012, { c: mixc(c, '#FFFFFF', .2), m: P0(10), seg: 5, sub: 3 }); } if (bad.includes(i)) for (let k = 0; k < 5; k++) g.ball([(k - 2) * .13, .18, .06], .05, '#F2C230', P0(10), { lv: 2 }); } }); } };
  dish(two ? -3.5 : 0, o.a, 1); if (two) dish(3.5, o.b, 2); return world0('microbes', g, [], { t: [0, 0, 0], yaw: -.1, pitch: .7 }, [two ? 6.9 : 3.5, 2.9], { sp: 1, P: { a: [-3.5, 1.1, 0], b: [3.5, 1.1, 0], ab: [0, 1, 0] } });
}
/* опухоль: 1000 клеток; k — число клеток устойчивого субклона, растущего из одной области */
function buildTumour(o) {
  const g = new Geo(), N = 1000, R = rng(5), inst = [], q = [], h = .46;
  /* плотная укладка клеток, немного сбитая: 1000 ближайших к центру */
  for (let a = -9; a <= 9; a++) for (let b = -10; b <= 10; b++) for (let c = -9; c <= 9; c++) { const k = ((a % 2) + 2) % 2, j = ((b % 2) + 2) % 2; q.push([(c + j * .5 + k * .5) * h + (R() - .5) * .15, a * h * .816 + (R() - .5) * .15, (b * .866 + k * .289) * h + (R() - .5) * .15]); }
  const pts = q.map(p => [len([p[0] / 1.1, p[1], p[2]]) * (1 + .05 * n3(p[0] * .8, p[1] * .8, p[2] * .8)), p]).sort((x, y) => x[0] - y[0]).slice(0, N).map(x => x[1]), c0 = [2.1, .9, 1.05], ord = pts.map((p, i) => [len(sub(p, c0)) + .35 * R(), i]).sort((a, b) => a[0] - b[0]), res = new Uint8Array(N); ord.slice(0, o.k).forEach(([, i]) => { res[i] = 1; });
  pts.forEach((p, i) => { const c = res[i] ? mixc(P_V, '#B79AE0', R() * .35) : mixc('#8AA0BC', '#B9C6D6', R() * .6); inst.push([p[0], p[1], p[2], .262, c, res[i] ? 11 : 10, T_P, 0]); }); g.ball([0, 0, 0], .01, '#FFFFFF', P0(1), { lv: 1 });
  return world0('tumour', g, inst, { t: [0, 0, 0], yaw: .35, pitch: .22 }, [3.1, 2.9], { sp: 1, lv: 2, R: 6, P: { a: c0, b: [-1.9, -.2, 1.5] } });
}
/* клетка: копии мтДНК двух вариантов в сети митохондрий (14 копий, 4 — другого варианта, как в схеме шага) */
function buildMt() {
  const g = new Geo(), M = {}; g.shell({ r: [5.6, 3.4, 3.1], n: 2.4, dir: norm([.05, .2, 1]), th: ph => 1.2 + .03 * Math.sin(3 * ph), t: .2, co: '#8FB3D9', ci: '#D7E4F2', id: 1, lip: 52, seg: [110, 50], rimc: '#6F9ACB' }); g.ball([-.2, .1, -.9], 1.25, '#9AA8D6', [2, T_L, 60, 0], { lv: 4 });
  /* 14 копий в шести митохондриях: два ряда по 2 + 3 + 2 */
  const bad = [1, 5, 9, 12]; let k = 0; [1.55, -1.55].forEach((y, j) => [[-3.05, 2], [0, 3], [3.05, 2]].forEach(([x0, n], q) => { const w = n * .62, yy = y * (q === 1 ? 1.12 : .8), z = q === 1 ? .7 : .45, t = (q - 1) * (j ? 1 : -1) * .16;
    g.at(mat([x0, yy, z], rotB(0, 0, t), .92), () => { g.tube([[-w - .1, 0, 0], [0, .06, 0], [w + .1, 0, 0]], .56, { c: '#E08F74', m: [3, T_L, 60, 0], seg: 22, sub: 14, rf: u => { const e = Math.min(u, 1 - u) * (n > 2 ? 4.4 : 3.2); return (e < 1 ? Math.sqrt(Math.max(.03, 1 - (1 - e) * (1 - e))) : 1) * (1 + .03 * Math.sin(u * 26)); } });
      for (let i = 0; i < n; i++, k++) { const b = bad.includes(k), c = [(i - (n - 1) / 2) * 1.08, .02, .62], P = Array.from({ length: 24 }, (_, q) => { const a = q / 24 * TAU; return [c[0] + .3 * Math.cos(a), c[1] + .3 * Math.sin(a), c[2] + .035 * Math.sin(3 * a)]; }); P.push(P[0]); Parts.dna(g, P, b ? 12 : 11, { r: .055, w: .02, pitch: .3, sub: 4, cA: b ? '#C8432F' : '#1F7A57', cB: b ? '#F2B0A3' : '#8FD0B4' }); if (k === 5 || k === 2) M[b ? 'b' : 'a'] = g.pt([c[0], c[1], c[2]], g.M); } }); }));
  return world0('mt', g, [], { t: [0, 0, 0], yaw: -.05, pitch: .12 }, [5.9, 3.7], { R: 8, P: M });
}
/* основатели: 100 копий (одна — редкий вариант) и пять особей-основателей с десятью копиями, как в схеме шага */
function buildFounder() {
  const g = new Geo(), inst = [], L = [-3.7, 0, 0], M = [4.1, 0, 0]; plate(g, L, 2.35, 2.35, '#D7DFE8', 1, .5); plate(g, M, 2.7, .75, '#E4DCCF', 2, .5);
  for (let i = 0; i < 100; i++) inst.push([L[0] + (i % 10 - 4.5) * .4, .17, ((i / 10 | 0) - 4.5) * .4, .165, i === 57 ? P_a : P_A, 10, T_P, 0]);
  for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) inst.push([M[0] + (i - 2) * .98 + (k - .5) * .4, .24, 0, .23, i === 2 && k ? P_a : P_A, 10, T_P, 0]);
  const pt = spline([[-1.2, .35, 0], [-.4, .95, 0], [.4, .95, 0], [1.1, .4, 0]], 14); g.tube(pt, .07, { c: '#5C7189', m: [6, T_P, 0, 0], seg: 12, sub: 1, raw: true }); g.tube([[1.0, .5, 0], [1.3, .16, 0]], .2, { c: '#5C7189', m: [6, T_P, 0, 0], seg: 16, sub: 6, rf: u => Math.max(.02, 1 - u) });
  return world0('founder', g, inst, { t: [.3, 0, 0], yaw: -.16, pitch: .66 }, [7.2, 2.9], { sp: 1, P: { a: [L[0] + 1, .34, .2], b: [M[0] + .2, .48, 0], ar: [0, 1, 0] } });
}
const cross3 = (g, p, id, k = .34) => { for (const s of [-1, 1]) g.tube([[p[0] - k, p[1] - s * k, p[2] + .34], [p[0] + k, p[1] + s * k, p[2] + .34]], .075, { c: '#C8352B', m: [id, T_P, 0, 0], seg: 10, sub: 3 }); };
/* дупликация и потеря: две копии гена проходят одни и те же разделения видов; часть копий утрачена */
function buildDup() {
  const g = new Geo(), r = .24, A = '#7FB3C9', B = '#C2A5DD', G = '#CDD4DC', tips = [3.05, 1.95, .8, -.8, -1.95, -3.05], X1 = -5.4, X2 = -1.6, X3 = 2, XT = 7, P = {};
  const br = (a, b, c, cut) => { const q = spline([a, [a[0] + .1, mix(a[1], b[1], .55), 0], [a[0] + .95, b[1], 0], b], 16); if (cut == null) { g.tube(q, r, { c, m: [3, T_P, 0, 0], seg: 18, sub: 1, raw: true }); return; } const j = q.findIndex(z => z[0] > cut && Math.abs(z[1] - b[1]) < .05); g.tube(q.slice(0, j + 1), r, { c, m: [3, T_P, 0, 0], seg: 18, sub: 1, raw: true }); g.tube(q.slice(j), r * .62, { c: G, m: [4, T_P, 0, 0], seg: 14, sub: 1, raw: true }); cross3(g, [cut, b[1], 0], 7); };
  const yA = 1.9, yB = -1.9, kA = [X3, 2.5, 0], kB = [X3, -1.35, 0], D = [X1, 0, 0]; br(D, [X2, yA, 0], A); br(D, [X2, yB, 0], B); br([X2, yA, 0], kA, A); br([X2, yA, 0], [XT, tips[2], 0], A, 2.4); br([X2, yB, 0], kB, B); br([X2, yB, 0], [XT, tips[5], 0], B); br(kA, [XT, tips[0], 0], A); br(kA, [XT, tips[1], 0], A, 4.6); br(kB, [XT, tips[3], 0], B, 4.6); br(kB, [XT, tips[4], 0], B);
  g.tube([[X1 - 1.4, 0, 0], [X1, 0, 0]], r, { c: '#DCCFB6', m: [1, T_P, 0, 0], seg: 18, sub: 2 }); [[X2, yA, 0], [X2, yB, 0], kA, kB].forEach(p => g.ball(p, r * 1.35, '#F4F1EA', P0(8), { lv: 3 })); const k = .36; g.tube([[X1 - k, 0, 0], [X1 + k, 0, 0]], k * 1.35, { c: '#3E4D61', m: [9, T_P, 0, 0], seg: 4, sub: 3 });
  tips.forEach((y, i) => { P['t' + i] = [XT, y, 0]; }); P.d = [X1, .45, .2]; P.x1 = [2.4, tips[2], .4]; return world0('dup', g, [], { t: [0, 0, 0], yaw: -.12, pitch: .08 }, [8.1, 3.7], { sp: 1, P });
}
/* горизонтальный перенос: дерево видов и дуга переноса от ветви М к ветви Л */
function buildHgt() {
  const S = buildClock({ max: 13, nodes: { K: 6, M: 12 } }), g = S.geo, X = S.P.x, a = [X(2.6), -1.2, .85], b = [X(2.2), .9, .42], pt = spline([a, [X(2.7), -.75, 1.75], [X(2.4), .1, 1.85], [X(2.25), .62, 1.1]], 16);
  g.tube(pt, .085, { c: '#A8781F', m: [11, T_P, 0, 0], seg: 12, sub: 1, raw: true }); g.tube([pt[pt.length - 1], b], .24, { c: '#A8781F', m: [11, T_P, 0, 0], seg: 16, sub: 6, rf: u => Math.max(.02, 1 - u) }); g.ball(a, .15, '#A8781F', P0(11), { lv: 3 });
  S.key = 'hgt'; S.P.tr = [X(2.55), -.2, 1.9]; S.P.don = [X(2.6), -1.2, 1]; S.home.t = [0, .5, 0]; S.fit = [8.4, 3.1]; return S;
}
/* отбор и гаплотип: восемь хромосом в прошлом и сейчас, вариант с протяжённым соседним участком — как в схеме шага */
function buildHap() {
  const g = new Geo(), W = 5.6, past = [0, 0, 1, 0, 0, 1, 0, 0], now = [1, 1, 1, 0, 1, 1, 0, 1], sap = '#AFBDCC', C = ['#7FA9D6', '#E2B06A', '#7FC09B'];
  const row = (x0, y, hit, i) => { const tb = (u, v, c, r, id) => g.tube(Array.from({ length: id === 1 ? 90 : 3 }, (_, q, n = id === 1 ? 89 : 2) => [x0 + mix(u, v, q / n) * W, y, 0]), r, { c, m: [id, T_P, 0, 0], seg: 18, sub: 1, raw: true, rf: id === 1 ? q => { const e = Math.min(q, 1 - q) * W / .2; return e < 1 ? Math.sqrt(Math.max(.03, 1 - (1 - e) * (1 - e))) : 1; } : null }); tb(0, 1, sap, .2, 1); if (hit) { tb(.2, .8, '#B79BE0', .222, 2); g.ball([x0 + .5 * W, y, .06], .27, P_V, P0(3), { lv: 3 }); } else [0, 1, 2].forEach(k => { const u = .08 + .3 * k + .06 * ((i * 7 + k * 3) % 4) / 2; tb(u, u + .11, C[(i + k) % 3], .215, 4); }); };
  past.forEach((h, i) => row(-6.7, 2.62 - i * .75, h, i)); now.forEach((h, i) => row(1.1, 2.62 - i * .75, h, i)); g.tube([[-.75, 0, 0], [.2, 0, 0]], .06, { c: '#5C7189', m: [6, T_P, 0, 0], seg: 10, sub: 3 }); g.tube([[.15, 0, 0], [.62, 0, 0]], .2, { c: '#5C7189', m: [6, T_P, 0, 0], seg: 16, sub: 6, rf: u => Math.max(.02, 1 - u) });
  return world0('hap', g, [], { t: [0, .1, 0], yaw: -.12, pitch: .12 }, [7.5, 3.5], { sp: 1, P: { a: [-3.9, 2.85, 0], b: [3.9, 2.85, 0], v: [3.9, 2.62 - 7 * .75, .3], s: [1.1 + .8 * W, 2.62 - 5 * .75, .2] } });
}
/* формы отбора: столбики бусин — признак после отбора, серая линия — до отбора (качественно) */
function buildForms() {
  const g = new Geo(), inst = [], N = 15, G = (x, m, s) => Math.exp(-(x - m) * (x - m) / 2 / s / s), F = [x => G(x, .22, .2), x => G(x, 0, .115), x => Math.max(G(x, -.48, .13), G(x, .48, .13))], col = [P_A, '#2E8B7A', P_V], P = { m: [] };
  F.forEach((f, j) => { const c = (j - 1) * 5.6; plate(g, [c, -.14, 0], 2.35, .5, '#D7DFE8', j + 1, .4); for (let i = 0; i < N; i++) { const x = (i - 7) / 7, h = Math.round(f(x) * 11); for (let k = 0; k < h; k++) inst.push([c + x * 2.05, .2 + k * .29, 0, .142, col[j], 10, T_P, 0]); } g.tube(Array.from({ length: 60 }, (_, i) => { const x = -1.05 + 2.1 * i / 59; return [c + x * 2.05, .08 + G(x, 0, .27) * 11 * .29 * .82, .34]; }), .035, { c: '#5C7189', m: [5, T_P, 0, 0], seg: 8, sub: 1 }); P.m.push([c, 0, .6]); });
  P.pre = [-5.6 - .75, 1.55, .36]; return world0('forms', g, inst, { t: [0, 1.25, 0], yaw: -.1, pitch: .14 }, [8.5, 2.5], { sp: 1, P });
}
/* несовместимость Добжанского–Мёллера: пути генотипов в популяциях и гибрид; особь — копии A/a сверху, B/b снизу */
function buildDM(m) {
  const g = new Geo(), inst = [], P = { g: [] }, C = { a: P_a, A: P_A, b: P_a, B: P_V }, z0 = .3;
  const one = (x, y, s, bad, k = 1) => { [...s].forEach((c, i) => inst.push([x + (i % 2 ? .27 : -.27) * k, y + (i < 2 ? .27 : -.27) * k, z0, .265 * k, C[c], 10, T_P, 0])); g.tube(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU; return [x + .74 * k * Math.cos(a), y + .74 * k * Math.sin(a), z0]; }), bad ? .075 : .03, { c: bad ? '#C8352B' : '#9FB0C3', m: [bad ? 7 : 5, T_P, 0, 0], seg: 10, sub: 1, closed: true }); P.g.push([s, [x, y - .8 * k, z0]]); };
  const arr = (a, b) => { const e = lerp3(a, b, .72); g.tube([a, e], .045, { c: '#5C7189', m: [6, T_P, 0, 0], seg: 10, sub: 3 }); g.tube([e, b], .15, { c: '#5C7189', m: [6, T_P, 0, 0], seg: 14, sub: 6, rf: u => Math.max(.02, 1 - u) }); };
  const board = (x, y, a, b, c, id) => g.grid(72, 10, (u, v) => { const t = u * TAU, X = Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), .35) * a, Y = Math.sign(Math.sin(t)) * Math.pow(Math.abs(Math.sin(t)), .35) * b, k = v < .8 ? v / .8 : 1; return [x + X * k, y + Y * k, v < .8 ? -.2 : -.2 - (v - .8) * 1.4]; }, { c, m: [id, T_P, 0, 0], wrap: true });
  if (m === 1) { board(0, 0, 7.1, 1.75, '#D7E3EF', 1); const L = ['aabb', 'Aabb', 'AAbb', 'AABb', 'AABB']; L.forEach((s, i) => { one(-5.4 + i * 2.7, .2, s, i > 2); if (i) arr([-5.4 + i * 2.7 - 1.75, .2, z0], [-5.4 + i * 2.7 - .92, .2, z0]); }); P.p1 = [-5.4, 1.4, .1]; P.bad = [4.05, 1.1, .3]; return world0('dm1', g, inst, { t: [0, .1, 0], yaw: -.12, pitch: .1 }, [7.7, 2.7], { sp: 1, P }); }
  board(-2.2, 1.75, 4.5, 1.5, '#D7E3EF', 1); board(-2.2, -1.75, 4.5, 1.5, '#E9E0D2', 2); [['aabb', 'Aabb', 'AAbb'], ['aabb', 'aaBb', 'aaBB']].forEach((r, j) => r.forEach((s, i) => { const x = -5 + i * 2.8, y = (j ? -1 : 1) * 1.75 + .2; one(x, y, s); if (i) arr([x - 1.85, y, z0], [x - .92, y, z0]); }));
  arr([2.55, 1.5, .2], [4.15, .75, .3]); arr([2.55, -1.3, .2], [4.15, -.4, .3]); one(5.5, .2, 'AaBb', m !== 3, 1.35); P.p1 = [-5, 2.75, .1]; P.p2 = [-5, -3.05, .1]; P.h = [5.5, 1.25, .3]; return world0('dm' + m, g, inst, { t: [0, 0, 0], yaw: -.12, pitch: .1 }, [7.4, 3.6], { sp: 1, P });
}
/* дерево клонов опухоли: ветви — происхождение, группы клеток — клоны */
function buildClones() {
  const g = new Geo(), inst = [], R = rng(9), c = [[-5, 0, 0], [0, 1.7, -.2], [0, -1.9, .3], [5, 3, -.3], [5, .2, .4]], P = { c: [] };
  [[0, 1], [0, 2], [1, 3], [1, 4]].forEach(([a, b]) => g.tube(spline([c[a], [mix(c[a][0], c[b][0], .4), mix(c[a][1], c[b][1], .25), 0], [mix(c[a][0], c[b][0], .7), mix(c[a][1], c[b][1], .85), 0], c[b]], 16), .1, { c: '#7C8DA3', m: [6, T_P, 0, 0], seg: 12, sub: 1, raw: true }));
  c.forEach((o, i) => { const n = i ? 34 : 46, r = Math.cbrt(n) * .235; for (let k = 0; k < n; k++) { const y = 1 - 2 * (k + .5) / n, t = k * 2.39996, q = Math.sqrt(1 - y * y), d = r * (k % 3 ? 1 : .55); inst.push([o[0] + d * q * Math.cos(t), o[1] + d * y, o[2] + d * q * Math.sin(t), .27, i === 4 ? mixc(P_V, '#B79AE0', R() * .35) : i ? mixc('#8AA0BC', '#B9C6D6', R() * .6) : mixc('#A9B2BC', '#C9CFD6', R() * .6), 10, T_P, 0]); } P.c.push([o[0], o[1] + (i === 2 || i === 4 ? -1 : 1) * (r + .15), o[2] + .2]); });
  return world0('clones', g, inst, { t: [0, .5, 0], yaw: -.16, pitch: .1 }, [6.8, 3.6], { sp: 1, lv: 2, P });
}
/* История линии · какое место сцены соответствует выбору на странице: шаг схемы → сцена, камера, подписи, условные обозначения.
   Определения, вопросы и числа берутся со страницы (H3) или из расчётов тех же моделей; подписи сцены только называют показанное. */
const SC = {
  line: () => buildLine({ mode: 1, flow: true, ev: 1, tr: ['KL', 'LM', 'net'], seed: 415 }),
  lineN: () => buildLine({ mode: 1, tr: ['KL', 'LM'], seed: 156 }),
  ils0: () => buildLine({ mode: 0, tr: ['LM'], seed: 3 }), ils1: () => world('lineN'), ils2: () => buildLine({ mode: 2, tr: ['KL'], seed: 1 }), ils3: () => buildLine({ mode: 3, tr: ['LM'], seed: 1 }),
  orig: () => { const S = buildOrigin(); S.inst = null; return S; },
  mt: () => buildMt(), amr: () => buildMicrobes({ a: [3, 8], b: [1, 2, 5, 7, 9] }), virus: () => buildMicrobes({ virus: 1, a: [3, 8], b: [1, 2, 5, 7, 9] }),
  shared: () => buildIsles({ a: 78, b: 12, col: [P_V, P_G] }), dm: () => buildIsles({ a: 100, b: 0 }), pair: () => buildClock({ max: 12, M: 0, nodes: { K: 7.5, M: 12 }, bars: [[5, 6, '#2C7FB8'], [8, 10, '#C99A2E']] })
};
[10, 100, 1000].forEach((N, i) => { SC['river' + N] = () => buildRiver({ N, traj: wfRun(N, .5, 100, 1000 * (i + 1) + 1) }); });
SC.riverB = () => buildRiver({ sizes: BOT, traj: wfRun(0, .5, 100, 4001, BOT) });
const F_GENO = [[98, 84, 18], [102, 76, 22], [108, 63, 29], [119, 42, 39]]; F_GENO.forEach((c, i) => { SC['geno' + i] = () => buildGeno({ gr: [c] }); }); SC.genoC = () => buildGeno({ gr: [[108, 64, 28]] }); [[36, 48, 16, 36, 48, 16], [49, 42, 9, 25, 50, 25], [64, 32, 4, 16, 48, 36], [81, 18, 1, 9, 42, 49]].forEach((c, i) => { SC['wah' + i] = () => buildGeno({ gr: [c.slice(0, 3), c.slice(3)], w: 10 }); }); SC.genoP = () => buildGeno({ gr: [[64, 32, 4], [16, 48, 36]], w: 10 });
const SEX = [[250, 250, 500], [20, 480, 77], [5, 495, 20], [1, 499, 4]]; SEX.forEach(([m, f, n], i) => { SC['sexN' + i] = () => buildCrowd({ w: 50, h: 10, n: [[m, '#3E5C7A'], [f, '#C9B27C']] }); SC['sexE' + i] = () => buildCrowd({ w: 50, h: 10, n: [[n, '#2B82C9']] }); });
[0, .01, .1].forEach((m, i) => { SC['isle' + i] = () => buildIsles({ a: Math.round(100 * migRun(m)[60]), b: 10, m }); }); [0, .01, .1].forEach((m, i) => { SC['par' + i] = () => { const p = migRun(m, 500)[500]; return buildIsles({ a: Math.round(100 * p), b: 10, m }); }; });
SC.founder = () => buildFounder(); SC.dup = () => buildDup(); SC.hgt = () => buildHgt(); SC.hap = () => buildHap(); SC.forms = () => buildForms();
[0, 1, 2, 3].forEach(m => { SC['dm' + m] = () => m === 3 || m === 1 ? buildDM(m) : m ? world('dm0') : buildDM(0); }); SC.clones = () => buildClones(); SC.fx0 = () => buildCols({ v: [[.5, P_G], [.5, P_A]] }); SC.fx1 = () => buildCols({ v: [[.2, P_G], [.2, P_A]] });
SC.nn0 = () => buildCols({ v: [[1, P_G], [.9, P_A]] }); SC.nn1 = () => buildCols({ v: [[1, P_G], [4e-8, P_A]] }); SC.nn2 = () => buildCols({ v: [[1, P_G], [.9, P_A], [4e-8, P_A]] });
SC.w0 = () => buildCols({ v: [[1, P_A], [1, '#7E93A0'], [.6, P_a]] }); SC.w1 = () => buildCols({ v: [[1, P_A], [1, '#7E93A0'], [1, P_a]] });
[1, 100, 500, 2000].forEach(t => { SC['chr' + t] = () => buildChrom({ t }); });
SC.acc = () => buildClock({ max: 7, M: 0, nodes: { K: 6, M: 7 }, rings: { K: 6, L: 6 } }); SC.clk0 = () => buildClock({ max: 13, nodes: { K: 6, M: 12 }, rings: { K: 6, L: 6, S: 6, M: 12 } }); SC.clk1 = () => buildClock({ max: 13, nodes: { K: 6, M: 12 }, rings: { K: 6, L: 12, S: 6, M: 12 } });
SC.cal = () => buildClock({ max: 18, step: 5, nodes: { K: 6, M: 12, N: 16 } }); SC.calB = () => buildClock({ max: 18, step: 5, nodes: { K: 6, M: 12, N: 16 }, bars: [[14, 18, '#3E9C78'], [5.25, 6.75, '#2C7FB8']] });
[10, 481, 988].forEach((k, i) => { SC['tum' + i] = () => buildTumour({ k }); }); [[21, 0], [61, 1]].forEach(([k, h], i) => { SC['pop' + i] = () => buildCrowd({ w: 40, h: 25, n: [[h, '#4A2A86'], [k, '#A583DB'], [1000 - k - h, '#C3CDD9']] }); });

const N_SCH = 'Схема: число копий и поколений условное.', N_GEN = 'Нить — история одного участка от трёх современных копий к общему предку. ' + N_SCH, N_40 = 'На сцене 40 копий из 2000; частоты — расчёт модели семинара 13, повтор 1.', N_20 = 'На сцене все 20 копий; частоты — расчёт модели семинара 13, повтор 1.';
const LG = { base: [H_COL.base, 'исходный вариант'], nK: [H_COL.K, 'новый вариант в линии К'], nM: [H_COL.M, 'новый вариант в линии М'], nL: [H_COL.L, 'новый вариант в линии Л'], A: [P_A, 'аллель A'], a: [P_a, 'аллель a'] };
const tg = (t, p, dx = 0, dy = -34, act) => ({ t, p, dx, dy, act });
const lineCam = (S, up = 0) => ({ t: [(S.X[0] + S.X[3]) / 2 + .55, -.8 + up, 0], fit: [(S.X[3] - S.X[0]) / 2 + 1.7, 6.5], yaw: -.16, pitch: .1 });
const tips = (S, act) => ['K', 'L', 'M'].map((k, i) => tg('линия ' + 'КЛМ'[i], [S.X[3] - .5, S.y['y' + k] + .75, S.P[k][2]], 6, -22, act && act(0)));
const TH_ALL = [11, 12, 13, 14], EV = [22, 23, 24, 25], hideL = (...show) => TH_ALL.concat(EV, 21).filter(i => !show.includes(i));
const ev2 = (S, k, a, b) => S.tr[k] ? [tg('слияние копий ' + a, S.tr[k].ev[0], 0, 52), tg(b || 'общий предок всех трёх копий', S.tr[k].ev[1], -30, -58)] : [];
/* сводный рисунок: выбор элементов — нажатием на сцену или на подпись */
const P_MAIN = { w: 'line', cap: 'Три линии: К, Л, М', hide: hideL(), hot: true, cam: S => lineCam(S), tags: (S, act) => [...tips(S, act), tg('обмен генами', S.P.br, -92, 6, act(2)), tg('интервал находок', S.P.fi, 0, 34, act(4)), tg('прошлое', S.P.old, 24, 26), tg('настоящее', S.P.now, -20, 26)], leg: [LG.base, LG.nK, LG.nM], note: 'Бусина — копия гена, столбец — поколение. ' + N_SCH };
const river = (a, b, ta, tb, note) => ({ w: a, alt: b, caps: [ta, tb], leg: [LG.A, LG.a], note: 'Слева направо — 100 поколений. ' + note });
const P_K = { w: 'line', cap: 'Последние поколения линии К', hide: hideL(), cam: S => ({ t: add(S.P.Kt, [.55, 0, .1]), fit: [2.55, 1.15], yaw: -.28, pitch: .12 }), leg: [LG.base, LG.nK], note: 'Столбец — поколение, тонкие линии ведут от копии-родителя к копиям-потомкам. ' + N_SCH };
const P_FIX = { w: 'line', cap: 'Линия М: от одной копии до всех', hide: hideL().concat(6, 8), flow: { net: 0 }, cam: S => ({ t: [mix(S.P.mM[0], S.P.mM[0] + 5, .5), S.y.yM, 1], fit: [3.6, 1.4], yaw: -.2, pitch: .1 }), tags: S => [tg('новый вариант в одной копии', S.P.mM, -10, -64), tg('вариант у всех копий', S.pos('M', S.m.G + 12, 10), 20, -84)], leg: [LG.base, LG.nM], note: N_SCH };
const P_LOST = { w: 'lineN', cap: 'Линия Л: новый вариант утрачен', hide: hideL(), cam: S => ({ t: add(S.P.mL, [.75, .1, .1]), fit: [2.3, 1.1], yaw: -.25, pitch: .12 }), tags: S => [tg('новый вариант в одной копии', S.P.mL, -30, -70)], leg: [LG.base, LG.nL], note: 'Новый нейтральный вариант чаще утрачивается. ' + N_SCH };
const P_EVT = { w: 'line', cap: 'Мутационное событие', hide: hideL(21), cam: S => ({ t: lerp3(...S.dna0, .5), fit: [1.75, 1.5], yaw: -.2, pitch: .06, ap: .5 }), tags: S => [tg('ДНК копии-родителя', S.dna0[0], 40, -46), tg('изменение в одной молекуле ДНК', S.dna0[1], 30, 46)], leg: [LG.base, LG.nK], note: 'Кольцо отмечает одно и то же место участка до и после изменения. ' + N_SCH };
const P_SEQ = { w: 'line', cap: 'Один участок ДНК в двух копиях', hide: hideL(), cam: S => ({ t: add(lerp3(S.seq[0].p, S.seq[1].p, .5), [-.2, 0, 0]), fit: [.95, .52], yaw: -.22, pitch: .08, ap: .5 }), tags: S => S.seq.map((q, i) => tg(q.v ? 'копия с новым вариантом' : 'копия с исходным вариантом', q.p, 20, i ? -50 : 50)), leg: [LG.base, LG.nK], note: 'Кольцо отмечает единственное различие двух последовательностей. ' + N_SCH };
const P_POLY = Object.assign({}, P_K, { cap: 'Полиморфизм: в линии К два варианта', tags: S => [tg('новый вариант', S.pos('K', 20, 9), -60, -70), tg('исходный вариант', S.pos('K', 22, 17), 30, -46)] });
const P_BR = { w: 'line', cap: 'Обмен генами между линиями М и Л', hide: hideL(), cam: S => ({ t: add(S.P.br, [.2, -.1, .3]), fit: [3.9, 3.1], yaw: -.22, pitch: .1 }), tags: S => [tg('линия Л', S.pos('L', 20, 17), 26, -26), tg('линия М', S.pos('M', S.m.G + 20, 3), 26, 40), tg('перемычка', S.P.br, 96, 0)], leg: [LG.base, LG.nM], note: 'Через перемычку вариант из линии М попадает в линию Л. ' + N_SCH };
const P_KL = { w: 'lineN', cap: 'Дерево видов и генеалогия одного участка', hide: hideL(11).concat(8), cam: S => lineCam(S), tags: S => [...tips(S), ...ev2(S, 'KL', 'К и Л')], leg: [[H_COL.KL, 'генеалогия участка: совпадает с деревом видов']], note: N_GEN };
const P_NET = { w: 'line', cap: 'Генеалогия участка, прошедшего через обмен', hide: hideL(13).concat(8), cam: S => lineCam(S), tags: S => [...tips(S), tg('обмен генами', S.P.br, -92, 6), ...ev2(S, 'net', 'Л и М')], leg: [[H_COL.net, 'генеалогия участка: Л ближе к М']], note: N_GEN };
const P_LM = Object.assign({}, P_NET, { w: 'lineN', cap: 'Генеалогия участка без обмена', hide: hideL(12).concat(8), tags: S => [...tips(S), ...ev2(S, 'LM', 'Л и М')], leg: [[H_COL.LM, 'генеалогия участка: Л ближе к М']] });
const P_BOTH = Object.assign({}, P_NET, { cap: 'Две причины одного и того же дерева участка', hide: hideL(12, 13).concat(8), tags: S => [...tips(S), tg('обмен генами', S.P.br, -92, 6)], leg: [[H_COL.LM, 'неполная сортировка линий'], [H_COL.net, 'интрогрессия']] });
const ils = (i, t) => ({ w: 'ils' + i, cap: t, hide: i === 1 ? [8, 11, ...EV, 21] : [8, ...EV, 21], cam: S => lineCam(S), tags: S => [...tips(S), ...ev2(S, i === 2 ? 'KL' : 'LM', i === 2 ? 'К и Л' : 'Л и М')], leg: [i === 2 ? [H_COL.KL, 'участок с деревом ((К, Л), М)'] : [H_COL.LM, 'участок с деревом ((Л, М), К)']], note: N_GEN });
const P_EV = { w: 'line', cap: 'Источники данных о прошлом', hide: hideL(...EV), cam: S => ({ t: [S.ev[1][0] + 1.3, S.ev[0][1] + 1.75, 1.2], fit: [6.5, 3.1], yaw: -.1, pitch: .1 }), tags: S => ['ископаемые', 'орудия', 'датирование', 'ДНК и белки'].map((t, i) => tg(t, S.ev[i], 0, 26)).concat(tg('интервал находок', S.P.fi, 0, -40)), leg: [], note: 'Предметы на сцене условные.' };
const P_INT = { w: 'line', cap: 'Находки охватывают только часть истории линии', hide: hideL(), cam: S => ({ t: [S.P.fi[0] - .6, S.y.yM - .75, 1], fit: [5.6, 2.5], yaw: -.14, pitch: .08 }), tags: S => [tg('самая ранняя находка', [S.f[0], S.y.yF, 1.5], 10, 46), tg('самая поздняя находка', [S.f[1], S.y.yF, 1.5], 10, 46), tg('линия М', S.pos('M', 20, 18), -40, -44)], leg: [['#D9A63C', 'интервал находок']], note: 'Интервал и предметы на сцене условные.' };
const chr = t => ({ w: 'chr' + t, cap: t === 1 ? 'Пара хромосом гибрида' : t + ' поколений после смешения', tags: S => t === 1 ? [tg('хромосома от одной линии', [-3, 2.2, 0], 0, -30), tg('хромосома от другой линии', [2, .15, 0], 0, 34)] : [tg('увеличено: 2 сМ', [4.4, -1.4, .3], 0, -26), tg(`участок средней длины — ${String(100 / t).replace('.', ',')}\u00a0сМ`, [0, -2.5, .3], 0, 30)], leg: [['#D19A4C', t === 1 ? 'хромосома одной линии' : 'участок архаичного происхождения'], ['#6E8CA8', t === 1 ? 'хромосома другой линии' : 'остальная хромосома']], note: t === 1 ? 'Форма хромосом условная.' : 'Длина участков — в масштабе хромосомы 100 сМ; их доля (2 %) и положение условные.' });
const geno = (i, cap, tags) => ({ w: i, cap, tags, leg: [LG.A, LG.a], note: 'Особь — две копии гена рядом. ' + (i === 'genoP' || /^wah/.test(i) ? 'В каждой группе 100 особей.' : 'На поле 200 особей.') });
const dish = (w, t, one, two) => ({ w, cap: t, tags: S => [tg('первое наблюдение', S.P.a, 0, -70), tg('второе наблюдение', S.P.b, 0, -70)], leg: [['#8FA6C4', one], [P_V, two]], note: 'Соотношения условные, общее число не определено.' });
const tum = (i, p) => ({ w: 'tum' + i, cap: `Терапия, шаг ${i * 10}: доля устойчивого клона ${p}`, leg: [[P_V, 'устойчивый субклон'], ['#8AA0BC', 'чувствительный клон']], note: 'На сцене 1000 клеток; доля — расчёт модели семинара 16, расположение клеток условное.' });
const org = (cap, t, fit, tags, note = 'Формы условные.') => ({ w: 'orig', cap, cam: () => ({ t, fit, yaw: -.04, pitch: .12 }), tags: S => tags.map(([n, k, x, y]) => tg(n, S.C3[k], x || 0, y || -56)), leg: [], note });
const O_PC = org('Протоклетка', [-15.5, -.2, 0], [2.9, 2.3], [['нити РНК внутри мембраны', 'Протоклетка', 40, -66]]), O_LU = org('LUCA: реконструкция', [-4.3, .7, 0], [5.4, 4.2], [['LUCA', 'LUCA (Last Universal Common Ancestor)', -70, -60], ['горизонтальный перенос генов', 'Горизонтальный перенос генов', 40, -50]]), O_AS = org('Мембрана и градиент протонов', [-4.6, -7.9, 0], [4.9, 2.7], [['протоны', 'Электрохимический градиент', -30, -34], ['АТФ-синтаза', 'АТФ-синтаза', 96, 10]]), O_ES = org('Бактерия в клетке архейной линии', [23.6, 0, 0], [4.8, 3.5], [['будущая митохондрия', 'Эндосимбиоз', 40, 74]], 'Реконструкция, формы условные.'), O_GT = org('Гены переходят в геном клетки', [23.2, .1, .2], [3.6, 2.4], [['переход генов', 'Эндосимбиотический перенос гена', 0, -70], ['будущая митохондрия', 'Эндосимбиоз', 30, 66]], 'Реконструкция, формы условные.');
/* деления шкалы — подписи без рамки */
const ticks = (S, w) => (/^cal/.test(w) ? [0, 5, 10, 15] : w === 'acc' ? [0, 2, 4, 6] : w === 'pair' ? [0, 3, 6, 9, 12] : [0, 3, 6, 9, 12]).map(t => ({ k: 'tk', t: String(t), p: [S.P.x(t), S.P.y0, .8], dx: 0, dy: 17 }));
const clk = (w, cap, o = {}) => Object.assign({ w, cap, tags: S => [tg('К', S.P.K, 14, 0), tg('Л', S.P.L, 14, 0)].concat(/^cal/.test(w) ? [tg('М', S.P.M, 14, 0), tg('Н', [S.P.K[0], -2.8, .8], 14, 0)] : /^clk/.test(w) ? [tg('М', S.P.M, 14, 0)] : []).concat(o.noax ? [] : ticks(S, w).concat(Object.assign(tg('млн лет назад', S.P.ax, 0, 46), { min: 44 }))), leg: /^cal/.test(w) || o.nor ? [] : [['#C8432F', 'кольцо — 0,002 замещения на сайт']], note: 'Числа условные, как в схеме шага.' }, o);

/* запасной вариант: для этапа нет отдельной сцены */
const P_FND = { w: 'founder', cap: 'Пять основателей новой популяции', tags: S => [tg('100 копий: одна — копия варианта', S.P.a, 0, -84), tg('5 основателей: 10 копий', S.P.b, 0, -58)], leg: [['#EE8F22', 'редкий вариант'], ['#2B82C9', 'другой вариант']], note: 'Показан случай, когда среди копий основателей одна копия редкого варианта.' };
const P_DUP = { w: 'dup', cap: 'Дупликация гена и утрата копий', tags: S => [...['Ка', 'Ла', 'Ма', 'Кб', 'Лб', 'Мб'].map((t, i) => tg(t, S.P['t' + i], 14, 0)), tg('дупликация', S.P.d, 0, -44)], leg: [['#7FB3C9', 'копия а'], ['#C2A5DD', 'копия б'], ['#C8352B', 'утрата копии']], note: 'Сохранились копии Ка, Лб и Мб. Длина ветвей условна.' };
const P_HGT = { w: 'hgt', cap: 'Горизонтальный перенос гена', hide: [15], tags: S => [tg('К', S.P.K, 14, 0), tg('Л', S.P.L, 14, 0), tg('М', S.P.M, 14, 0), tg('перенос гена', S.P.tr, -96, 0), tg('донор', S.P.don, -10, 44)], leg: [['#A8781F', 'перенос гена от вида М к виду Л']], note: 'Длина ветвей условна.' };
const P_HAP = { w: 'hap', cap: 'Отбор: вариант и связанные с ним аллели', tags: S => [tg('прошлое', S.P.a, 0, -26), tg('сейчас', S.P.b, 0, -26)], leg: [['#7C4DBE', 'вариант'], ['#B79BE0', 'связанные с ним аллели']], note: 'Восемь хромосом до и после увеличения частоты варианта; доли и длина участка условные.' };
const P_FORMS = { w: 'forms', cap: 'Формы отбора признака', tags: S => ['направленный', 'стабилизирующий', 'дизруптивный'].map((t, i) => tg(t, S.P.m[i], 0, 34)), leg: [['#5C7189', 'линия — до отбора'], ['#2E8B7A', 'бусины — после отбора']], note: 'Распределения признака условные.' };
const dmP = m => ({ w: 'dm' + m, cap: m === 1 ? 'Обе замены в одной популяции' : 'Замены в разных популяциях и гибрид', tags: S => S.P.g.map(([t, p]) => ({ k: 'tk', t, p, dx: 0, dy: 20 })).concat(m === 1 ? [tg('популяция 1', S.P.p1, 0, -52), tg('жизнеспособность\u00a00,1', S.P.bad, 0, -62)] : [tg('популяция 1', S.P.p1, 0, -48), tg('популяция 2', S.P.p2, 0, 40), tg('гибрид F₁: жизнеспособность\u00a0' + (m === 3 ? '1' : '0,1'), S.P.h, 0, -64)]), leg: [[P_a, 'исходные аллели a и b'], [P_A, 'новый аллель A'], [P_V, 'новый аллель B']].concat(m === 3 ? [] : [['#C8352B', 'жизнеспособность снижена']]), note: 'Особь — две копии гена A сверху и две копии гена B снизу.' });
const P_NONE = Object.assign({}, P_MAIN, { cap: 'Отдельной сцены для этого шага нет — смотрите схему ниже', tags: S => tips(S), hot: false });
const STEP = {
  '12:rna-world': () => O_PC, '12:replicator': () => O_PC, '12:coupling': () => O_PC, '12:selection': () => O_PC, '12:reconstruction': () => O_LU, '12:luca': () => O_LU, '12:chemiosmosis': () => O_AS, '12:endosymbiosis': () => O_ES, '12:gene-transfer': () => O_GT,
  '13:drift': m => m === 3 ? P_FIX : Object.assign({}, P_K, { tags: S => [tg('копия гена', S.pos('K', 24, 3), 34, 50), tg('поколение', S.pos('K', 19, 19), 0, -44)] }),
  '13:drift-size': m => m === 1 ? river('river1000', 'river100', '1000 особей', '100 особей', 'На сцене 40 копий; частоты — расчёт модели семинара 13, повтор 1.') : river('river1000', 'river10', '1000 особей', '10 особей', 'На верхней сцене 40 копий из 2000, на нижней — все 20; частоты — расчёт модели семинара 13, повтор 1.'),
  '13:census-effective': m => ({ w: 'sexN' + m, alt: 'sexE' + m, caps: [`Размножаются ${SEX[m][0]} и ${SEX[m][1]} особей`, 'Эффективная численность — ' + ['500', '76,8', '19,8', 'около 4'][m]], leg: [['#3E5C7A', 'самцы'], ['#C9B27C', 'самки'], ['#2B82C9', 'эффективная численность']], note: 'Число фигур округлено до целого.' }),
  '13:bottleneck-founder': m => m === 2 ? P_FND : river('river1000', 'riverB', 'Без бутылочного горлышка', 'Бутылочное горлышко: 10 особей на 3 поколения', 'На сцене до 40 копий; частоты — расчёт модели семинара 13, повтор 1.'),
  '13:fixation': m => m === 2 ? P_LOST : m === 3 ? STEP['14:nearly-neutral'](2) : { w: 'fx' + m, cap: 'Вероятность фиксации нейтрального аллеля', tags: S => [tg('частота аллеля: ' + ['0,5', '0,2'][m], S.P.top[0], 0, -24), tg('вероятность фиксации: ' + ['0,5', '0,2'][m], S.P.top[1], 0, -24)], leg: [], note: 'Нейтральная модель: вероятность фиксации равна частоте. Высота стакана — 1.' }, '13:inbreeding': m => geno('geno' + m, 'Коэффициент инбридинга F = ' + ['0', '0,1', '0,25', '0,5'][m]), '13:deficit-causes': m => m === 1 ? geno('genoP', 'Выборка из двух групп') : geno('geno1', 'Дефицит гетерозигот в выборке'), '13:wahlund': m => geno('wah' + m, 'Частота аллеля A в двух группах: ' + ['0,6 и 0,6', '0,7 и 0,5', '0,8 и 0,4', '0,9 и 0,3'][m], S => [tg('группа 1', S.P.a, 0, -96), tg('группа 2', S.P.b, 0, -96)]),
  '13:selection-fitness': m => m === 3 ? P_FORMS : { w: m === 1 ? 'w1' : 'w0', cap: ['Выживание', 'Размножение', 'Вклад в следующее поколение'][m], tags: S => S.P.top.map((p, i) => tg(['AA: 1', 'Aa: 1', m === 1 ? 'aa: 1' : 'aa: 0,6'][i], p, 0, -20)), leg: [], note: 'Значения условные, как в схеме шага.' }, '13:polymorphism': () => P_POLY,
  '14:four-concepts': m => [P_EVT, P_SEQ, P_POLY, P_FIX][m], '14:mutation-rate': m => m === 2 ? clk('acc', 'Различия накапливаются в обеих линиях') : P_EVT, '14:neutral-theory': () => P_FIX,
  '14:nearly-neutral': m => ({ w: 'nn' + m, cap: 'Вероятность фиксации относительно нейтрального варианта', tags: S => S.P.top.map((p, i) => tg(['нейтральный: 1', 'N = 100: 0,90', 'N = 10 000: 4·10⁻⁸'][m === 1 && i ? 2 : i], p, 0, -20)), leg: [[P_G, 'нейтральный вариант'], [P_A, 'слабовредный вариант']], note: 'Расчёт модели семинара 14 при s = −0,001. Высота стакана — 1.' }),
  '14:accumulation': () => clk('acc', 'Замещения накапливаются в обеих линиях'), '14:uneven-clock': m => m === 2 ? clk('clk1', 'Сравнение К и Л с внешней группой М') : clk(m ? 'clk1' : 'clk0', m ? 'В линии Л скорость вдвое выше' : 'Скорости одинаковые'), '14:calibration': m => m ? clk('calB', 'Дерево на шкале времени', { tags: S => [tg('К', S.P.K, 14, 0), tg('Л', S.P.L, 14, 0), tg('М', S.P.M, 14, 0), tg('Н', [S.P.K[0], -2.8, .8], 14, 0), ...ticks(S, 'cal'), tg('возраст К–\u2060Н: 14–18\u00a0млн\u00a0лет', S.P.bar0, 40, 24), tg('оценка возраста К–\u2060Л: 5,25–6,75\u00a0млн\u00a0лет', S.P.bar1, 0, 26)] }) : clk('cal', 'Без калибровки время неизвестно', { hide: [15], noax: true }), '14:dnds-read': () => clk('acc', 'Различия двух видов: замещения в обеих линиях'), '14:mtdna': () => ({ w: 'mt', cap: 'Копии мтДНК в одной клетке', tags: S => [tg('копия исходного варианта', S.P.a, 0, -70), tg('копия другого варианта', S.P.b, 0, 62)], leg: [['#1F7A57', 'исходный вариант'], ['#C8432F', 'другой вариант']], note: 'Число копий условное, как в схеме шага.' }),
  '15:branch-length': m => clk('clk1', ['Кладограмма: порядок ветвления', 'Филограмма: длина ветви — замещения', 'Хронограмма: длина ветви — время'][m], m === 2 ? { hide: [7], nor: true, leg: [] } : m === 1 ? { hide: [15], noax: true } : { hide: [7, 15], noax: true, nor: true, leg: [] }), '15:dobzhansky-muller': m => dmP(m),
  '15:gene-species-tree': m => [P_DUP, P_LM, P_NET, P_HGT][m], '15:ils': m => ils(m, ['Время между разделениями — 10 000 поколений', 'Время между разделениями — 40 000 поколений', 'Время между разделениями — 160 000 поколений', '40 000 поколений, эффективная численность 50 000'][m]), '15:introgression': m => m === 3 ? P_NET : P_BR, '15:ils-vs-introgression': m => [P_LM, P_NET, P_BOTH][m],
  '16:data-lines': m => m ? Object.assign({}, P_EV, { cap: 'Источники данных: ' + ['', 'без датирования', 'без ДНК и белков', 'без орудий'][m], hide: P_EV.hide.concat([0, 24, 25, 23][m]), tags: S => P_EV.tags(S).filter(l => l.t !== ['', 'датирование', 'ДНК и белки', 'орудия'][m]) }) : P_EV, '16:australopiths': () => P_INT, '16:bipedalism-mosaic': () => P_INT, '16:admixture': m => chr([1, 100, 500, 2000][m]), '16:adaptive-introgression': () => P_BR, '16:five-lines': () => ({ w: 'shared', cap: 'Вариант частый в одной местности и редкий в соседней', tags: S => [tg('местность 1', S.P.L, 0, -76), tg('местность 2', S.P.M, 0, -76)], leg: [[P_V, 'изучаемый вариант'], [P_G, 'другой вариант']], note: 'Соотношения условные.' }),
  '16:amr': () => dish('amr', 'Бактерии: два наблюдения', 'чувствительный вариант', 'устойчивый вариант'), '16:virus': () => dish('virus', 'Вирусные линии: два наблюдения', 'линия А', 'линия Б'), '16:tumour': m => m === 3 ? { w: 'clones', cap: 'Дерево клонов опухоли', tags: S => ['предковый клон', 'субклон', 'субклон', 'субклон', 'устойчивый субклон'].map((t, i) => tg(t, S.P.c[i], 0, i === 2 || i === 4 ? 44 : -44)), leg: [['#A9B2BC', 'предковый клон'], ['#8AA0BC', 'субклоны'], [P_V, 'устойчивый субклон']], note: 'Ветви — происхождение субклонов; число клеток условное.' } : tum(m, ['0,01', '0,48', '0,99'][m]), '16:locus-vs-population': m => [P_LM, P_NET, P_HAP][m],
  '16:persistence': m => m === 2 ? Object.assign(STEP['16:persistence'](1), { cap: 'Носители варианта в популяции', note: 'Число носителей условное.' }) : ({ w: 'pop' + (m ? 1 : 0), cap: '1000 человек: носителей варианта — ' + (m ? 61 : 21), leg: [['#A583DB', 'носители: одна копия варианта']].concat(m ? [['#4A2A86', 'две копии варианта']] : [], [['#C3CDD9', 'нет варианта']]), note: 'Число фигур — расчёт модели семинара 16, округлено до целого.' })
};
/* условия: контроль рядом с изменением */
const COND = [
  () => river('river1000', 'river10', '', '', 'На верхней сцене 40 копий из 2000, на нижней — все 20; частоты — расчёт модели семинара 13, повтор 1.'),
  () => Object.assign(STEP['14:nearly-neutral'](2), { one: true }),
  (v, c) => v ? { w: 'par0', alt: ['par1', 'par2'][c], leg: [[P_A, 'местный вариант'], [P_a, 'другой вариант']], note: 'Справа — большая соседняя популяция. На каждой площадке 100 копий; частоты — расчёт модели, ширина моста условная.' } : { w: 'isle0', alt: ['isle1', 'isle2'][c], leg: [[P_A, 'местный вариант'], [P_a, 'другой вариант']], note: 'Слева — остров через 60 поколений, справа — материк. На площадке 100 копий; частоты — расчёт модели семинара 13, ширина моста условная.' },
  () => river('river1000', 'riverB', '', '', 'На сцене до 40 копий; частоты — расчёт модели семинара 13, повтор 1.'),
  () => ({ w: 'ils0', alt: 'ils1', hide: [8, 11, ...EV, 21], cam: S => lineCam(S), leg: [[H_COL.LM, 'участок с деревом ((Л, М), К)']], note: 'Чем дальше друг от друга два разделения, тем реже такие участки. ' + N_SCH }),
  (v, c) => ({ w: 'chr100', alt: ['chr500', 'chr2000'][c], leg: [['#D19A4C', 'участок архаичного происхождения'], ['#6E8CA8', 'остальная хромосома']], note: 'Нижняя полоса — увеличенный отрезок 2 сМ. Доля участков (2 %) и их положение условные.' })
];
/* «Найти причину»: только наблюдение, без подсказки ответа */
const CASE = [() => geno('genoC', 'Выборка: 108 AA, 64 Aa, 28 aa'), () => ({ w: 'pair', cap: 'Одна пара видов, две оценки времени', tags: S => [tg('вид К', S.P.K, 14, -14), tg('вид Л', S.P.L, 14, 14), tg('когда разошлись?', S.P.nK, -40, -52), tg('5–6 млн лет назад', S.P.bar0, 0, 22), tg('8–10 млн лет назад', S.P.bar1, 0, 22), ...ticks(S, 'pair')], leg: [['#2C7FB8', 'первая работа'], ['#C99A2E', 'вторая работа']], note: 'Место узла на сцене условное.' }), () => ({ w: 'lineN', cap: 'Дерево видов: ((К, Л), М)', hide: [11, 12, ...EV, 21], cam: S => lineCam(S), tags: S => tips(S), leg: [], note: N_SCH }), () => STEP['16:five-lines'](0), () => Object.assign(STEP['16:amr'](0), { cap: 'Доля устойчивых бактерий выросла', tags: S => [tg('до лечения', S.P.a, 0, -70), tg('после лечения', S.P.b, 0, -70)] })];
const ELEM = [P_KL, STEP['13:drift'](0), P_BR, P_LM, P_INT];
/* История линии · объёмная сцена над схемами шагов. Режимы, тексты, вопросы, расчёты и схемы остаются кодом страницы;
   сцена после каждого выбора читает состояние страницы (ST) и показывает соответствующее место. Без WebGL 2 страница прежняя. */
const ROOT = document.documentElement, R = document.getElementById('c3');
if (!R || typeof H3 === 'undefined' || typeof ST === 'undefined' || typeof window.render !== 'function') { ROOT.classList.remove('c3-try'); return; }
const $ = s => R.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const RM = matchMedia('(prefers-reduced-motion: reduce)'), DK = matchMedia('(prefers-color-scheme: dark)'), MOB = matchMedia('(max-width: 1000px)'), mob = () => MOB.matches;
const mem = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* хранилище закрыто */ } } };
const K_VIEW = 'bio-cell-view', still = () => RM.matches || window.__fixed;
let E, S = null, P = null, W = {}, ac, raf = 0, on = false, vis = true, now = 0, last = 0, split = 0, theme = 'light', labels = [], fly = null, poke = 0, calm = false, perf = 16, qual = 1, frames = 0, capped = false, ref = null, slowAt = 0, slowN = 0, full = false, warm = false, hover = 0, V = [], wait = null, moved = null, turnNo = 0;
let drag = { on: false, p: {}, mv: 0, pan: false };
const cam = { t: [0, 0, 0], d: 40, yaw: 0, pitch: .15, ap: 0, fov: 32 * Math.PI / 180, ox: 0, oy: 0, e: [0, 0, 1] };

/* ---------- какое место показать ---------- */
const figMode = id => { const b = document.querySelector('#' + id + ' button[data-choice][aria-pressed="true"]'); return b ? Number(b.dataset.choice) : 0; };
const byStep = key => { const f = STEP[key]; return (f && f(figMode('fig1'))) || P_NONE; };
function choose() {
  if (ST.mode === 'over') return ST.zoom != null ? byStep(H3.zooms[ST.zoom].steps[ST.zstep]) : ST.el != null ? ELEM[ST.el] : P_MAIN;
  if (ST.mode === 'trace') { const B = H3.routes[ST.route].stages[ST.stage].bases, b = B.find(x => x.key && H3.steps[x.key].w) || B.find(x => x.key); return b ? byStep(b.key) : P_NONE; }
  if (ST.mode === 'cond') { const C = H3.cond[ST.cond], v = C.views[ST.view] || C.views[0], ml = H3.steps[v.step].w.s.modes, c = Math.max(0, v.chg.indexOf(figMode('fb'))), p = COND[ST.cond](ST.view, c); return p.one ? p : Object.assign({}, p, { caps: ['Контроль: ' + ml[v.ctl], 'Изменение: ' + ml[v.chg[c]]] }); }
  if (ST.mode === 'cause') return CASE[ST.cs](); return byStep(H3.win[ST.win].step); }
/* сцены строятся при первом обращении; в памяти — главная и пять последних */
function world(k) { let w = W[k]; if (!w) { w = W[k] = SC[k](); E.scene(w); } w.used = ++turnNo; const L = Object.keys(W).filter(x => x !== 'line').sort((a, b) => W[a].used - W[b].used); while (L.length > 6) { const x = L.shift(); if (W[x] === S || W[x] === (S && S.alt)) continue; E.drop(W[x]); delete W[x]; } return w; }
const same = (a, b) => a && b && a.w === b.w && a.alt === b.alt && a.cap === b.cap && String(a.hide) === String(b.hide) && String(a.caps) === String(b.caps);
const act = i => () => { ST.el = i; ST.zoom = null; window.render(); };
function sync() { if (!on) return; const N = choose(); if (same(N, P)) return; const first = !P, move = P && P.w === N.w && P.alt === N.alt; P = N; hover = 0; clearTimeout(wait); words();
  if (first || still()) { set(0); return; } if (move) { set(1.4); return; }
  /* другое место: прежняя сцена гаснет, затем проявляется новая */
  const c = $('.c3-cv'); c.style.opacity = 0; $('.c3-stage').dataset.tr = 1; wait = setTimeout(() => { if (!on) return; try { set(0, true); } catch (e) { console.error(e); stop(); flat(false); return; } c.style.opacity = ''; delete $('.c3-stage').dataset.tr; }, 190); }
function set(T, zoomIn) { const s = world(P.w), alt = P.alt ? world(P.alt) : null; S = s; S.alt = alt; split = alt ? 2 : 0; $('.c3-stage').dataset.split = split; const hide = {}; (P.hide || []).forEach(i => { hide[i] = 1; });
  V.forEach((v, i) => { v.S = i && alt ? alt : s; v.tgt = { hide, flow: P.flow }; if (T === 0) { v.fx.fill(0); v.fl = {}; for (const k in hide) v.fx[k * 4] = 1; } }); E.fxAlt = V[1].fx; setLabels(!alt && P.tags ? P.tags(s, act).filter(l => l && l.t) : []); view(zoomIn ? 0 : T); if (zoomIn) { const d = cam.d; cam.d = d * 1.14; cam.yaw -= .1; goto({ d, yaw: cam.yaw + .1 }, .9); } wake(); loop(); }
/* камера: место помещается в сцену целиком при любой ширине */
function view(T) { const c = P.cam ? P.cam(S) : S.home, ft = c.fit || S.fit, r = $('.c3-cv').getBoundingClientRect(), a = r.width / (r.height || 1) * (split ? 2 : 1), tn = Math.tan(cam.fov / 2), top = split ? 0 : 34, k = Math.max(.6, (r.height - top) / (r.height || 1)); let d = Math.max(ft[0] / (tn * a * .95), ft[1] / (tn * .93 * k)); const t = c.t.slice(); t[1] += d * tn * (1 - k) * .55; goto({ t, d, yaw: c.yaw, pitch: c.pitch, ap: c.ap || 0 }, T); }
/* подписи под сценой и доступное описание */
function words() { const cp = $('.c3-cap'); cp.hidden = !!P.alt; cp.textContent = P.cap || ''; $('.c3-sc.a').textContent = P.caps ? P.caps[0] : ''; $('.c3-sc.b').textContent = P.caps ? P.caps[1] : ''; $('.c3-lgd').innerHTML = (P.leg || []).map(([c, t]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join(''); $('.c3-nt').textContent = P.note || '';
  $('.c3-cv').setAttribute('aria-label', `Объёмная сцена. ${P.caps ? P.caps.join('. ') : P.cap}. ${P.note || ''} Стрелки поворачивают сцену, плюс и минус меняют масштаб.`); }

/* ---------- камера ---------- */
function goto(o, T = 1.4) { const g = { t: o.t || cam.t.slice(), d: o.d || cam.d, yaw: o.yaw == null ? cam.yaw : o.yaw, pitch: o.pitch == null ? cam.pitch : o.pitch, ap: o.ap || 0 }; wake(); if (T === 0 || still()) { Object.assign(cam, g); fly = null; return; } const L = len(sub(g.t, cam.t)); fly = { a: { t: cam.t.slice(), d: cam.d, yaw: cam.yaw, pitch: cam.pitch, ap: cam.ap }, g, k: 0, T: T * (1 + Math.min(.6, L / 26)), h: clamp(L / (cam.d + g.d) * 1.1 - .2, 0, 1.1) }; }
function stepCam(dt) { if (fly) { fly.k = Math.min(1, fly.k + dt / fly.T); const k = fly.k, e = k * k * k * (k * (k * 6 - 15) + 10), a = fly.a, g = fly.g; cam.t = lerp3(a.t, g.t, e); cam.d = Math.exp(mix(Math.log(a.d), Math.log(g.d), e)) * (1 + fly.h * Math.sin(Math.PI * e)); cam.yaw = mix(a.yaw, g.yaw, e); cam.pitch = mix(a.pitch, g.pitch, e); cam.ap = mix(a.ap, g.ap, e); if (k >= 1) fly = null; }
  const y = cam.yaw + (still() || drag.on ? 0 : Math.sin(now * .22) * .035), p = cam.pitch; cam.e = add(cam.t, mul([Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)], cam.d)); }
function zoom(k) { fly = null; wake(); cam.d = clamp(cam.d * k, 1.4, 110); }
function pan(dx, dy) { const k = cam.d * 2 * Math.tan(cam.fov / 2) / E.rc.height, x = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)]; cam.t = add(cam.t, add(mul(x, -dx * k), [0, dy * k, 0])); }
function turn(dx, dy) { cam.yaw = clamp(cam.yaw + dx, -1.25, 1.25); cam.pitch = clamp(cam.pitch + dy, -.5, 1.25); }

/* ---------- кадр ---------- */
const TH = { light: { bg0: [.985, .988, .992], bg1: [.86, .895, .93], hi: [.93, .47, .02], dark: 0 }, dark: { bg0: [.105, .15, .2], bg1: [.035, .05, .07], hi: [1, .66, .22], dark: 1 } };
function readTheme() { const t = ROOT.getAttribute('data-theme'); theme = t === 'dark' || (t !== 'light' && DK.matches) ? 'dark' : 'light'; wake(); }
function smooth(v, dt, hl) { const k = still() ? 1 : 1 - Math.exp(-dt * 3.6), T = v.tgt, fx = v.fx; for (let i = 0; i < 64; i++) { const h = (T.hide && T.hide[i]) || 0, l = hl && hl.includes(i) ? .7 : 0; fx[i * 4] += (h - fx[i * 4]) * k; if (Math.abs(h - fx[i * 4]) < .004) fx[i * 4] = h; fx[i * 4 + 1] += (l - fx[i * 4 + 1]) * Math.min(1, k * 2.4); } for (const f in v.S.F) { const g = T.flow && T.flow[f] != null ? T.flow[f] : 1; v.fl[f] = v.fl[f] == null ? g : v.fl[f] + (g - v.fl[f]) * k; } }
const samp = (Q, u) => { const x = clamp(u) * (Q.length - 1), i = Math.min(Q.length - 2, x | 0); return lerp3(Q[i], Q[i + 1], x - i); };
function flows(v, t) { const o = []; for (const f in v.S.F) { const q = v.S.F[f], a = v.fl[f]; if (!(a > .02)) continue; if (q.P && !q.Q) q.Q = spline(q.P, 10); for (let i = 0; i < q.n; i++) { const u = (t * q.sp + i / q.n + .04) % 1, p = samp(q.Q, u), r = q.r * a * sstep(0, .08, u) * (1 - sstep(.92, 1, u)); if (r > 0) o.push([p[0], p[1], p[2], r, q.c, 60, q.em ? T_E : q.ty || T_P, q.k == null ? 110 : q.k]); } } return o; }
function resize() { const r = $('.c3-cv').getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, mob() ? 1.6 : 1.75) * qual; E.size(r.width * dpr, r.height * dpr); }
function wake() { poke = performance.now(); }
function loop() { if (on && !raf && vis && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(ms) { raf = 0; if (!on || !vis || document.hidden) return; raf = requestAnimationFrame(frame); calm = !window.__fixed && !fly && !drag.on && ms - poke > 1500; if (calm && ms - last < 28) return; const dt = clamp((ms - last) / 1000 || .016, .001, .05); last = ms; now += RM.matches ? 0 : dt; draw(dt); }
const hovered = () => !hover ? null : hover <= 5 ? [1, 2, 3, 4, 5] : hover >= 11 && hover <= 14 ? [11, 12, 13, 14] : [hover];
function draw(dt) { if (!S) return; resize(); stepCam(dt); const n = split ? 2 : 1, hl = hovered(); for (let i = 0; i < n; i++) { smooth(V[i], dt, hl); V[i].balls = flows(V[i], now); }
  E.render(S, cam, now, TH[theme], V.slice(0, n), split); place(); if (!frames++) $('.c3-load').hidden = true;
  if (window.__fixed || calm) return; perf = perf * .92 + dt * 1000 * .08; if (frames % 24) return; const lo = Math.max(.55, .72 / Math.min(devicePixelRatio || 1, 1.75));
  if (perf > (capped ? 38 : 27)) { slowAt = now; if (!ref) ref = [qual, perf]; if (qual > lo) qual = Math.max(lo, qual - .12); else if (!capped && perf < 38 && perf > ref[1] * .9) { capped = true; qual = ref[0]; } else { E.lite = true; if (perf > 45 && ++slowN === 6) hint('Сцена идёт медленно? Её можно скрыть кнопкой под сценой.', 7000); } } else if (ref = null, perf < (capped ? 35 : 19) && now - slowAt > 6) { if (E.lite) E.lite = false; else if (qual < 1) qual = Math.min(1, qual + .06); slowAt = now - 4; } }

/* ---------- подписи ---------- */
function setLabels(L) { labels = L; const b = $('.c3-labs'), w = $('.c3-wires'); b.innerHTML = L.map(l => l.k ? `<span class="c3-lb ${l.k}">${esc(l.t)}</span>` : l.act ? `<button type="button" class="c3-lb tg" tabindex="-1">${esc(l.t)}</button>` : `<span class="c3-lb tg">${esc(l.t)}</span>`).join(''); w.innerHTML = L.map(() => '<g><path/><circle r="3.2"/></g>').join(''); L.forEach((l, i) => { l.el = b.children[i]; l.w = w.children[i]; if (l.act) l.el.onclick = l.act; }); }
function proj(p) { const m = E.VP; if (!m) return [0, 0, -1]; const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], r = E.rc; return [(x / w * .5 + .5) * r.width, (.5 - y / w * .5) * r.height, w]; }
/* подпись стоит рядом со своей точкой, не выходит за край сцены и не заходит на соседние; при сдвиге от точки идёт линия */
/* рамка подписи в две строки — по ширине текста */
function snug(e) { if (e.offsetHeight > 34 && !e.style.width) { const r = document.createRange(); r.selectNodeContents(e); const w = Math.max(...[...r.getClientRects()].map(q => q.width)), c = getComputedStyle(e); if (w > 20) e.style.width = Math.ceil(w + parseFloat(c.paddingLeft) + parseFloat(c.paddingRight) + 3) + 'px'; } return [e.offsetWidth, e.offsetHeight]; }
function place() { const r = E.rc = $('.c3-cv').getBoundingClientRect(); if (!labels.length) return; const top = $('.c3-cap').hidden ? 6 : $('.c3-cap').offsetHeight + 14, k = r.width < 560 ? .72 : 1, B = [];
  labels.forEach(l => { const q = proj(l.p); l.x = q[0]; l.y = q[1]; l.vis = q[2] > 0 && q[0] > -14 && q[0] < r.width + 14 && q[1] > -14 && q[1] < r.height + 14; if (!l.sz || frames % 30 === 0) l.sz = snug(l.el); if (l.k === 'tk') { l.el.style.opacity = l.vis && !(fly && fly.k < .8) ? 1 : 0; l.el.style.transform = `translate(${l.x.toFixed(1)}px,${(l.y + l.dy).toFixed(1)}px) translate(-50%,-50%)`; l.w.style.opacity = 0; return; } if (l.vis) B.push({ l, x: l.x + (l.dy === 0 && l.dx > 0 ? l.dx * k + l.sz[0] / 2 - 6 : l.dy === 0 && l.dx < 0 ? Math.min(l.dx * k, -l.sz[0] / 2 - 16) : l.dx * k), y: l.y + (l.dy ? Math.sign(l.dy) * Math.max(Math.abs(l.dy) * k, l.min || 0, l.sz[1] / 2 + 9) : 0), w: l.sz[0] / 2 + 3, h: l.sz[1] / 2 + 3 }); });
  const fit = b => { b.x = clamp(b.x, b.w + 2, Math.max(b.w + 2, r.width - b.w - 2)); b.y = clamp(b.y, top + b.h, r.height - b.h - 2); }; B.forEach(fit);
  for (let n = 0; n < 14; n++) { let mv = false; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j], ox = a.w + b.w - Math.abs(a.x - b.x), oy = a.h + b.h - Math.abs(a.y - b.y); if (ox <= 0 || oy <= 0) continue; mv = true; if (oy <= ox) { const s = a.y < b.y || (a.y === b.y && i < j) ? 1 : -1; a.y -= s * oy / 2; b.y += s * oy / 2; } else { const s = a.x < b.x ? 1 : -1; a.x -= s * ox / 2; b.x += s * ox / 2; } } B.forEach(fit); if (!mv) break; }
  labels.forEach(l => { if (l.k === 'tk') return; const b = B.find(q => q.l === l), o = b && !(fly && fly.k < .8) ? 1 : 0; l.el.style.opacity = o; l.el.style.pointerEvents = o && l.act ? 'auto' : 'none'; if (!b) { l.w.style.opacity = 0; l.sx = null; return; } if (l.sx == null || still()) { l.sx = b.x; l.sy = b.y; } else { l.sx += (b.x - l.sx) * .3; l.sy += (b.y - l.sy) * .3; } l.el.style.transform = `translate(${l.sx.toFixed(1)}px,${l.sy.toFixed(1)}px) translate(-50%,-50%)`;
    const ex = clamp(l.x, l.sx - b.w + 3, l.sx + b.w - 3), ey = clamp(l.y, l.sy - b.h + 3, l.sy + b.h - 3), far = Math.hypot(ex - l.x, ey - l.y); l.w.style.opacity = o && far > 7 ? 1 : 0; l.w.firstChild.setAttribute('d', `M${ex.toFixed(1)},${ey.toFixed(1)} L${l.x.toFixed(1)},${l.y.toFixed(1)}`); l.w.lastChild.setAttribute('cx', l.x); l.w.lastChild.setAttribute('cy', l.y); }); }
let hintT = 0; function hint(t, ms = 2600) { const h = $('.c3-hint'); if (!h) return; h.textContent = t; h.hidden = false; clearTimeout(hintT); hintT = setTimeout(() => { h.hidden = true; }, ms); }

/* ---------- указатель ---------- */
const at = e => { const r = $('.c3-cv').getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r]; };
/* на сводном рисунке части сцены выбираются нажатием: выбор тот же, что у кнопок «Элементы рисунка» */
const partAt = (x, y) => { if (!P || !P.hot || !S.idOf || split) return [0, null]; const id = E.pick(x, y), k = S.idOf(id); return k ? [id, Number(k.slice(1))] : [0, null]; };
let hvT = 0; function hoverAt(e) { if (e.pointerType === 'touch' || performance.now() - hvT < 70) return; hvT = performance.now(); const [x, y, r] = at(e), [id, i] = partAt(x, y), t = $('.c3-tip'); if (id !== hover) wake(); hover = id; $('.c3-cv').style.cursor = i == null ? 'grab' : 'pointer'; t.hidden = i == null; if (i != null) { t.textContent = H3.elements[i].lab; t.style.transform = `translate(${Math.min(x * r.width + 14, r.width - t.offsetWidth - 6)}px,${Math.min(y * r.height + 12, r.height - 30)}px)`; } }
function bind(o) { const c = $('.c3-cv'), L = (t, e, f, p) => t.addEventListener(e, f, Object.assign({}, o, p));
  L(c, 'pointerdown', e => { c.setPointerCapture(e.pointerId); drag.p[e.pointerId] = [e.clientX, e.clientY]; drag.on = true; drag.mv = 0; drag.pan = e.button === 2 || e.shiftKey; warm = true; wake(); });
  L(c, 'pointermove', e => { const q = drag.p[e.pointerId]; if (!q) return hoverAt(e); wake(); const k = Object.keys(drag.p); if (k.length === 2) { const z = drag.p[k.find(x => +x !== e.pointerId)], d0 = Math.hypot(q[0] - z[0], q[1] - z[1]), d1 = Math.hypot(e.clientX - z[0], e.clientY - z[1]); drag.mv = 99; zoom(d0 / Math.max(20, d1)); pan((e.clientX - q[0]) * .5, (e.clientY - q[1]) * .5); } else { const dx = e.clientX - q[0], dy = e.clientY - q[1]; drag.mv += Math.abs(dx) + Math.abs(dy); if (drag.mv > 4) { fly = null; if (drag.pan) pan(dx, dy); else turn(-dx * .006, dy * .005); } } drag.p[e.pointerId] = [e.clientX, e.clientY]; });
  const up = e => { const was = drag.p[e.pointerId]; delete drag.p[e.pointerId]; if (!Object.keys(drag.p).length) drag.on = false; if (was && drag.mv <= (e.pointerType === 'touch' ? 12 : 4) && e.type === 'pointerup') { const [x, y] = at(e), i = partAt(x, y)[1]; if (i != null) act(i)(); } };
  L(c, 'pointerup', up); L(c, 'pointercancel', up); L(c, 'contextmenu', e => e.preventDefault()); L(c, 'pointerleave', () => { hover = 0; $('.c3-tip').hidden = true; }); L($('.c3-stage'), 'pointerleave', () => { if (!drag.on) warm = false; });
  L(c, 'wheel', e => { if (!full && !warm && !e.ctrlKey && !e.metaKey) { hint('Чтобы приближать колесом, нажмите на сцену'); return; } e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -80, 80) * (e.ctrlKey ? .008 : .0028))); }, { passive: false });
  L(c, 'keydown', e => { const k = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (k) { e.preventDefault(); fly = null; wake(); turn(k[0], k[1]); } if (e.key === '+' || e.key === '=') zoom(.85); if (e.key === '-') zoom(1.18); });
  L(c, 'webglcontextlost', e => { e.preventDefault(); stop(); flat(true); });
  L(document, 'visibilitychange', loop); L(document, 'keydown', e => { if (e.key === 'Escape' && full) setFull(false); }); L(DK, 'change', readTheme); L(RM, 'change', wake);
  /* кнопки вариантов внутри схемы шага меняют и сцену */
  L(document.getElementById('figbox'), 'click', () => setTimeout(sync, 0));
  let w0 = innerWidth; L(window, 'resize', () => { wake(); if (innerWidth !== w0) { w0 = innerWidth; if (P && S) view(0); } }); }

/* ---------- запуск и запасной вид ---------- */
function setFull(f) { full = f; R.classList.toggle('full', f); ROOT.classList.toggle('c3-lock', f); const b = $('.c3-fs'); b.textContent = f ? '✕' : '⤢'; b.title = f ? 'Свернуть' : 'На весь экран'; b.setAttribute('aria-label', b.title); wake(); labels.forEach(l => { l.sz = null; }); if (P) view(.6); }
/* вводный текст стоит под сценой, чтобы она была видна сразу */
function intro(up) { const g = document.querySelector('.h3grid'); if (up) { if (moved) { moved.m.replaceWith(...moved.L); moved = null; } } else if (!moved) { const L = [...document.querySelectorAll('.wrap > .lead, .wrap > .at-note')]; if (!L.length) return; const m = document.createComment('c3'); L[0].before(m); moved = { m, L }; g.after(...L); } }
const HTML = '<section class="c3-stage" aria-label="Объёмная сцена"><canvas class="c3-cv" tabindex="0" role="img" aria-label="Объёмная сцена"></canvas><svg class="c3-wires" aria-hidden="true"></svg><div class="c3-labs"></div><div class="c3-cap" aria-hidden="true"></div><div class="c3-sc a" aria-hidden="true"></div><div class="c3-sc b" aria-hidden="true"></div><div class="c3-tip" hidden></div><div class="c3-hint" role="status" hidden></div><div class="c3-load"><p>Сцена загружается…</p></div></section><div class="c3-bar"><div class="c3-txt"><div class="c3-lgd"></div><p class="c3-nt"></p></div><div class="c3-zoom"><button type="button" class="c3-fs" aria-label="На весь экран" title="На весь экран">⤢</button><button type="button" class="c3-zi" aria-label="Приблизить" title="Приблизить">+</button><button type="button" class="c3-zo" aria-label="Отдалить" title="Отдалить">−</button><button type="button" class="c3-hm" aria-label="Исходный вид" title="Исходный вид">⌂</button><button type="button" class="c3-off">Скрыть сцену</button></div></div>';
function start() { ROOT.classList.add('c3-try'); R.innerHTML = HTML; intro(false); ROOT.classList.add('c3-on'); setTimeout(() => { try { build(); } catch (e) { if (e.message !== 'webgl2') console.error(e); stop(); flat(false); } }, 40); }
function build() { ac = new AbortController(); const o = { signal: ac.signal }; V = [0, 1].map(() => ({ fx: new Float32Array(256), st: { swell: 0 }, fl: {}, tgt: {}, balls: [], discs: [], dim: 0 })); W = {}; S = P = null; qual = 1; perf = 16; slowN = 0; frames = 0; ref = null; capped = false; full = false; drag = { on: false, p: {}, mv: 0, pan: false };
  E = new Engine2($('.c3-cv')); readTheme(); resize(); bind(o); on = true;
  $('.c3-zi').onclick = () => zoom(.8); $('.c3-zo').onclick = () => zoom(1.25); $('.c3-fs').onclick = () => setFull(!full); $('.c3-hm').onclick = () => view(.9); $('.c3-off').onclick = () => { mem.set(K_VIEW, 'flat'); stop(); flat(true); };
  new MutationObserver((_, m) => { if (!on) m.disconnect(); else readTheme(); }).observe(ROOT, { attributes: true, attributeFilter: ['data-theme'] });
  const io = new IntersectionObserver(x => { vis = x[x.length - 1].isIntersecting; if (vis) loop(); }); io.observe($('.c3-stage')); ac.signal.addEventListener('abort', () => io.disconnect());
  vis = true; sync(); if (!still()) { const d = cam.d; cam.d = d * 1.5; cam.yaw -= .4; cam.pitch += .15; goto({ d, yaw: cam.yaw + .4, pitch: cam.pitch - .15 }, 1.8); } loop(); }
function stop() { on = false; clearTimeout(wait); if (raf) cancelAnimationFrame(raf); raf = 0; if (ac) ac.abort(); if (E) { const x = E.gl.getExtension('WEBGL_lose_context'); if (x && !E.gl.isContextLost()) x.loseContext(); E = null; } W = {}; S = P = null; labels = []; R.classList.remove('full'); ROOT.classList.remove('c3-lock'); intro(true); }
function flat(again) { ROOT.classList.remove('c3-try', 'c3-on'); R.innerHTML = again ? '<p class="c3-alt"><button type="button">Показать объёмную сцену</button></p>' : ''; if (again) R.querySelector('button').onclick = () => { mem.set(K_VIEW, null); start(); }; }
/* страница после каждого выбора вызывает render() — сцена следует за ней */
const render0 = window.render; window.render = function () { render0(); sync(); };
if (window.__fixed) window.C3 = { cam, sync, S: () => S, P: () => P, E: () => E, W: () => W, draw, choose, view, put: p => { P = p; words(); set(0); }, setFull, labels: () => labels, rate: () => [perf, qual], SC, STEP, wfRun, migRun, BOT };
if (!window.WebGL2RenderingContext) flat(false); else if (mem.get(K_VIEW) === 'flat') flat(true); else start();
})();

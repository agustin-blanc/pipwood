'use strict';
// Pipwood: dados 3D sobre madera. Sin dependencias: un solo shader dibuja la mesa, los dados y el cubilete.
{
const T = JSON.parse(document.getElementById('t').textContent);   // textos del idioma de esta página

const SHADER = `
precision highp float;
const int MAX = 6;
uniform vec2 res, off; uniform vec3 ro, cr, cu, cf, dp[MAX]; uniform mat3 dm[MAX]; uniform float fl, ice[MAX], cupH; uniform vec4 cup; uniform int num;   // cup: centro de la boca y radio (0 = no está)
const float R = .34, PR = .19, PD = .085, G = .46;   // esquina, radio y hondura del punto, separación
const vec3 SUN = vec3(-.44, .88, -.18);

float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ns(vec2 p){ vec2 i = floor(p), f = clamp(p - i, 0., 1.); f = f*f*(3.-2.*f);
  return mix(mix(h1(i), h1(i+vec2(1.,0.)), f.x), mix(h1(i+vec2(0.,1.)), h1(i+vec2(1.,1.)), f.x), f.y); }
float fb(vec2 p){ return ns(p)*.55 + ns(p*2.1+7.)*.3 + ns(p*4.3+19.)*.15; }

// Mesa: tablones con veta. fw = tamaño del píxel: de lejos se apaga la veta fina para que no titile
vec3 wood(vec2 p, float fw){
  float W = 2.3, x = (p.x + 40.25) / W, id = floor(x), a = fract(x) * W;
  float k = h1(vec2(id, 3.)), l = p.y + 60. + k * 37.;
  float ring = sin((a * 1.1 + fb(vec2(a * .9 + id * 11., l * .17)) * 5.) * 6.2831);
  float vein = smoothstep(-.3, 1., ring);
  vec3 fade = clamp(1.6 - fw * vec3(34., 80., 55.), 0., 1.);
  float fine = mix(.5, ns(vec2(p.x * 34. + 1500., l * .8)), fade.x) * .6 + mix(.5, ns(vec2(p.x * 80. + 3500., l * 1.9)), fade.y) * .4;
  float pore = mix(.08, smoothstep(.7, .92, ns(vec2(p.x * 55. + 2500., l * 2.4))), fade.z);
  vec3 c = mix(vec3(.80, .56, .32), vec3(.65, .40, .20), vein * .6);
  c *= (.86 + .24 * fine) * (1. - .22 * pore) * (.9 + .18 * k);
  c *= mix(.25, 1., smoothstep(.012, .04, min(a, W - a)));
  return pow(c, vec3(2.2));
}

// Distancia al punto más cercano en una cara de valor n
float pip(vec2 u, float n){
  float d = 9.;
  if (mod(n, 2.) > .5) d = length(u);
  if (n > 1.5) d = min(d, min(length(u - vec2(-G, G)), length(u - vec2(G, -G))));
  if (n > 3.5) d = min(d, min(length(u - vec2(G, G)), length(u - vec2(-G, -G))));
  if (n > 5.5) d = min(d, length(vec2(abs(u.x) - G, u.y)));
  return d;
}
// Caras opuestas suman 7: +x 3, -x 4, +y 1, -y 6, +z 2, -z 5
vec2 face(vec3 p){
  vec3 a = abs(p);
  if (a.x > a.y && a.x > a.z) return vec2(pip(p.zy, p.x > 0. ? 3. : 4.), a.x);
  if (a.y > a.z) return vec2(pip(p.xz, p.y > 0. ? 1. : 6.), a.y);
  return vec2(pip(p.xy, p.z > 0. ? 2. : 5.), a.z);
}
float box(vec3 p){ vec3 q = abs(p) - (1. - R); return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - R; }
float die(vec3 p){
  float d = box(p);
  if (d > .3) return d;
  float rs = (PR*PR + PD*PD) / (2. * PD);
  vec2 f = face(p);
  float s = rs - length(vec2(f.x, f.y - 1. - rs + PD)), h = max(.02 - abs(d - s), 0.);
  return max(d, s) + h * h / .08;
}

// Cubilete boca abajo: cono truncado macizo con un reborde en la boca
float mug(vec3 p){
  p -= cup.xyz;
  float ro = .28, h = cupH * .5 - ro, r1 = cup.w - ro - .1, r2 = cup.w * .78 - ro;
  vec2 q = vec2(length(p.xz), p.y - cupH * .5), k1 = vec2(r2, h), k2 = vec2(r2 - r1, 2. * h);
  vec2 ca = vec2(q.x - min(q.x, q.y < 0. ? r1 : r2), abs(q.y) - h), cb = q - k1 + k2 * clamp(dot(k1 - q, k2) / dot(k2, k2), 0., 1.);
  float d = (cb.x < 0. && ca.y < 0. ? -1. : 1.) * sqrt(min(dot(ca, ca), dot(cb, cb))) - ro;
  return min(d, length(vec2(q.x - cup.w + .16, p.y - .2)) - .2);
}
float mugShade(vec3 g, vec3 sun){
  if (cup.w <= 0.) return 1.;
  vec3 o = g - cup.xyz - vec3(0., cupH * .5, 0.);
  float R2 = cup.w * cup.w + cupH * cupH * .25 + 1.5, b = dot(o, sun), cc = dot(o, o) - b * b;
  if (cc > R2 || b > sqrt(R2)) return 1.;
  float sh = 1., m = sqrt(R2 - cc), t = max(-b - m, .02);
  for (int i = 0; i < 32; i++) {
    float d = mug(g + sun * t);
    sh = min(sh, 6. * d / t);
    if (sh < .005 || t > m - b) break;
    t += clamp(d, .05, 1.5);
  }
  sh = clamp(sh, 0., 1.);
  return sh * sh * (3. - 2. * sh);
}

// Sombra suave que los dados (menos el propio) hacen sobre un punto
float shade(vec3 g, vec3 sun, int skip){
  float all = 1.;
  for (int j = 0; j < MAX; j++) {
    if (j >= num) break;
    if (j == skip) continue;
    vec3 o = (g - dp[j]) * dm[j];
    float b = dot(o, sun * dm[j]), cc = dot(o, o) - b * b;
    if (cc > 6. || b > 0.) continue;
    vec3 sl = sun * dm[j];
    float sh = 1., t = max(-b - 2.4, .01);
    for (int i = 0; i < 28; i++) {
      float d = die(o + sl * t);
      sh = min(sh, 7. * d / t);
      if (sh < .005 || t > -b + 2.4) break;
      t += clamp(d, .03, .5);
    }
    sh = clamp(sh, 0., 1.);
    all *= sh * sh * (3. - 2. * sh);
  }
  return all;
}

// Lo que refleja el dado: una lámpara difusa, el ambiente y la mesa
vec3 env(vec3 p, vec3 d){
  if (d.y < 0.) return wood((p + d * min(p.y / -d.y, 9.)).xz, .02) * .7;
  vec3 c = mix(vec3(.42, .33, .25), vec3(.62, .56, .5), d.y);
  vec2 w = d.xz / max(d.y, .05) - vec2(-.55, -.5);
  return c + vec3(6., 5.7, 5.2) * exp(-10. * dot(w, w));
}

void main(){
  vec2 uv = (2. * gl_FragCoord.xy - res) / res.y;
  vec3 rd = normalize(cr * (uv.x - off.x) + cu * (uv.y - off.y) + cf * fl), sun = normalize(SUN);
  float px = 2. / (res.y * fl), tg = ro.y / -rd.y;

  // Mesa
  vec3 g = ro + rd * tg;
  float occ = 1.;
  for (int j = 0; j < MAX; j++) {
    if (j >= num) break;
    occ *= 1. - .6 * exp(-2.6 * max(box((g - dp[j]) * dm[j]), 0.));
  }
  float cs = mugShade(g, sun);
  if (cup.w > 0.) occ *= 1. - .6 * exp(-1.6 * max(mug(g), 0.));
  vec2 lq = uv * vec2(.8, 1.) - vec2(-.2, .2);
  float lamp = max(1.08 - .2 * dot(lq, lq), .5);
  vec3 col = wood(g.xz, px * tg) * (vec3(.34, .31, .30) * occ + vec3(.80, .76, .69) * shade(g, sun, -1) * cs) * lamp;

  // Dados: llegan ordenados del más lejano al más cercano
  for (int j = 0; j < MAX; j++) {
    if (j >= num) break;
    vec3 lo = (ro - dp[j]) * dm[j], ld = rd * dm[j];
    float tb = -dot(lo, ld), q = dot(lo, lo) - tb * tb;
    if (q > 3.1) continue;
    float t = tb - sqrt(3.1 - q), best = 9., bt = t;
    for (int i = 0; i < 64; i++) {
      float d = die(lo + ld * t), k = d / (px * t);
      if (k < best) { best = k; bt = t; }
      if (k < .2 || t > tb + 1.8) break;
      t += d;
    }
    if (best >= 1.) continue;
    vec3 p = lo + ld * bt; vec2 e = vec2(.004, -.004);
    vec3 n = normalize(e.xyy * die(p + e.xyy) + e.yyx * die(p + e.yyx) + e.yxy * die(p + e.yxy) + e.xxx * die(p + e.xxx));
    vec3 N = dm[j] * n, P = dm[j] * p + dp[j];
    vec2 f = face(p);
    float ink = f.y > .85 ? 1. - smoothstep(-px * bt, px * bt, f.x - PR * .97) : 0.;
    vec3 base = mix(mix(vec3(.90, .81, .67), vec3(.27, .62, .86), ice[j]), mix(vec3(.012, .009, .008), vec3(.004, .02, .05), ice[j]), ink);
    float up = N.y * .5 + .5, near = 1. - .45 * exp(-2.2 * P.y) * (1. - up);
    vec3 amb = mix(vec3(.40, .24, .13), vec3(.42, .40, .38), up) * near;
    float sunny = max(dot(N, sun), 0.);
    if (sunny > 0.) sunny *= shade(P, sun, j) * mugShade(P, sun);
    vec3 c = base * (amb + vec3(.66, .62, .56) * sunny);
    float fr = .035 + .5 * pow(1. - max(dot(N, -rd), 0.), 5.);
    c += env(P, reflect(rd, N)) * fr;
    c += ice[j] * vec3(.22, .40, .48) * pow(1. - max(dot(N, -rd), 0.), 2.);
    col = mix(col, c, 1. - smoothstep(.3, 1., best));
  }
  // Cubilete: siempre queda por encima de los dados
  if (cup.w > 0.) {
    vec3 lo = ro - cup.xyz - vec3(0., cupH * .5, 0.);
    float tb = -dot(lo, rd), R2 = cup.w * cup.w + cupH * cupH * .25 + .4, q = dot(lo, lo) - tb * tb;
    if (q < R2) {
      float m = sqrt(R2 - q), t = tb - m, best = 9., bt = t;
      for (int i = 0; i < 70; i++) {
        float d = mug(ro + rd * t), k = d / (px * t);
        if (k < best) { best = k; bt = t; }
        if (k < .2 || t > tb + m) break;
        t += d;
      }
      if (best < 1.) {
        vec3 P = ro + rd * bt, p = P - cup.xyz; vec2 e = vec2(.006, -.006);
        vec3 N = normalize(e.xyy * mug(P + e.xyy) + e.yyx * mug(P + e.yyx) + e.yxy * mug(P + e.yxy) + e.xxx * mug(P + e.xxx));
        float r = length(p.xz), an = atan(p.z, p.x), top = smoothstep(.8, .95, N.y);
        vec2 sk = mix(vec2(an * cup.w, p.y), p.xz, top);
        float grain = ns(sk * 5. + 40.) * .5 + ns(sk * 13. + 90.) * .5;
        vec3 base = vec3(.215, .062, .034) * (.72 + .5 * grain);
        float lip = 1. - smoothstep(.38, .44, p.y);
        base = mix(base, vec3(.36, .17, .07) * (.8 + .35 * grain), lip);
        // costuras: una vuelta cerca de la boca, otra arriba y otra en la tapa
        float n1 = floor(cup.w * 12.), da = abs(fract(an / 6.2831853 * n1) - .5);
        float ln = min(min(abs(p.y - .72), abs(p.y - cupH + .62)) + top * 9., abs(r - cup.w * .6) + (1. - top) * 9.);
        base = mix(base * mix(.55, 1., smoothstep(.03, .09, ln)), vec3(.62, .43, .22), (1. - smoothstep(.028, .045, ln)) * smoothstep(.36, .3, da));
        float up = N.y * .5 + .5, near = 1. - .5 * exp(-1.6 * max(P.y, 0.)) * (1. - up);
        vec3 c = base * (mix(vec3(.36, .22, .12), vec3(.44, .42, .40), up) * near + vec3(.95, .89, .80) * max(dot(N, sun), 0.));
        vec3 hv = normalize(sun - rd);
        c += vec3(.10, .085, .07) * pow(max(dot(N, hv), 0.), 26.) * (.6 + .8 * grain) + .05 * vec3(.62, .56, .5) * pow(1. - max(dot(N, -rd), 0.), 4.);
        col = mix(col, c, 1. - smoothstep(.3, 1., best));
      }
    }
  }
  gl_FragColor = vec4(pow(clamp(col, 0., 1.), vec3(1. / 2.2)), 1.);
}
`.trim();

const $ = id => document.getElementById(id), cv = $('c'), out = $('out'), more = $('more'), less = $('less'), thaw = $('thaw');
const MAX = 6;
const still = matchMedia('(prefers-reduced-motion:reduce)');

// 1 a 6, todos con la misma probabilidad
function d6() {
  const b = new Uint8Array(1);
  do crypto.getRandomValues(b); while (b[0] >= 252);
  return b[0] % 6 + 1;
}

// Vectores y cuaterniones [x, y, z, w]
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
const turn = (ax, a) => [...ax.map(v => v * Math.sin(a / 2)), Math.cos(a / 2)];
const mul = (a, b) => [
  a[3]*b[0] + a[0]*b[3] + a[1]*b[2] - a[2]*b[1],
  a[3]*b[1] - a[0]*b[2] + a[1]*b[3] + a[2]*b[0],
  a[3]*b[2] + a[0]*b[1] - a[1]*b[0] + a[2]*b[3],
  a[3]*b[3] - a[0]*b[0] - a[1]*b[1] - a[2]*b[2]];
const blend = (a, b, f) => unit(lerp(a, dot(a, b) < 0 ? b.map(v => -v) : b, f));
const mat = ([x, y, z, w]) => [                       // por columnas
  1 - 2*(y*y + z*z), 2*(x*y + z*w), 2*(x*z - y*w),
  2*(x*y - z*w), 1 - 2*(x*x + z*z), 2*(y*z + x*w),
  2*(x*z + y*w), 2*(y*z - x*w), 1 - 2*(x*x + y*y)];

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], H = Math.PI / 2;
const UP = { 1: turn(X, 0), 6: turn(X, Math.PI), 3: turn(Z, H), 4: turn(Z, -H), 2: turn(X, -H), 5: turn(X, H) };
// Altura del centro para que el punto más bajo apoye justo en la mesa
const rest = q => { const m = mat(q); return .66 * (Math.abs(m[1]) + Math.abs(m[4]) + Math.abs(m[7])) + .34; };

const free = () => mul(turn(Y, Math.floor(rnd(0, 4)) * H + rnd(-.5, .5)), UP[d6()]);

let dice = [{ q: mul(turn(Y, .42), UP[5]), p: [0, 1, 0], val: 5, cold: 0 }];   // ice = congelado, cold = cuánto se ve (0 a 1), rolled = ya se tiró
let run = null;                                       // tirada en curso
let gl, U;

function setup() {
  gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw Error('sin WebGL');
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }'],
                             [gl.FRAGMENT_SHADER, SHADER]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  U = Object.fromEntries(['res', 'ro', 'cr', 'cu', 'cf', 'dp', 'dm', 'fl', 'off', 'num', 'ice', 'cup', 'cupH'].map(n => [n, gl.getUniformLocation(prog, n)]));
}

// ---- Cámara: k = píxeles por unidad, (x, z) = punto de la mesa al que mira ----
const FL = 1 / Math.tan(17 * Math.PI / 180), DIR = unit([0, 1, .62]), FWD = DIR.map(v => -v), UPV = cross(X, FWD);
const ZOOM = [1.12, 1.38, 1.6, 1.8, 1.96, 2.1];              // encuadre fijo según la cantidad de dados
let W, Hh, edge = { t: 0, r: 0, b: 0, l: 0 }, area, view, tween = null;

function lens(k, x, z) {
  const d = Hh / k * FL / 2;
  return { k, x, z, o: [x + DIR[0] * d, 1 + DIR[1] * d, z + DIR[2] * d] };
}
function toPx(c, p) {
  const v = p.map((n, i) => n - c.o[i]), k = FL / dot(v, FWD) * Hh / 2;
  return [area.cx + v[0] * k, area.cy - dot(v, UPV) * k, k];
}
function toTable(c, sx, sy) {                         // píxel -> punto a la altura del centro del dado
  const a = (sx - area.cx) * 2 / Hh, b = (area.cy - sy) * 2 / Hh;
  const r = FWD.map((f, i) => f * FL + UPV[i] * b + X[i] * a), t = (1 - c.o[1]) / r[1];
  return [c.o[0] + r[0] * t, 1, c.o[2] + r[2] * t];
}
function fits(c, p) {
  const [x, y, k] = toPx(c, [p[0], 1, p[2]]), m = 1.36 * k;
  if (x - k * 1.3 < 54 + edge.l && y - k * 1.3 < 54 + edge.t) return false;   // esquina del botón de información
  return x > area.l + m && x < area.r - m && y > area.t + m && y < area.b - m * .95;
}
function zoomFor(n) {
  const w = area.r - area.l, h = area.b - area.t;
  return Math.min(Math.min(W / 5.2, Hh / 7.6, w / 3.9, h / 3.6) / ZOOM[n - 1], Math.sqrt(w * h / .85 / (n * 16)));
}
const frame = n => lens(zoomFor(n), 0, 0);
function tidy(c, list) {                              // si al acercarse alguno queda afuera, se corren hacia adentro
  const p = list.map(d => [d.p[0], 1, d.p[2]]);
  if (p.every(a => fits(c, a))) return null;
  for (let r = 0; r < 600; r++) {
    let ok = true;
    for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) {
      const a = p[i], b = p[j], dx = a[0] - b[0], dz = a[2] - b[2], l = Math.hypot(dx, dz) || 1, o = 2.86 - l;
      if (o <= 0) continue;
      ok = false;
      a[0] += dx / l * o / 2; a[2] += dz / l * o / 2; b[0] -= dx / l * o / 2; b[2] -= dz / l * o / 2;
    }
    for (const a of p) if (!fits(c, a)) { ok = false; a[0] *= .97; a[2] *= .97; }
    if (ok) return p;
  }
  return scatter(c, p.length);
}
function spot(c, n) {                                 // punto al azar de la zona visible
  const kx = area.r - area.l, ky = area.b - area.t, m = 1.4 * c.k;
  const ax = Math.max(kx / 2 - m, 0), ay = Math.min(Math.max(ky / 2 - m, 0), c.k * (.7 + .95 * (n - 1)));
  return toTable(c, area.cx + rnd(-ax, ax), area.cy + rnd(-ay, ay));
}
function goTo(c, to) {
  if (still.matches || !view) { view = c; tween = null; if (to) dice.forEach((d, i) => d.p = to[i]); }
  else tween = { a: view, b: c, t0: 0, from: to && dice.map(d => d.p), to };
  wake();
}

// ---- Dibujo ----
let sharp = 1;                                        // resolución mientras algo se mueve; baja sola si el teléfono no llega
function res(q) {
  const k = Math.min(devicePixelRatio || 1, 2) * q, w = Math.round(W * k), h = Math.round(Hh * k);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
}
function draw() {
  const C = cupAt();
  gl.uniform4f(U.cup, ...C.p, C.r); gl.uniform1f(U.cupH, C.h);
  const far = (cup.L <= 0 && (shake || !cup.up) ? [] : dice).map(d => [dot(d.p.map((n, i) => n - view.o[i]), FWD), d]).sort((a, b) => b[0] - a[0]).map(e => e[1]);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.uniform2f(U.res, cv.width, cv.height);
  gl.uniform2f(U.off, (2 * area.cx - W) / Hh, (Hh - 2 * area.cy) / Hh);
  gl.uniform1f(U.fl, FL);
  gl.uniform1i(U.num, far.length);
  if (far.length) gl.uniform1fv(U.ice, far.map(d => d.cold));
  gl.uniform3fv(U.ro, view.o); gl.uniform3fv(U.cr, X); gl.uniform3fv(U.cu, UPV); gl.uniform3fv(U.cf, FWD);
  if (far.length) gl.uniform3fv(U.dp, far.flatMap(d => d.p));
  if (far.length) gl.uniformMatrix3fv(U.dm, false, far.flatMap(d => mat(d.q)));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

let raf = 0, last = 0, slow = 16, seen = 0;
function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } }
function tick(now) {
  raf = 0;
  if (last) {
    slow += (Math.min(now - last, 100) - slow) * .15;
    if (++seen > 8 && slow > 25 && sharp > .5) { sharp *= .8; slow = 16; seen = 0; }
  }
  const dt = last ? Math.min(now - last, 100) : 16;
  last = now;
  let tint = !!press;
  for (const d of dice) {                             // se va tiñendo mientras se mantiene apretado
    const f = press && press.d === d && d.rolled ? Math.min(Math.max((now - press.t0 - 130) / (HOLD - 130), 0), 1) : 0, goal = d.ice ? 1 - f : f;
    d.cold = f ? goal : d.cold + Math.sign(goal - d.cold) * Math.min(Math.abs(goal - d.cold), dt / 160);
    if (d.cold !== goal) tint = true;
  }
  if (tween) {
    const { a, b } = tween, f = Math.min((now - (tween.t0 = tween.t0 || now)) / 500, 1), e = f * f * (3 - 2 * f);
    view = f < 1 ? lens(a.k * (b.k / a.k) ** e, a.x + (b.x - a.x) * e, a.z + (b.z - a.z) * e) : b;
    if (tween.to && !busy()) dice.forEach((d, i) => d.p = lerp(tween.from[i], tween.to[i], e));
    if (f === 1) tween = null;
  }
  if (run) {
    run.t0 = run.t0 || now;
    const t = (now - run.t0) / 1000;
    chime(t, run);
    if (pose(t)) finish();
  }
  const goal = cup.down && !cup.peek ? 0 : 1;
  if (shake) stir(now);
  else if (cup.L !== goal) cup.L += Math.sign(goal - cup.L) * Math.min(Math.abs(goal - cup.L), dt / 300);
  if (cup.L >= 1 && cup.dir) Object.assign(cup, { dir: null, dx: 0, dz: 0, up: 0 });
  if (cup.up && cup.down && !drag) {                  // lo soltaron a mitad de camino: vuelve a su lugar
    const f = Math.exp(-dt / 55);
    cup.dx *= f; cup.dz *= f; cup.up *= f;
    if (cup.up < .02 && Math.hypot(cup.dx, cup.dz) < .02) cup.dx = cup.dz = cup.up = 0;
  }
  const moving = tween || run || shake || drag || cup.up || cup.L !== goal;
  res(moving ? sharp : 1);
  draw();
  if (moving || tint) raf = requestAnimationFrame(tick);
}

// ---- Resultado ----
let full = false;                                     // hay una tirada completa a la vista
const spotOf = d => tween && tween.to && !busy() ? tween.to[dice.indexOf(d)] : d.p;
function report() {                               // con tirada completa, todo; si no, solo los congelados
  const secret = shake || cup.down && !cup.peek, seen = full && !secret;
  const list = dice.filter(d => !secret && (full || d.ice)).map(d => [toPx(frame(dice.length), spotOf(d))[0], d]).sort((a, b) => a[0] - b[0]);
  const one = seen && dice.length === 1, sum = dice.reduce((s, d) => s + d.val, 0);
  $('nums').replaceChildren(...(one ? [] : list).map(([, d]) => Object.assign(document.createElement('b'), { textContent: d.val, className: d.ice ? 'ice' : '' })));
  $('sum').replaceChildren(...(seen ? [Object.assign(document.createElement('span'), { textContent: sum })] : []));
  $('sum').className = one && dice[0].ice ? 'ice' : '';
  out.className = seen ? one ? 'on one' : 'on' : '';
  spread(list.map(e => e[0]));
}
function spread(xs) {                                 // cada número cae debajo de su dado, sin encimarse
  const list = [...$('nums').children]; if (!list.length) return;
  let gap = Math.max(48, list[0].offsetHeight * 1.06), hi = W - gap * .6;
  const lo = gap * .6, ctl = $('ctl');
  if (Hh > 520 && dice.some(d => d.ice) && ctl.offsetTop + ctl.offsetHeight / 2 + 74 > out.offsetTop) {   // en un celu bajo, el candado queda a la altura de los números
    hi = W - edge.r - 72 - gap * .45; gap = Math.min(gap, (hi - lo) / Math.max(xs.length - 1, 1));
  }
  for (let r = 0; r < 60; r++) {
    for (let i = 1; i < xs.length; i++) {
      const o = gap - (xs[i] - xs[i - 1]);
      if (o > 0) { xs[i - 1] -= o / 2; xs[i] += o / 2; }
    }
    xs[0] = Math.max(xs[0], lo); xs[xs.length - 1] = Math.min(xs[xs.length - 1], hi);
  }
  list.forEach((b, i) => b.style.left = xs[i] + 'px');
}
const say = t => { $('say').textContent = t; };

// ---- Sonido: síntesis modal, cada golpe es una suma de resonancias que se apagan ----
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
let audio = null, muted = store('mudo') === '1';
// Medidos en la grabación de un dado real rodando: tres golpes fuertes y dos suaves.
// Cada resonancia: [Hz, ms que tarda en apagarse, coseno, seno]. hiss: ruido del impacto y de la cola
const TAPS = [
  { hiss: [0.25, 0.025], modes: [[118.7,0.7222,-0.7792,1.091],[420.5,3.941,-0.00297,0.124],[585.6,7.23,-0.0533,0.2393],[687.5,13.97,0.01965,0.01855],[766.8,7.522,-0.06649,0.03363],[815,4.654,-0.5833,0.377],[856.8,5.503,0.6753,0.3222],[930.3,7.273,0.3497,0.3381],[1021,3.651,0.5842,0.2994],[1143,11.89,0.08123,-0.08408],[1191,17.12,0.03699,-0.00172],[1375,3.292,0.8855,0.7976],[1402,36.25,-0.01573,0.02455],[1447,8.686,0.2492,-0.193],[1518,3.576,0.2353,-0.5312],[1607,50,0.009321,0.009614],[1660,2.089,0.6229,-1.465],[1711,50,-0.02435,0.005298],[1728,11.01,-0.2749,-0.07352],[1842,6.22,0.03548,-0.05677],[1935,3.352,0.1295,-0.7668],[1980,10.48,-0.1156,-0.01016],[2030,14.27,0.01914,-0.02811],[2144,3.491,0.1577,-0.001452],[2180,6.333,0.2084,-0.07399],[2227,0.7036,-2.473,0.3609],[2244,4.245,0.1356,-0.5491],[2361,13.92,-0.0206,0.01745],[2434,14.54,-0.03077,0.006668],[2516,6.127,0.142,0.09521],[2794,11.64,0.01536,0.1304],[2798,3.861,-0.1041,-0.4537],[2961,5.705,-0.03495,-0.0662],[3032,1.68,-0.6626,0.8722],[3075,3.632,0.4687,-0.1317],[3155,6.864,0.02332,-0.08682],[3358,9.457,0.02626,0.04204],[3391,8.584,-0.02277,0.06484],[3447,7.075,0.04105,0.06821],[3613,2.879,0.1068,0.1773],[3881,5.037,-0.06583,-0.04068],[4146,6.589,0.01608,0.04076],[4877,0.5515,0.08302,0.04729],[6394,1.08,0.0185,-0.1388]] },
  { hiss: [0.12, 0.05], modes: [[138.8,9.524,0.009394,0.02642],[193.1,15.02,-0.01489,0.02434],[264.2,10.15,-0.02765,0.004095],[341.8,2.165,0.3196,0.0107],[354.7,6.349,-0.1182,-0.0276],[586.5,8.266,0.06008,0.1937],[683.9,12.11,-0.04406,-0.1523],[763,5.802,-0.5896,0.1835],[797,3.957,0.368,2.328],[821.4,2.871,1.321,-2.658],[850.7,50,0.01476,-0.003119],[928.7,7.321,0.2312,-0.3397],[1036,7.681,-0.23,0.1219],[1129,5.045,-0.06198,-0.3613],[1183,18.03,0.017,-0.02781],[1282,16.25,0.06202,-0.06],[1284,1.623,-2.418,-1.517],[1409,1.7,-0.2475,3.754],[1449,6.776,0.3548,-0.4107],[1583,10.43,-0.01385,-0.08686],[1641,50,0.01287,0.005823],[1700,0.8746,1.806,-2.186],[1727,5.771,-0.6144,0.1691],[1770,5.555,-0.1064,0.5241],[1798,12.15,0.0873,0.01167],[1904,50,0.01189,0.003866],[2033,4.728,0.06745,-0.01553],[2207,7.002,-0.009931,0.06723],[2251,7.026,0.09768,-0.09699],[2335,6.304,-0.01551,-0.08742],[2421,8.056,-0.1549,-0.08215],[2606,7.605,-0.03239,-0.07534],[2671,3.619,0.02362,0.1504],[2724,14.81,-0.01337,-0.02236],[2901,2.469,-0.08446,-0.06259],[3044,6.634,-0.03735,0.03976],[3398,17.53,-0.01854,-0.002764],[3442,1.331,-0.05241,0.2453],[3476,8.969,-0.01874,0.053],[3633,5.211,0.01448,0.03456],[3692,5.438,0.04857,0.005303],[3786,4.815,0.04275,-0.02162],[4070,3.499,0.05713,-0.06141],[4853,0.7076,-0.1078,0.08567]] },
  { hiss: [0, 0.05], modes: [[137.3,10.09,-0.002056,0.02059],[473.9,50,0.007258,-0.00571],[506.1,50,-0.01051,-0.001311],[534.6,1.219,0.4468,0.3852],[578.8,19.27,0.08191,0.01839],[639,50,-0.01144,0.005081],[694.8,45.16,0.02926,-0.03091],[731.4,7.052,0.1675,-0.02476],[785.8,17.48,0.04655,0.01362],[862.6,17.92,0.1027,0.07593],[873.5,12.85,0.06075,-0.1316],[936.6,6.338,0.1638,-0.1452],[1002,9.116,0.1662,-0.03434],[1059,50,-0.008212,0.01196],[1128,12.47,-0.0213,-0.05588],[1196,9.133,0.1203,-0.004801],[1237,9.201,-0.000848,-0.07036],[1276,20.18,-0.0292,-0.0669],[1341,50,0.009441,-0.01049],[1375,3.478,0.1984,-0.3701],[1445,8.063,-0.08248,-0.1792],[1501,16.88,-0.01484,-0.05552],[1549,4.585,-0.2213,-0.6372],[1573,6.339,-0.4527,0.2543],[1628,14.93,-0.1067,-0.0537],[1693,17.15,0.02423,-0.001072],[1790,8.677,-0.1287,-0.04678],[1890,13.62,0.01302,-0.05586],[1968,6.636,-0.06527,0.04991],[2159,8.958,0.02327,0.02583],[2224,2.145,0.04223,-0.2873],[2351,6.625,-0.07729,-0.07837],[2443,3.23,-0.1694,0.0989],[2577,4.49,-0.1475,0.0633],[2798,7.777,-0.04957,-0.01454],[2936,3.975,-0.0991,0.1295],[3055,3.815,0.0598,0.0691],[3137,7.901,-0.008726,-0.03569],[3239,1.067,0.0653,0.294],[3288,2.039,-0.02305,-0.1176],[3622,1.85,-0.05734,0.08547],[3725,8.384,0.007353,0.02635],[4343,2.727,0.01885,0.06157],[4488,1.86,-0.04694,-0.02252]] },
  { hiss: [0, 0.01], modes: [[253.1,0.5397,-0.7487,0.7049],[313.9,11.23,0.02324,-0.0008334],[440.4,2.019,0.2152,0.2287],[485.7,21.14,0.03065,0.005647],[565.5,50,0.0002823,0.01251],[594.2,7.465,0.1286,0.1707],[667.5,11.3,-0.06525,0.03512],[668.9,1.484,0.4732,-0.4605],[730.9,46.17,0.01308,0.008189],[793,38.08,0.003804,0.01759],[849.4,20.87,-0.002341,-0.04664],[909.4,24.05,-0.01997,0.007783],[958,17.8,0.01541,-0.000663],[1029,14.96,0.06315,0.08211],[1073,13.06,0.0474,0.04714],[1113,50,0.006531,-0.007512],[1174,4.164,0.002551,-0.1197],[1214,14.09,-0.02764,0.03628],[1270,17.13,-0.03408,-0.0006712],[1329,8.728,-0.0489,0.008988],[1449,16.85,-0.03155,-0.0138],[1502,7.145,-0.05055,0.06136],[1567,11.57,-0.06398,0.02303],[1620,27.26,-0.03962,0.01106],[1640,50,-0.009054,-0.01601],[1711,24.94,0.00666,0.01573],[1727,2.7,0.2771,-0.1378],[1818,5.928,0.07895,-0.1369],[1841,3.007,-0.2839,0.01352],[1881,38.44,0.003658,-0.01018],[1938,10.79,0.02773,0.0336],[2552,10.13,-0.008687,0.01534]] },
  { hiss: [0, 0.01], modes: [[195.4,50,-0.00455,0.004573],[223.6,1.565,-0.0498,-0.0324],[271.7,50,-0.01094,-0.002294],[402.8,43.36,0.002605,0.003173],[488.6,33.54,0.004985,0.006728],[566,50,0.01651,0.006916],[582.8,14.4,0.04067,0.01282],[681.6,9.564,-0.05193,-0.03127],[733.6,8.363,0.03844,0.01101],[788.3,16.08,-0.006606,-0.009865],[840.4,5.956,-0.1617,-0.002728],[884.1,4.029,0.1486,0.1781],[931.8,11.55,0.01737,-0.02132],[1025,7.939,0.1166,0.02771],[1088,21.53,-0.008181,0.006127],[1132,28.86,-0.01025,-0.00608],[1195,10.16,0.024,-0.009374],[1272,13.74,-0.02023,-0.01462],[1302,8.741,-0.008147,0.01362],[1385,8.647,0.002148,-0.01769],[1441,14.57,-0.01412,0.002431],[1502,14.68,-0.01088,-0.004771],[1588,8.687,-0.03226,-0.05672],[1612,5.881,-0.1565,0.005846],[1720,6.84,-0.01519,-0.02721],[1784,4.599,-0.08849,0.04657],[1861,4.695,-0.0688,0.07254],[1946,0.9671,0.4105,-0.2235],[1967,3.601,-0.03354,0.1259],[2065,50,-0.002333,0.001327],[2190,2.106,-0.0608,-0.01283],[2593,3.226,-0.008047,0.01395]] }
];
function voice(ctx, tap, pitch = 1, damp = 1) {       // pitch y damp > 1 y < 1: más agudo y más seco
  const sr = ctx.sampleRate, n = Math.ceil(sr * .09 * damp), buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
  for (const [f0, ms, a, b] of tap.modes) {
    const f = f0 * pitch; if (f > 15000) continue;
    const v = pitch > 1 ? Math.min(f / 2200, 1) : 1;  // en el agudo, los graves se atenúan
    const w = 2 * Math.PI * f / sr, r = Math.exp(-1000 / (ms * damp * sr)), c = r * Math.cos(w), s = r * Math.sin(w);
    let x = 1, y = 0;                                 // vector que gira y se achica: evita calcular un seno por muestra
    for (let i = 0; i < n; i++) { d[i] += v * (a * x + b * y); const z = c * x - s * y; y = s * x + c * y; x = z; }
  }
  const lp = 1 - Math.exp(-2 * Math.PI * 1645 * pitch / sr), up = Math.sqrt(sr / 24000 / pitch), [A, B] = tap.hiss;
  let p = 0, top = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr / damp;
    p += lp * (Math.random() * 2 - 1 - p);
    d[i] = (d[i] + p * up * (A * Math.exp(-t / .004) + B * Math.exp(-t / .022))) * Math.min(i / 5, 1) * Math.min((n - i) / (n * .15), 1);
    top = Math.max(top, Math.abs(d[i]));
  }
  for (let i = 0; i < n; i++) d[i] /= top;
  return buf;
}
function wakeAudio() {                                // solo desde un toque: así lo piden los navegadores
  if (muted) return;
  try {
    if (!audio) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const ctx = new C(), gain = ctx.createGain(), soft = ctx.createDynamicsCompressor();
      gain.connect(soft); soft.connect(ctx.destination);
      const [a, b, c, d, e] = TAPS;
      audio = { ctx, gain,
        wood: [a, b, c].map(t => voice(ctx, t)), soft: [d, e, c].map(t => voice(ctx, t)),
        dice: [a, b, c, d].map(t => voice(ctx, t, 2.1, .5)) };
    }
    audio.gain.gain.value = .8;
    if (audio.ctx.state !== 'running') audio.ctx.resume().catch(() => {});
  } catch (e) { audio = null; }
}
function knock(kind, vol, wait = 0, pan = 0) {
  if (muted || !audio || audio.ctx.state !== 'running') return;
  const { ctx } = audio, src = ctx.createBufferSource(), g = ctx.createGain();
  const set = audio[kind === 'wood' && vol < .45 ? 'soft' : kind];   // un golpe suave no es uno fuerte más bajito: suena más apagado
  src.buffer = set[Math.floor(Math.random() * set.length)];
  src.playbackRate.value = rnd(.93, 1.07);
  g.gain.value = vol;
  src.connect(g);
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(audio.gain); }
  else g.connect(audio.gain);
  src.start(ctx.currentTime + Math.max(wait, 0));
}
function chime(t, q) {                                   // agenda los golpes que vienen, adelantados lo que tarda el parlante
  const lag = audio ? Math.min(audio.ctx.outputLatency || audio.ctx.baseLatency || 0, .3) : 0;
  while (q.next < q.beats.length && q.beats[q.next].t - lag < t + .06) {
    const b = q.beats[q.next++];
    if (b.t > t - .08) knock(b.kind, b.vol, b.t - lag - t, b.pan);
  }
}
function setMute(m) {
  muted = m; store('mudo', m ? '1' : '0');
  $('snd').classList.toggle('off', m);
  $('snd').setAttribute('aria-label', m ? T.unmute : T.mute);
  if (m && audio) audio.gain.gain.value = 0;
}

// ---- Historial: las últimas 10 tiradas, guardadas en este teléfono ----
const KEEP = 10;
let past = [];
try {
  past = (JSON.parse(store('tiradas')) || []).filter(r => r.t > 0 && Array.isArray(r.d) && r.d.length)
    .map(r => ({ t: +r.t, d: r.d.slice(0, MAX).map(([v, i]) => [Math.min(6, Math.max(1, v | 0)), i ? 1 : 0]) })).slice(0, KEEP);
} catch (e) { past = []; }
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const mini = ([v, ice]) => `<svg viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="7" fill="${ice ? '#9ad6f0' : '#f3e6cc'}"/>${
  PIPS[v].map(i => `<circle cx="${7.5 + i % 3 * 7.5}" cy="${7.5 + Math.floor(i / 3) * 7.5}" r="2.7" fill="${ice ? '#0d3f57' : '#1d1512'}"/>`).join('')}</svg>`;
function when(t) {
  const d = new Date(t), today = new Date().toDateString() === d.toDateString();
  return today ? `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` : `${d.getDate()}/${d.getMonth() + 1}`;
}
function list() {
  $('rows').innerHTML = past.map(r => {
    const sum = r.d.reduce((a, [v]) => a + v, 0), txt = r.d.map(([v, i]) => v + (i ? ' ' + T.frozen : '')).join(', ');
    return `<li><time>${when(r.t)}</time><span class="row" role="img" aria-label="${txt}">${r.d.map(mini).join('')}</span><b>${sum}</b></li>`;
  }).join('');
  $('none').hidden = past.length > 0; $('wipe').hidden = !past.length;
}
function note(t = Date.now()) {
  const d = [...dice].sort((a, b) => toPx(view, a.p)[0] - toPx(view, b.p)[0]).map(d => [d.val, d.ice ? 1 : 0]);
  past = [{ t, d }, ...past].slice(0, KEEP);
  store('tiradas', JSON.stringify(past));
  if ($('log').open) list();
}
function holdFor(el, done, short, ms = 600) {         // botón que solo actúa manteniéndolo apretado
  let timer = 0;
  const begin = () => { if (isDead(el)) return; clearTimeout(timer); el.classList.add('hold'); timer = setTimeout(() => { timer = 0; el.classList.remove('hold'); done(); }, ms); };
  const stop = tell => { if (!timer) return; clearTimeout(timer); timer = 0; el.classList.remove('hold'); if (tell) short(); };
  const key = e => e.key === 'Enter' || e.key === ' ';
  el.addEventListener('pointerdown', e => { if (e.isPrimary && !e.button) begin(); });
  el.addEventListener('pointerup', () => stop(true));
  for (const n of ['pointerleave', 'pointercancel', 'blur']) el.addEventListener(n, () => stop(false));
  el.addEventListener('keydown', e => { if (key(e)) { e.preventDefault(); if (!e.repeat) begin(); } });
  el.addEventListener('keyup', e => { if (key(e) && timer) { e.preventDefault(); stop(true); } });
  el.addEventListener('click', e => { if (e.detail === 0) done(); });   // lectores de pantalla
  el.addEventListener('contextmenu', e => e.preventDefault());
}

function toast(text, ms) {                             // solo cuando un gesto no hace nada, para que no parezca colgada
  if (tour) return;
  $('toast').textContent = text; $('toast').classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), ms);
}

let stocked = false;                                   // ya se guardó todo para usarla sin internet
function announce() {                                 // lo avisa una sola vez, sin pisar la bienvenida
  if (!stocked || tour || store('sin-red') === '1') return;
  store('sin-red', '1'); toast(T.offline, 4000);
}

// ---- Bienvenida: se aprende haciendo, una sola vez por teléfono ----
const GUIDES = {
  main: { key: 'guia', steps: [
    { on: 'roll', move: 'tap', text: () => dice.length > 1 ? T.rollMany : T.rollOne },
    { on: 'freeze', move: 'hold', text: () => dice.length > 1 ? T.freezeMany : T.freezeOne },
    { on: 'melt', move: 'hold', text: () => T.release }] },
  cup: { key: 'guia-cubilete', steps: [
    { on: 'hidden', move: 'tap', text: () => dice.length > 1 ? T.hiddenMany : T.hiddenOne },
    { on: 'peek', move: 'hold', text: () => T.peek },
    { on: 'reveal', move: 'swipe', text: () => T.reveal }] }
};
let tour = null;
function welcome(name) {
  tour = { ...GUIDES[name], i: 0 };
  document.body.classList.add('tour');
  $('coach').classList.remove('ok'); clearTimeout(welcome.t);
  coach();
}
function coach() {                                    // cartel del paso actual y dedo sobre el lugar del gesto
  if (!tour) return;
  const { steps, i } = tour, step = steps[i], text = $('coach').querySelector('p'), t = step.text();
  $('coach').hidden = false;
  if (text.textContent !== t) text.textContent = t;
  $('coach').querySelector('span').innerHTML = steps.map((_, j) => `<i class="${j <= i ? 'on' : ''}"></i>`).join('');
  const f = $('finger');
  f.hidden = !!busy() || cup.peek || !!drag;
  if (f.className !== step.move) f.className = step.move;
  const d = step.on === 'melt' && dice.find(d => d.ice) || dice[0], c = frame(dice.length);
  const [x, y] = cup.down ? toPx(c, [0, cupAt().h * .6, cupAt().z]) : toPx(c, spotOf(d));
  f.style.left = x + 'px'; f.style.top = y + 'px';
}
function did(what) {
  if (!tour) return;
  const skipped = what === 'reveal' && tour.steps[tour.i].on === 'peek';   // destapó sin espiar: ya entendió
  if (tour.steps[tour.i].on !== what && !skipped) return coach();
  if (skipped || ++tour.i >= tour.steps.length) endTour(true); else coach();
}
function endTour(ok) {
  if (!tour) return;
  store(tour.key, '1'); tour = null;
  document.body.classList.remove('tour');
  $('finger').hidden = true;
  $('coach').hidden = !ok;
  setTimeout(announce, ok ? 1500 : 0);
  if (!ok) return;
  $('coach').classList.add('ok'); $('coach').querySelector('p').textContent = T.done;
  welcome.t = setTimeout(() => { $('coach').hidden = true; }, 1300);
}

// ---- Cubilete: tirar tapado, espiar y mostrar ----
// L = 0 apoyado sobre los dados, 1 = fuera de la pantalla
const cup = { on: false, down: false, peek: false, L: 1, dx: 0, dz: 0, up: 0, dir: null, when: 0 };   // dx, dz, up: arrastre; dir: hacia dónde sale
let shake = null;
const busy = () => run || shake;
const ease = f => { f = Math.min(Math.max(f, 0), 1); return f * f * (3 - 2 * f); };
const ringOf = n => n < 2 ? 0 : n > 5 ? 2.86 : 1.43 / Math.sin(Math.PI / n);
function cupAt() {
  const n = dice.length, r = ringOf(n) + 1.5, h = 2.4 + .75 * r, z = .3 * h;
  if (cup.L >= 1) return { p: [0, 0, 0], r: 0, h, z };
  const [ex, ez] = cup.dir || [0, -1], x0 = cup.dx, z0 = z + cup.dz;
  let far = 0;                                        // cuánto tiene que viajar para salir de la pantalla
  for (; far < 80; far += .5) {
    const [x, , k] = toPx(view, [x0 + ex * far, 3.2, z0 + ez * far]), low = toPx(view, [x0 + ex * far, 3.2, z0 + ez * far + r])[1];
    if (low < -20 || x + r * k < -20 || x - r * k > W + 20) break;
  }
  // al espiar sube y se va; al deslizarlo sigue el envión del dedo
  const go = far * (cup.dir ? 1 - (1 - cup.L) ** 2 : ease((cup.L - .3) / .7));
  return { p: [x0 + ex * go, Math.max(cup.up, ease(cup.L / .45) * 3.2), z0 + ez * go], r, h, z };
}
function nest() {                                     // los dados quedan juntos, entran justo debajo
  const n = dice.length, R = ringOf(n), k = n > 5 ? 5 : n, a0 = rnd(0, 7), { z } = cupAt();
  const p = Array.from({ length: k }, (_, i) => [Math.cos(a0 + i * 2 * Math.PI / k) * R, 1, z + Math.sin(a0 + i * 2 * Math.PI / k) * R]);
  if (n > 5) p.push([0, 1, z]);
  const far = (d, q) => (d.p[0] - q[0]) ** 2 + (d.p[2] - q[2]) ** 2;
  for (let again = true; again;) {                    // intercambia lugares mientras acorte camino: así no se cruzan
    again = false;
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++)
      if (far(dice[i], p[j]) + far(dice[j], p[i]) < far(dice[i], p[i]) + far(dice[j], p[j]) - 1e-6) { [p[i], p[j]] = [p[j], p[i]]; again = true; }
  }
  return p;
}
const DROP = .42, STIR = 1.25, REST = .2;
function rollHidden() {
  const loose = dice.filter(d => !d.ice).length, beats = [{ kind: 'wood', t: DROP, vol: .6, pan: 0 }];
  for (let t = DROP + .08; t < DROP + STIR; t += rnd(.03, .09) * (loose > 2 ? 1 : 1.5))
    beats.push({ kind: loose > 1 && Math.random() < .55 ? 'dice' : 'wood', t, vol: rnd(.12, .38), pan: rnd(-.3, .3) });
  beats.push({ kind: 'wood', t: DROP + STIR + .05, vol: .75, pan: 0 });
  if (tween) tween.to = null;
  shake = { t0: 0, next: 0, beats, from: dice.map(d => d.p), to: nest(), mixed: false };
  full = false; say(''); report(); lock();
  if (still.matches) { mix(); settled(); }
  wake();
}
function mix() {                                      // el sorteo, ya con los dados tapados
  shake.mixed = true; rolled();
  dice.forEach((d, i) => {
    d.p = shake.to[i];
    if (d.ice) return;
    d.val = d6(); d.rolled = true;
    d.q = mul(turn(Y, Math.floor(rnd(0, 4)) * H + rnd(-.5, .5)), UP[d.val]);
  });
  save();
}
function stir(now) {
  shake.t0 = shake.t0 || now;
  const t = (now - shake.t0) / 1000;
  chime(t, shake);
  if (t < DROP) {
    const f = ease(t / (DROP * .8));
    dice.forEach((d, i) => d.p = lerp(shake.from[i], shake.to[i], f));
    cup.L = 1 - t / DROP;
    return;
  }
  cup.L = 0;
  if (!shake.mixed) mix();
  const u = t - DROP, amp = ease(u / .15) * ease((STIR - u) / .25);
  cup.dx = Math.sin(u * 25) * .5 * amp; cup.dz = Math.cos(u * 19) * .32 * amp;
  if (u > STIR + REST) settled();
}
function settled() {
  shake = null; full = true;
  Object.assign(cup, { down: true, peek: false, L: 0, dx: 0, dz: 0, up: 0, dir: null, when: Date.now() });
  report(); lock(); did('hidden'); say(T.covered);
}
function peek(yes) {
  if (cup.peek === yes || yes && !cup.down) return;
  cup.peek = yes; report(); wake();
  if (yes) coach(); else did('peek');
}
let drag = null;
// Vale cualquier dirección menos hacia abajo (con 12 grados de tolerancia para los costados)
const goesUp = (x, y) => y <= Math.abs(x) * .21;
function pull(e) {                                    // el cubilete sigue al dedo
  const x = e.clientX - drag.x, y = Math.min(e.clientY - drag.y, 0), k = view.k;
  cup.dx = x / k; cup.dz = y / k / .85; cup.up = Math.max(.01, Math.min(Math.hypot(x, y) / k * 1.6, 3.2));
  wake();
}
function letGo(e) {
  const d = drag; drag = null; wake();
  if (!d || !e) return;
  const x = e.clientX - d.x, y = e.clientY - d.y, l = Math.hypot(x, y), fast = l / Math.max(performance.now() - d.t, 1);
  if (goesUp(x, y) && (l > 60 || l > 26 && fast > .35)) reveal(unit([x, Math.min(y, 0) / .85]));
}
function reveal(dir = [0, -1]) {
  if (!cup.down) return;
  Object.assign(cup, { down: false, peek: false, dir });
  note(cup.when); report(); lock(); tell(); did('reveal'); wake();
}

// ---- Congelar ----
const HOLD = 500;
let press = null, mute = false;
function drop() { if (press) { clearTimeout(press.timer); press = null; wake(); } }
function freeze(d) {
  if (busy() || cup.down) return;
  if (!d.rolled) return toast(T.rollFirst, 2200);
  d.ice = !d.ice;
  say(`${d.val} ${d.ice ? T.frozen : T.loose}`);
  report(); lock(); did(d.ice ? 'freeze' : 'melt'); wake();
}
function melt() {
  if (busy() || cup.down) return;
  dice.forEach(d => d.ice = false);
  say(T.allLoose);
  report(); lock(); wake();
}

// ---- La mesa queda guardada: si el teléfono cierra la app, se sigue donde estaba ----
const FORMAT = 1;                                     // subirlo si cambia lo que se guarda: lo de otro formato se descarta
function save() {                                     // una tirada en curso se guarda ya terminada: el resultado se sortea al empezar
  const to = tween && tween.to, hid = !!shake;
  const at = (d, i) => {
    const o = run && run.all[i];
    return o && !o.stone ? { p: [o.x, rest(o.q1), o.z], q: o.q1 } : { p: to ? to[i] : d.p, q: d.q };
  };
  store('mesa', JSON.stringify({ v: FORMAT, t: Date.now(), full: full || !!busy(), run: !!run,
    cup: [cup.on, cup.down || hid, hid ? Date.now() : cup.when],
    d: dice.map((d, i) => ({ val: d.val, ice: !!d.ice, rolled: !!d.rolled, ...at(d, i) })) }));
}
function saved() {
  try {
    const m = JSON.parse(store('mesa')), nums = (a, n) => Array.isArray(a) && a.length === n && a.every(x => Number.isFinite(x) && Math.abs(x) < 99);
    const good = d => nums(d.p, 3) && nums(d.q, 4) && Math.hypot(...d.q) > .5 && (!d.rolled || [1, 2, 3, 4, 5, 6].includes(d.val));
    if (store('guia') === '1' && (m.v || 1) === FORMAT && m.t > 0 && Array.isArray(m.cup) && m.d.length > 0 && m.d.length <= MAX && m.d.every(good)) return m;
  } catch (e) {}
  return null;
}
function restore(m) {
  dice = m.d.map(d => ({ ...d, q: unit(d.q), cold: d.ice ? 1 : 0 }));
  const all = m.d.every(d => d.rolled), [on, down, when] = m.cup;
  full = !!m.full && all;
  Object.assign(cup, { on: !!on, down: !!down && full, when: +when || Date.now() });
  cup.L = cup.down ? 0 : 1;
}
let tipT = 0;
function nudge() {                                    // avisa dónde y cómo se descongela
  thaw.classList.remove('blink'); void thaw.offsetWidth; thaw.classList.add('blink');
  $('tip').classList.add('on'); clearTimeout(tipT); tipT = setTimeout(() => $('tip').classList.remove('on'), 1600);
}

// ---- Tirada: se calcula entera antes de mostrarla ----
const HOPS = [[.62, 3.1], [.46, 1.35], [.32, .5], [.17, .06]];   // segundos y altura de cada salto
const STEP = 1 / 120, HIT = 2.8, WOB = .3;           // para chocar, cada dado cuenta como una esfera

function lands(c, n, set = [], wide = false) {                      // lugares de caída separados entre sí y de los congelados
  const got = [...set];
  for (let i = 0; i < 80 && got.length < n; i++) {
    const p = spot(c, wide ? 9 : n);
    if (got.every(g => Math.hypot(p[0] - g[0], p[2] - g[2]) > 2.85)) got.push(p);
  }
  return got.length === n ? got.slice(set.length) : null;
}
function scatter(c, n) {                              // igual, pero siempre encuentra: va cediendo la separación
  for (let gap = 2.86; ; gap *= .998) {
    const got = [];
    for (let i = 0; i < 80 && got.length < n; i++) {
      const p = spot(c, 9);
      if (fits(c, p) && got.every(g => Math.hypot(p[0] - g[0], p[2] - g[2]) > gap)) got.push(p);
    }
    if (got.length === n || gap < .1) return got;
  }
}
function toss(c, hold) {
  const n = dice.length, goals = lands(c, n, dice.filter(d => d.ice).map(d => d.p), hold);
  if (!goals) return null;
  const mx = dice.reduce((s, d) => s + d.p[0], 0) / n, mz = dice.reduce((s, d) => s + d.p[2], 0) / n;
  const aim = o => { const l = Math.hypot(o.vx, o.vz); if (l > .05) o.ax = [o.vz / l, 0, -o.vx / l]; };
  const all = dice.map(d => {
    const a = n > 1 ? Math.atan2(mz - d.p[2], mx - d.p[0]) + rnd(-.9, .9) : rnd(0, 7), v = n > 1 ? rnd(1.6, 4) : rnd(1.2, 2);
    const o = { x: d.p[0], z: d.p[2], vx: Math.cos(a) * v, vz: Math.sin(a) * v, h: 0, hop: 0, t: 0, hit: false, end: 0,
                slow: rnd(.94, 1.08), high: rnd(.85, 1.12), w: rnd(8.5, 12), Q: [0, 0, 0, 1], ax: X, rec: [] };
    if (d.ice) return { ...o, vx: 0, vz: 0, end: 1, stone: true };
    aim(o);
    o.rec.push([o.x, o.z, 0, o.Q]);
    return o;
  });
  let hits = 0;
  const beats = [], beat = (kind, s, x, vol) => beats.push({ kind, t: s * STEP, vol, pan: Math.max(-.6, Math.min(.6, (x - c.x) * c.k / W * 1.6)) });
  for (let s = 1; s < 400 && all.some(o => !o.end); s++) {
    for (const o of all) {
      if (o.end) continue;
      o.t += STEP;
      let len = HOPS[o.hop][0] * o.slow;
      if (o.t >= len) {
        o.t -= len; o.hop++;
        beat('wood', s, o.x, [.9, .55, .32, .2][o.hop - 1] * rnd(.85, 1.1));
        if (o.hop === 4) { o.end = s; o.h = 0; o.rec.push([o.x, o.z, 0, o.Q]); continue; }
        if (o.hop === 1 && !o.hit) {                  // pica y sale para otro lado
          const far = g => Math.hypot(g[0] - o.x, g[2] - o.z);
          const p = goals.splice(goals.indexOf(goals.reduce((a, b) => far(b) < far(a) ? b : a)), 1)[0];
          o.vx = (p[0] - o.x) / .75 / o.slow; o.vz = (p[2] - o.z) / .75 / o.slow;
        } else { const m = o.hop === 3 ? .55 : .7; o.vx *= m; o.vz *= m; }
        if (o.hop === 3) o.w = 7.4;
        aim(o);
        len = HOPS[o.hop][0] * o.slow;
      }
      const f = o.t / len;
      o.h = 4 * HOPS[o.hop][1] * o.high * f * (1 - f);
      const x = o.x, z = o.z, was = hold && fits(c, [x, 1, z]);
      o.x += o.vx * STEP; o.z += o.vz * STEP;
      if (was && !fits(c, [o.x, 1, o.z])) { o.x = x; o.z = z; o.vx *= -.4; o.vz *= -.4; }
      o.Q = unit(mul(turn(o.ax, o.w * STEP), o.Q));
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = all[i], b = all[j], dx = b.x - a.x, dz = b.z - a.z, dy = b.h - a.h, r = Math.hypot(dx, dz);
      if (a.stone && b.stone || dx * dx + dz * dz + dy * dy >= HIT * HIT) continue;
      if (a.end && !a.stone || b.end && !b.stone || r < .3) return null;
      const nx = dx / r, nz = dz / r, push = (Math.sqrt(HIT * HIT - dy * dy) - r) / 2 + 1e-4;
      const wa = a.stone ? 0 : b.stone ? 2 : 1, wb = 2 - wa;   // un congelado no se mueve: el otro se lleva todo
      a.x -= nx * push * wa; a.z -= nz * push * wa; b.x += nx * push * wb; b.z += nz * push * wb;
      const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (vn <= 0) continue;
      if (vn > .35) beat('dice', s, (a.x + b.x) / 2, Math.min(.18 + vn * .12, .8));
      const im = vn * .92;                            // choque casi elástico entre masas iguales
      a.vx -= im * wa * nx; a.vz -= im * wa * nz; b.vx += im * wb * nx; b.vz += im * wb * nz;
      for (const o of [a, b]) if (!o.stone) { o.hit = true; aim(o); if (o.hop < 3) o.w = rnd(8.5, 13); }
      if (vn > .8) hits++;
    }
    for (const o of all) if (!o.end) o.rec.push([o.x, o.z, o.h, o.Q]);
  }
  for (let i = 0; i < n; i++) {
    if (!all[i].end || !all[i].stone && !fits(c, [all[i].x, 1, all[i].z])) return null;
    for (let j = 0; j < i; j++) if (!(all[i].stone && all[j].stone) && Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) < 2.6) return null;
  }
  return { all, hits, beats };
}
function plan() {
  const n = dice.length, t0 = performance.now(), c = frame(n);
  const crash = n > 1 && Math.random() < .85;         // casi siempre alguno choca
  const out = r => {                                  // cuánto se asoma fuera de la pantalla en pleno salto
    let o = 0;
    for (const { rec } of r.all) for (let i = 0; i < rec.length; i += 6) {
      const [x, y, k] = toPx(c, [rec[i][0], 1.2 + rec[i][2], rec[i][1]]), m = 1.2 * k;
      o = Math.max(o, (m - x) / k, (x + m - W) / k, (m - y) / k, (y + m - Hh) / k);
    }
    return o;
  };
  let best = null, score = 1e9;
  for (let i = 0; i < 40000; i++) {
    const ms = performance.now() - t0, r = toss(c, ms > 15);   // si cuesta, el borde de la mesa los frena
    if (r) {
      const s = out(r) + (crash && !r.hits ? 1 : 0);
      if (s < score) { best = r; score = s; }
    }
    if (best && (score < .15 || ms > 40)) break;
  }
  return best;
}

function pose(t) {                                    // ubica todos los dados en el instante t; true cuando terminó
  let done = true;
  run.all.forEach((o, i) => {
    if (o.stone) return;
    const d = dice[i], T = o.end * STEP, m = Math.min(t / 1.05, 1);
    if (t < T) {
      const s = t / STEP, k = Math.floor(s), a = o.rec[k], b = o.rec[k + 1], f = s - k;
      d.q = mul(blend(a[3], b[3], f), mul(o.q0, blend([0, 0, 0, 1], o.fix, m * m * (3 - 2 * m))));
      d.p = [a[0] + (b[0] - a[0]) * f, rest(d.q) + a[2] + (b[2] - a[2]) * f, a[1] + (b[1] - a[1]) * f];
      done = false;
    } else {                                          // cayó plano: se hamaca apenas y queda
      const w = Math.min((t - T) / WOB, 1);
      d.q = w < 1 ? mul(turn(o.ax, .09 * Math.abs(Math.sin(w * Math.PI * 2)) * (1 - w) ** 2), o.q1) : o.q1;
      d.p = [o.x, rest(d.q), o.z];
      if (w < 1) done = false;
    }
  });
  return done;
}
function roll() {
  if (busy()) return;
  if (cup.down) return toast(T.covered, 2200);
  drop(); wakeAudio();
  if (dice.every(d => d.ice)) return nudge();
  if (cup.on) return rollHidden();
  const r = plan();
  if (!r) return;
  rolled();
  dice.forEach((d, i) => {
    const o = r.all[i];
    if (o.stone) return;
    d.val = d6(); d.rolled = true;
    o.q0 = d.q;
    o.q1 = mul(turn(Y, Math.floor(rnd(0, 4)) * H + rnd(-.5, .5)), UP[d.val]);
    // giro propio que, sumado a la voltereta, hace que termine con `val` hacia arriba
    const e = mul(o.rec[o.end][3], o.q0);
    o.fix = mul([-e[0], -e[1], -e[2], e[3]], o.q1);
  });
  if (tween) tween.to = null;                         // si se estaban corriendo, salen desde donde están
  run = { all: r.all, hits: r.hits, t0: 0, next: 0, beats: r.beats.sort((a, b) => a.t - b.t) };
  full = false; report(); say(''); lock();
  if (still.matches) { pose(99); finish(); knock('wood', .7); } else wake();
}
function tell() {
  const v = [...$('nums').children].map(b => b.textContent), t = $('sum').textContent;
  say(v.length ? `${v.join(', ')}. ${T.sum} ${t}` : t);
}
function finish() {
  run = null; full = true; lock(); report(); note(); tell();
  did('roll');
  const c = frame(dice.length), to = tidy(c, dice);   // solo si la ventana cambió de tamaño en pleno tiro
  if (to) goTo(c, to);
  if ($('score').open) paint();
}

// ---- Cantidad de dados ----
// Apagado sin `disabled`: sobre un botón deshabilitado, el iPhone toma el doble toque como zoom
const panel = d => { d.showModal(); d.focus(); };          // el foco va al panel: si no, el iPhone recuadra la X
const dead = (el, yes) => el.setAttribute('aria-disabled', !!yes), isDead = el => el.getAttribute('aria-disabled') === 'true';
function lock() {
  const off = !!busy() || cup.down, b = $('hide');
  dead(more, off || dice.length >= MAX);
  dead(less, off || dice.length <= 1 || dice.every(d => d.ice));
  dead(b, !!busy()); b.classList.toggle('on', cup.on);
  if (cup.down) b.removeAttribute('aria-pressed'); else b.setAttribute('aria-pressed', cup.on);
  b.setAttribute('aria-label', cup.down ? T.uncover : T.cup);
  dead(thaw, off); thaw.hidden = !dice.some(d => d.ice);
  coach();
  if (thaw.hidden) { $('tip').classList.remove('on'); thaw.classList.remove('blink'); }
  if (!shake) save();                                 // tapados todavía no hay resultado: guarda mix()
}
function changed(c, to) {
  store('dados', dice.length);
  full = false; goTo(c, to); report(); say(''); lock();
}
function settle() { if (tween && tween.to) dice.forEach((d, i) => d.p = tween.to[i]); }   // termina un corrimiento a medias
function add() {
  if (busy() || cup.down || dice.length >= MAX) return;
  drop(); settle();
  const n = dice.length + 1, c = frame(n);
  let to = tidy(c, dice), p = null;
  for (let i = 1; !p; i++) {
    const s = spot(c, 9);
    if ((to || dice.map(d => d.p)).every(q => Math.hypot(s[0] - q[0], s[2] - q[2]) > 2.9) && fits(c, s)) p = s;
    else if (i % 400 === 0) { const g = scatter(c, n); p = g.pop(); to = g; }
  }
  dice.push({ q: free(), p, val: 0, cold: 0 });
  changed(c, to && [...to, p]);
}
function remove() {
  if (busy() || cup.down || dice.length <= 1 || dice.every(d => d.ice)) return;
  drop(); settle();
  dice.splice(dice.map(d => !d.ice).lastIndexOf(true), 1);   // el último suelto
  const c = frame(dice.length);
  changed(c, tidy(c, dice));
}
function size() {
  W = cv.clientWidth; Hh = cv.clientHeight;
  if (Hh) document.documentElement.style.setProperty('--h', Hh + 'px');
  const e = getComputedStyle($('edge'));
  edge = { t: parseFloat(e.paddingTop) || 0, r: parseFloat(e.paddingRight) || 0, b: parseFloat(e.paddingBottom) || 0, l: parseFloat(e.paddingLeft) || 0 };
  if (!W || !Hh) return;
  area = { l: 6 + edge.l, r: W - (Hh <= 520 ? 136 : 72) - edge.r, t: 8 + edge.t, b: Hh - out.offsetHeight - edge.b };
  area.cx = (area.l + area.r) / 2; area.cy = (area.t + area.b) / 2;
  // separados de la columna de arriba; en un celu bajo, lo que se pueda sin que el candado caiga sobre los números
  $('ctl').style.top = (Hh <= 520 ? area.cy : Math.max(area.cy, Math.min(Math.max(area.b - 137, 346 + edge.t), 376 + edge.t))) + 'px';
  settle(); tween = null;
  view = frame(dice.length);
  const to = !busy() && !cup.down && tidy(view, dice);
  if (to) dice.forEach((d, i) => d.p = to[i]);
  res(1); draw(); report(); coach();
  if (busy()) wake();
}
const hit = e => dice.map(d => { const [x, y, k] = toPx(view, d.p); return [Math.hypot(e.clientX - x, e.clientY - y) / Math.max(44, 1.45 * k), d]; })
  .filter(a => a[0] < 1).sort((a, b) => a[0] - b[0]).map(a => a[1])[0];

// ---- Anotador: guarda puntos, muestra reglas y prepara la mesa. No sabe de turnos ni de tiros ----
const LIVES = 3, MOST = 6, TEAM = 6, NAME = 8;        // vidas del mentiroso: las de siempre y el máximo; máximo de jugadores y de letras por nombre
const GAMES = [                                       // n y cup: cómo queda la mesa al elegirlo. Nombres y reglas, en i18n.json
  { id: 'libre', kind: 'sum' }, { id: 'generala', n: 5, kind: 'cat' }, { id: 'diezmil', n: 6, kind: 'sum' }, { id: 'mentiroso', n: 5, cup: true, kind: 'lives' },
  { id: 'chancho', n: 1, kind: 'sum' }, { id: 'barco', n: 5, kind: 'sum' }, { id: 'alto', n: 2, kind: 'sum' }].map(g => ({ ...g, ...T.games[g.id] }));
const at = (t, n) => t.replace('{n}', n);
const CATS = [...[1, 2, 3, 4, 5, 6].map(n => ({ n, name: at(T.ones, n), opts: [1, 2, 3, 4, 5].map(k => k * n) })),
  ...T.cats.map((name, i) => ({ name, long: i > 3 ? T.double : name, opts: [[20, 25], [30, 35], [40, 45], [50], [100]][i] }))];
const NF = new Intl.NumberFormat([document.documentElement.lang, 'es'], { useGrouping: 'always' });   // Chrome no trae euskera: sin el segundo, usaría la coma
const num = n => (n < 0 ? '−' : '') + NF.format(Math.abs(n));
const safe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let names = ['', ''], book = { id: 'libre', s: [] }, used = true;   // used: la tirada a la vista ya se anotó, o es de antes de empezar
try { const a = JSON.parse(store('nombres')); if (Array.isArray(a) && a.length) names = a.slice(0, TEAM).map(n => String(n).slice(0, NAME)); } catch (e) {}
try {
  const { used: u, ...b } = JSON.parse(store('anotador')), g = GAMES.find(g => g.id === b.id), int = v => Number.isInteger(v);
  if (g && Array.isArray(b.s) && (g.kind === 'lives' ? b.max > 0 && b.max <= MOST && b.s.every(v => int(v) && v >= 0 && v <= b.max) : b.s.every(s => Array.isArray(s) && s.every(v => v === null || int(v))))) { book = b; used = u !== false; }
} catch (e) {}
let lives = Math.min(MOST, Math.max(1, +store('vidas') || LIVES));   // con cuántas se arranca: recuerda la última elección
const gameOf = id => GAMES.find(g => g.id === id), game = () => gameOf(book.id);
const blank = () => game().kind === 'lives' ? book.max : [];
const has = i => game().kind === 'lives' ? book.s[i] !== book.max : book.s[i].some(v => v != null);
const played = () => names.some((_, i) => has(i));
const total = i => game().kind === 'lives' ? book.s[i] : book.s[i].reduce((a, v) => a + (v || 0), 0);
const called = i => names[i] || at(T.player, i + 1), brief = i => names[i] || at(T.seat, i + 1);
const even = () => { while (book.s.length < names.length) book.s.push(blank()); book.s.length = names.length; };
even();
const leads = i => { const t = names.map((_, j) => total(j)), top = Math.max(...t); return played() && t[i] === top && t.some(v => v < top); };

function keep() {
  store('nombres', JSON.stringify(names)); store('anotador', JSON.stringify({ ...book, used }));
  $('tally').classList.toggle('on', book.id !== 'libre' || played());
}
function rolled() { used = false; keep(); }
function hints() {                                    // lo que valen los dados de la mesa en cada categoría
  if (used || !full || busy() || cup.down || dice.length !== 5) return [];
  const c = [0, 0, 0, 0, 0, 0, 0], got = Array(11).fill(0);
  dice.forEach(d => c[d.val]++);
  for (let n = 1; n < 7; n++) got[n - 1] = c[n] * n;
  const top = Math.max(...c), run5 = [[1, 2, 3, 4, 5], [2, 3, 4, 5, 6], [1, 3, 4, 5, 6]].some(r => r.every(n => c[n]));
  if (run5) got[6] = 20;
  if (top === 3 && c.includes(2)) got[7] = 30;
  if (top >= 4) got[8] = 40;
  if (top === 5) { got[9] = 50; if (book.s.some(s => s[9] > 0)) got[10] = 100; }
  return got;
}

const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3C5.5 15.6 3 12.5 3 9a4.7 4.7 0 0 1 9-2 4.7 4.7 0 0 1 9 2c0 3.5-2.5 6.6-9 11.3z"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
// Medir y ajustar en el cuadro siguiente: hacerlo dentro del ResizeObserver da el error "ResizeObserver loop"
const soon = f => { let q = 0; return () => { if (!q) q = requestAnimationFrame(() => { q = 0; f(); }); }; };
function tier() {                                     // si algún nombre no entra en su columna, se alternan en dos alturas
  const wide = [...$('sheet').querySelectorAll('th .who span')].some(s => {
    const r = document.createRange(); r.selectNodeContents(s);
    return r.getBoundingClientRect().width > s.closest('th').clientWidth - 6;
  });
  $('sheet').classList.toggle('tier', wide);
}
let picking = false;                                  // la lista de juegos está a la vista, en lugar de la planilla
function paint() {
  const g = game(), on = played();
  $('game').querySelector('span').textContent = g.name;
  $('game').setAttribute('aria-expanded', picking);
  $('how').hidden = !g.rules;
  $('end').hidden = g.id === 'libre' && !on;
  $('games').hidden = !picking; $('sheet').hidden = picking;
  $('games').innerHTML = (on ? `<p>${T.locked}</p>` : '') + GAMES.map(o =>
    `<div><button type="button" data-go="${o.id}" aria-disabled="${on && o !== g}"${o === g ? ' aria-current="true"' : ''}><b>${o.name}</b><small>${o.n ? o.n > 1 ? at(o.cup ? T.dieCup : T.dieMany, o.n) : T.dieOne : T.asIs}</small></button>${o.rules ? `<button type="button" class="pill" data-rules="${o.id}" aria-label="${T.rules}: ${o.name}">${T.rules}</button>` : ''}</div>`).join('');
  const head = `${names.map((_, i) => `<th scope="col"><button type="button" class="who${leads(i) ? ' lead' : ''}" data-who="${i}" aria-label="${safe(called(i))}: ${num(total(i))}${leads(i) ? ', ' + T.first : ''}"><span>${safe(brief(i))}</span><b${Math.abs(total(i)) > 9999 ? ' class="long"' : ''}>${num(total(i))}</b></button></th>`).join('')}`;
  $('sheet').className = `${g.kind} p${names.length}${g.kind === 'lives' ? ' l' + book.max : ''}`;
  if (g.kind === 'lives') {
    $('sheet').innerHTML = `<div class="start"><span>${T.livesEach}</span><button type="button" class="pill" data-lives="-1" aria-disabled="${on || book.max <= 1}" aria-label="${T.livesLess}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button><b role="status">${book.max}</b><button type="button" class="pill" data-lives="1" aria-disabled="${on || book.max >= MOST}" aria-label="${T.livesMore}">${PLUS}</button></div>` + names.map((_, i) => `<div class="life${total(i) ? '' : ' gone'}${leads(i) ? ' lead' : ''}"><button type="button" class="who" data-who="${i}"><span>${safe(called(i))}</span></button><div role="group" aria-label="${safe(called(i))}, ${T.lives}: ${total(i)}">${
      Array.from({ length: book.max }, (_, k) => `<button type="button" class="${k < total(i) ? 'full' : ''}" data-life="${i}" data-up="${k < total(i) ? '' : 1}" aria-label="${k < total(i) ? T.loseLife : T.gainLife}">${HEART}</button>`).join('')}</div><b>${total(i)}</b></div>`).join('');
  } else if (g.kind === 'cat') {
    const h = hints();
    $('sheet').innerHTML = `<table><thead><tr><td></td>${head}</tr></thead><tbody>${CATS.map((c, r) =>
      `<tr${h[r] ? ' class="hot"' : ''}><th scope="row"><span>${c.n ? mini([c.n, 0]) : c.name}</span>${h[r] ? `<i>${h[r]}</i>` : ''}</th>${names.map((_, i) => {
        const v = book.s[i][r]; return `<td><button type="button" data-cell="${i},${r}" aria-label="${safe(called(i))}, ${c.long || c.name}: ${v == null ? T.open : v || T.struck}">${v == null ? '' : v || '<s></s>'}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
  } else {
    const most = Math.max(1, ...book.s.map(s => s.length)), rows = [];
    for (let r = most - 1; r >= 0; r--) rows.push(`<tr><th scope="row">${r + 1}</th>${names.map((_, i) =>
      `<td>${r < book.s[i].length ? `<button type="button" data-cell="${i},${r}" aria-label="${safe(called(i))}, ${at(T.round, r + 1)}: ${num(book.s[i][r])}">${num(book.s[i][r])}</button>` : ''}</td>`).join('')}</tr>`);
    $('sheet').innerHTML = `<table><thead><tr><td></td>${head}</tr><tr class="new"><td></td>${names.map((_, i) => `<td><button type="button" data-cell="${i},${book.s[i].length}" aria-label="${T.write}: ${safe(called(i))}">${PLUS}</button></td>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }
  tier(); keep();
}
function scored() {                                   // al anotar se sueltan los congelados y la tirada deja de resaltarse
  used = true;
  if (dice.some(d => d.ice)) melt();
  paint();
}

// Mesa del juego elegido. En plena tirada espera a que termine
function prepare(n, on) {
  clearTimeout(prepare.t);
  if (busy()) { prepare.t = setTimeout(() => prepare(n, on), 120); return; }
  if (cup.down) reveal();
  dice.forEach(d => d.ice = false);
  while (dice.length < n) add();
  while (dice.length > n) remove();
  cup.on = on; used = true;
  report(); lock(); wake();
}
function choose(id) {
  if (played() && id !== book.id) return;
  picking = false;
  if (id !== book.id) { book = { id, s: [], max: id === 'mentiroso' ? lives : undefined }; even(); const g = game(); if (g.n) prepare(g.n, !!g.cup); }
  paint(); $('score').scrollTop = 0;
}
function rules(id) {
  const g = gameOf(id);
  $('rulesT').textContent = g.name;
  $('law').innerHTML = g.rules.map(r => `<li>${r.replace(/\{(\d+)\}/g, (_, n) => num(+n))}</li>`).join('');
  panel($('rules'));
}

// Hoja chica para anotar o corregir: valores posibles en generala, números en el resto
let slot = null;
function put(i, r) {
  const old = book.s[i][r], g = game();
  slot = { i, r, old, txt: old == null ? '' : String(old) };
  $('put').classList.toggle('keys', g.kind === 'sum');
  if (g.kind === 'cat') {
    const c = CATS[r], h = hints()[r];
    $('putT').textContent = `${called(i)} · ${c.long || c.name}`;
    const served = r > 5 && r < 9;
    $('pad').innerHTML = `<div class="opts">${c.opts.map((v, k) => `<button type="button" data-v="${v}" class="${(old != null ? v === old : v === h) ? 'best' : ''}"><b>${v}</b>${served && k ? `<small>${T.served}</small>` : ''}</button>`).join('')}</div>
      <div class="acts"><button type="button" class="pill" data-v="0">${T.strike}</button>${old != null ? `<button type="button" class="pill" data-v="">${T.clear}</button>` : ''}</div>`;
  } else {
    $('putT').textContent = `${called(i)} · ${at(T.round, r + 1)}`;
    const extra = g.id === 'libre' ? `<button type="button" data-k="-" aria-label="${T.sign}">±</button>` : g.id === 'diezmil' ? '<button type="button" data-k="00">00</button>' : '<span></span>';
    $('pad').innerHTML = `<output id="typed"></output><div class="nums">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join('')}${extra}<button type="button" data-k="0">0</button><button type="button" data-k="x" aria-label="${T.back}"><svg class="x" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h12v14H9l-6-7zM12.5 9.500l5 5M17.5 9.500l-5 5"/></svg></button></div>
      <div class="acts">${old != null ? `<button type="button" class="pill" data-v="">${T.drop}</button>` : ''}<button type="button" class="pill main" id="okay">${T.write}</button></div>`;
    slot.fresh = true; typed();
  }
  panel($('put'));
}
function typed() {
  $('typed').textContent = slot.txt === '' || slot.txt === '-' ? (slot.txt ? '−' : '0') : num(+slot.txt);
  $('typed').classList.toggle('dim', slot.txt === '');
  dead($('okay'), !/\d/.test(slot.txt));
}
function key(k) {
  let t = slot.txt;
  if (k === '-') t = t.startsWith('-') ? t.slice(1) : '-' + t;
  else if (k === 'x') t = t.slice(0, -1);
  else { if (slot.fresh) t = ''; if (t.replace('-', '').length + k.length <= 5) t = (t + k).replace(/^(-?)0+(?=\d)/, '$1'); }
  slot.fresh = false; slot.txt = t; typed();
}
function write(v) {                                   // null = dejar libre; en suma por ronda, quitar esa ronda
  const { i, r } = slot, s = book.s[i];
  if (game().kind === 'cat') { while (s.length < CATS.length) s.push(null); s[r] = v; }
  else if (v == null) s.splice(r, 1); else s[r] = v;
  $('put').close(); scored();
}

// Jugadores: arriba de todo, para que el teclado no los tape
function team(focus = -1) {
  $('roster').innerHTML = names.map((n, i) => `<div><input type="text" maxlength="${NAME}" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${safe(n)}" placeholder="${at(T.player, i + 1)}" aria-label="${T.nickname}, ${at(T.player, i + 1)}" data-i="${i}"><button type="button" data-out="${i}" aria-disabled="${names.length < 2 || has(i)}" aria-label="${T.removeOne}: ${safe(called(i))}"><svg class="x" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button></div>`).join('');
  $('join').hidden = names.length >= TEAM;
  if (!$('who').open) panel($('who'));
  if (focus >= 0) { const f = $('roster').querySelectorAll('input')[focus]; f.focus(); f.select(); }
}
function scoreboard(slowly) {                               // conecta los botones
  $('tally').addEventListener('click', () => { drop(); picking = false; paint(); panel($('score')); $('score').scrollTop = 0; });
  $('game').addEventListener('click', () => { picking = !picking; paint(); $('score').scrollTop = 0; });
  $('how').addEventListener('click', () => rules(book.id));
  $('team').addEventListener('click', () => team());
  slowly($('end'), () => { book = { id: 'libre', s: [] }; even(); picking = false; paint(); $('score').focus(); }, 1500);
  $('score').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || isDead(b)) return;
    const { go, rules: law, who, cell, life, up, lives: step } = b.dataset;
    if (go) choose(go); else if (law) rules(law); else if (who) team(+who); else if (cell) put(...cell.split(',').map(Number));
    else if (step) { book.max = lives = book.max + +step; store('vidas', lives); book.s = names.map(() => book.max); paint(); }   // solo antes de perder la primera
    else if (life) { book.s[life] += up ? 1 : -1; scored(); }
  });
  $('put').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || isDead(b)) return;
    if (b.dataset.k) key(b.dataset.k);
    else if (b.dataset.v != null) write(b.dataset.v === '' ? null : +b.dataset.v);
    else if (b.id === 'okay') write(+slot.txt);
  });
  $('put').addEventListener('keydown', e => {
    if (game().kind !== 'sum' || e.target.closest('button') && e.key === 'Enter') return;
    if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('x'); else if (e.key === 'Enter' && /\d/.test(slot.txt)) write(+slot.txt);
  });
  $('roster').addEventListener('input', e => { names[e.target.dataset.i] = e.target.value.trim(); keep(); });
  $('roster').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  $('roster').addEventListener('click', e => {
    const b = e.target.closest('[data-out]'); if (!b || isDead(b)) return;
    names.splice(b.dataset.out, 1); book.s.splice(b.dataset.out, 1); keep(); team();
  });
  $('join').addEventListener('click', () => { names.push(''); even(); keep(); team(names.length - 1); });
  new ResizeObserver(soon(tier)).observe($('sheet'));
  $('ready').addEventListener('click', () => $('who').close());
  $('who').addEventListener('close', paint);
  $('score').addEventListener('close', () => {       // un juego prendió el cubilete por primera vez: se explica igual que con su botón
    if (cup.on && !cup.down && !busy() && !tour && store('guia-cubilete') !== '1') welcome('cup');
  });
  paint();
}

// ---- Paneles: deslizar hacia abajo para cerrar ----
// Si todo entra, desde cualquier lado. Si hay scroll, solo desde la parte fija de arriba
let ate = false;                                      // el dedo deslizó: el toque que llega al soltar no cuenta
addEventListener('pointerdown', () => { ate = false; }, true);
addEventListener('click', e => { if (ate && e.detail) { ate = false; e.stopPropagation(); e.preventDefault(); } }, true);
function slides(d) {
  const fix = d.querySelector('.fix'), head = d.querySelector('header');
  const fit = () => {
    if (!d.open) return;
    d.classList.toggle('fits', d.scrollHeight <= d.clientHeight + 1);
    d.style.setProperty('--fix', (fix.offsetHeight || head.offsetHeight) + 'px');
  };
  const ro = new ResizeObserver(soon(fit)); ro.observe(d); for (const c of d.children) ro.observe(c); ro.observe(head);
  let g = null, gone = 0;
  const back = () => { d.style.transition = d.style.transform = ''; d.style.removeProperty('--dim'); };
  d.addEventListener('close', () => { clearTimeout(gone); gone = 0; g = null; back(); });
  d.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button || gone) return;
    const b = d.getBoundingClientRect();
    if (e.clientY < b.top || e.clientX < b.left || e.clientX > b.right) return;
    const still0 = e.target.closest(fix.offsetHeight ? '.fix,thead' : 'header,thead');
    if (d.classList.contains('fits') || still0) g = { id: e.pointerId, x: e.clientX, y: e.clientY, el: e.target, on: false, past: [] };
  });
  d.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.on) {
      if (Math.abs(dx) > 12 && Math.abs(dx) > dy || dy < -12) { g = null; return; }
      if (dy < 8) return;
      g.on = ate = true; g.y += 8;
      const b = g.el.closest('button'); if (b) b.dispatchEvent(new Event('pointercancel'));   // corta el que se mantiene apretado
      try { d.setPointerCapture(e.pointerId); } catch (x) {}
    }
    const y = Math.max(e.clientY - g.y, 0), now = performance.now();
    g.past = [...g.past.filter(p => now - p[0] < 100), [now, y]];
    d.style.transition = 'none'; d.style.transform = `translateY(${y}px)`;
    d.style.setProperty('--dim', Math.max(1 - y / d.offsetHeight, 0));
  });
  const end = ok => e => {
    if (!g || e.pointerId !== g.id) return;
    const { on, past } = g, y = on ? Math.max(e.clientY - g.y, 0) : 0; g = null;
    if (!on) return;
    setTimeout(() => { ate = false; }, 350);
    const [t0, y0] = past[0] || [0, y], v = (y - y0) / Math.max(performance.now() - t0, 16);
    if (ok && (y > Math.min(140, d.offsetHeight * .35) || y > 24 && v > .45)) {
      if (still.matches) return d.close();
      d.style.transition = 'transform .18s ease-in'; d.style.transform = 'translateY(100%)'; d.style.setProperty('--dim', 0);
      gone = setTimeout(() => d.close(), 180);
    } else { d.style.transition = still.matches ? '' : 'transform .2s ease-out'; d.style.transform = ''; d.style.removeProperty('--dim'); }
  };
  d.addEventListener('pointerup', end(true)); d.addEventListener('pointercancel', end(false));
}

if (navigator.standalone) document.documentElement.classList.add('app');

try {
  let n = 1;
  try { n = Math.min(MAX, Math.max(1, +localStorage.getItem('dados') || 1)); } catch (e) {}
  const before = saved();
  setup();
  if (before) { restore(before); n = dice.length; }
  size();
  while (dice.length < n) add();
  if (tween) { settle(); view = tween.b; tween = null; }
  if (before && before.run) note(before.t);           // se cortó en plena tirada: faltaba anotarla
  lock();
  addEventListener('resize', size);
  new ResizeObserver(() => { if (cv.clientWidth !== W || cv.clientHeight !== Hh) size(); }).observe(cv);
  let tap = 0;                                        // doble toque fuera de un botón activo: que no haga zoom
  document.addEventListener('touchend', e => {
    const now = e.timeStamp, live = e.target.closest('dialog, a, canvas, button:not([aria-disabled=true])');
    if (!live && now - tap < 500 && e.cancelable) e.preventDefault();
    tap = now;
  }, { passive: false });
  addEventListener('scroll', () => scrollTo(0, 0));   // la página nunca se desplaza
  cv.addEventListener('webglcontextlost', e => e.preventDefault());
  cv.addEventListener('webglcontextrestored', () => { setup(); size(); });
  let spy = 0;                                        // espiar dura lo que dura el dedo apretado
  let grip = null;                                    // dedo apoyado que todavía puede ser toque, espiada o deslizada
  const hush = e => { clearTimeout(spy); grip = null; peek(false); letGo(e && e.type === 'pointerup' ? e : null); };
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, hush);
  document.addEventListener('visibilitychange', hush);
  // Toque corto: tirar. Mantener apretado: congelar o soltar ese dado
  cv.addEventListener('pointerdown', e => {
    mute = false;
    if (busy() || !e.isPrimary || e.button) return;
    if (cup.down) {
      drag = null; grip = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
      clearTimeout(spy); spy = setTimeout(() => { mute = true; grip = null; peek(true); }, 180);
      return;
    }
    const d = hit(e); if (!d) return;
    drop();
    press = { d, x: e.clientX, y: e.clientY, t0: performance.now() };
    press.timer = setTimeout(() => { press = null; mute = true; freeze(d); }, HOLD);
    if (d.rolled) wake();
  });
  addEventListener('pointerup', () => { if (press && performance.now() - press.t0 > 300) mute = true; drop(); });   // a medio apretar no hace nada
  addEventListener('pointercancel', drop);
  addEventListener('blur', drop);
  cv.addEventListener('pointermove', e => {
    if (grip && !drag && e.pointerId === grip.id && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) > 10) {
      clearTimeout(spy); mute = true;                 // se movió antes de espiar: es una deslizada
      if (goesUp(e.clientX - grip.x, e.clientY - grip.y)) { drag = grip; try { cv.setPointerCapture(e.pointerId); } catch (x) {} }
      grip = null;
    }
    if (drag && e.pointerId === drag.id) { pull(e); return; }
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 14) { mute = true; drop(); }
    cv.style.cursor = !busy() && (cup.down || hit(e)) ? 'pointer' : 'default';
  });
  cv.addEventListener('click', e => {
    if (e.detail && mute) { mute = false; return; }
    if (e.detail === 0 || cup.down || hit(e)) roll();
  });
  cv.addEventListener('keydown', e => {               // 1 a 6: congelar por orden de izquierda a derecha
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) cup.down ? peek(true) : roll(); return; }
    const to = { ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (to && cup.down) { e.preventDefault(); reveal(to); }
    const d = [...dice].sort((a, b) => toPx(view, a.p)[0] - toPx(view, b.p)[0])[e.key - 1];
    if (d && !e.repeat) freeze(d);
  });
  cv.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') hush(); });
  cv.addEventListener('blur', hush);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  holdFor(thaw, melt, nudge);
  $('hide').addEventListener('click', e => {
    if (busy()) return;
    if (cup.down) { e.detail ? toast(T.swipeCup, 2200) : reveal(); return; }
    cup.on = !cup.on; lock();
    if (cup.on && store('guia-cubilete') !== '1') welcome('cup');
  });
  const slowly = (el, done, ms) => {                  // con un toque corto, el botón mismo avisa que hay que mantener
    const t = el.firstChild, name = t.textContent; let timer = 0;
    const later = () => { clearTimeout(timer); if (t.textContent !== name) timer = setTimeout(() => { t.textContent = name; }, 1600); };
    holdFor(el, () => { clearTimeout(timer); t.textContent = name; done(); }, () => { t.textContent = T.hold; later(); }, ms);
    for (const n of ['pointerdown', 'keydown']) el.addEventListener(n, () => clearTimeout(timer));   // mientras se aprieta, el texto no cambia
    for (const n of ['pointerup', 'pointerleave', 'pointercancel', 'blur', 'keyup']) el.addEventListener(n, later);
  };
  slowly($('wipe'), () => { past = []; store('tiradas', '[]'); list(); $('log').focus(); });
  $('past').addEventListener('click', () => { drop(); list(); panel($('log')); });
  $('info').addEventListener('click', () => { drop(); panel($('about')); });
  for (const d of ['about', 'qr', 'log', 'score', 'rules', 'put', 'who'].map($)) {   // se cierran con la X o tocando afuera, si el toque también empezó afuera
    let out0 = false;
    if (d.id !== 'who') slides(d);                    // ese baja desde arriba
    const outside = e => { const b = d.getBoundingClientRect(); return e.target === d && (e.clientY < b.top || e.clientY > b.bottom || e.clientX < b.left || e.clientX > b.right); };
    d.querySelector('.shut').addEventListener('click', () => d.close());
    d.addEventListener('pointerdown', e => { out0 = outside(e); });
    d.addEventListener('click', e => { if (out0 && outside(e)) d.close(); out0 = false; });
  }
  scoreboard(slowly);
  $('about').addEventListener('close', () => { $('langs').open = false; });
  $('skip').addEventListener('click', () => endTour(false));
  slowly($('again'), () => {                          // suelta los congelados: que no sea por error
    $('about').close(); store('guia-cubilete', '0');
    if (cup.down) reveal();
    cup.on = false; if (!busy()) melt(); lock();
    welcome('main');
  });
  cv.addEventListener('pointerdown', () => document.body.classList.add('press'));
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => document.body.classList.remove('press'));
  setMute(muted);
  $('snd').addEventListener('click', () => { setMute(!muted); if (!muted) { wakeAudio(); setTimeout(() => knock('wood', .6), 60); } });
  more.addEventListener('click', add);
  less.addEventListener('click', remove);
  if (store('guia') !== '1') welcome('main');
} catch (e) {
  document.body.classList.remove('tour'); tour = null; $('coach').hidden = $('finger').hidden = true;
  // Sin 3D disponible, igual se puede tirar un dado
  console.error(e);
  $('ctl').hidden = $('top').hidden = true;
  $('hint').textContent = T.no3d;
  const plain = () => { $('hint').textContent = ''; out.className = 'on one'; $('sum').textContent = $('say').textContent = d6(); };
  cv.addEventListener('click', plain);
  cv.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); plain(); } });
}

// ---- Instalar y funcionar sin internet ----
const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
let offer = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; $('setup').hidden = false; });
addEventListener('appinstalled', () => { offer = null; $('setup').hidden = true; });
$('setup').addEventListener('click', async () => {
  if (!offer) return;
  $('about').close(); offer.prompt(); await offer.userChoice; offer = null; $('setup').hidden = true;
});
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
$('ios').hidden = !apple || standalone;
// Compartir: el menú del teléfono; si no hay, copia el link; si tampoco se puede, muestra el QR
$('send').addEventListener('click', async () => {
  const url = document.querySelector('link[rel=canonical]').href, text = $('send').querySelector('span');
  if (navigator.share) try {
    return await navigator.share({ title: document.title, url });
  } catch (e) { if (e.name === 'AbortError') return; }   // cerró el menú: no pasa nada
  try {
    await navigator.clipboard.writeText(url);
    text.textContent = T.copied; setTimeout(() => { text.textContent = T.share; }, 1800);
  } catch (e) { if (!$('qr').open) panel($('qr')); }
});
$('code').addEventListener('click', () => panel($('qr')));
$('langs').addEventListener('toggle', () => { if ($('langs').open) $('langs').scrollIntoView({ block: 'end', behavior: still.matches ? 'auto' : 'smooth' }); });
for (const a of $('langs').querySelectorAll('a')) a.addEventListener('click', () => store('idioma', a.dataset.code));
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  sw.ready.then(() => { stocked = true; announce(); });   // solo llega si se guardaron todos los archivos
  // Versión nueva: entra al abrir o al volver a la app, recargando la misma mesa. Si ya se tocó algo, queda para la próxima
  let touched = false;
  for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => { touched = true; }, true);
  const calm = () => !touched && !tour && !busy() && !document.querySelector('dialog[open]');
  sw.register('/sw.js').then(reg => {
    const enter = () => { if (reg.waiting && sw.controller && calm()) reg.waiting.postMessage('entrar'); };
    const watch = w => { if (w) w.addEventListener('statechange', enter); };
    // O entra la que ya está bajada o busca otra, nunca las dos: una búsqueda cortada al cerrarse la página puede trabar las siguientes en Safari
    const look = () => { if (reg.waiting) enter(); else reg.update().catch(() => {}); };
    watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));
    look();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { touched = false; look(); } });
  }).catch(() => {});
  sw.addEventListener('controllerchange', () => { if (calm()) location.reload(); });
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});   // pide que no se borre lo guardado; si no lo conceden, sigue igual
}

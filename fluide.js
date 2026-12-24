'use strict';
/* PRIZM Cast : la peinture liquide (WebGL 2)
   Une seule matière pour tout l'overlay : la nappe du fond, les touches derrière les logos, les traits, et le volet.
   Deux passes : la première calcule la forme et l'épaisseur (des sinus emboîtés, tournés à chaque octave : la couleur s'enroule
   sans bruit), la seconde l'éclaire comme une peinture épaisse : relief, brillance, ombre portée sur le papier.
   Sans WebGL 2, matiere.js garde ses images fixes. */
const FLU = (() => {
  const VS = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  /* la matière : g en points, le long de la coulée (x) et en travers (y) */
  const MATTER = `
vec2 s, s3, sg; float big, mid;
void coil(vec2 g, float t, float wa){
  s = sg = g * vec2(.0021, .0040) + vec2(1.3, 4.1); float fq = 1.; mat2 R = mat2(.7986, .6018, -.6018, .7986), Q = mat2(1., 0., 0., 1.);
  for (int i = 0; i < 8; i++){ vec2 z = Q * s * fq; s += (sin(z.yx + vec2(t * (.25 + .05 * float(i)), float(i) * 2.1)) * wa / fq) * Q; Q = R * Q; fq *= 1.42; if (i == 3) s3 = s; }
  big = .5 + .25 * sin(s3.y * 1.9 + s3.x * .7) + .25 * sin(s3.y * 3.7 - s3.x * 1.1 + 1.);
  mid = .5 + .5 * sin(s.y * 7.3 + s.x * 2.1);
}
/* plis : x épaisseur, y couleur (0 foncé … 1 blanc) */
vec2 folds(){
  float ph = s.y * 3.1 + s.x * 1.2, r1 = 1. - abs(sin(ph)); r1 = 1. - r1 * r1; float r2 = .5 + .5 * sin(s.y * 9. + s.x * 3. + 2. * sin(ph));
  return vec2(26. + 44. * r1 + 7. * r2 + 12. * sin(s3.x * 1.7), .5 + .5 * sin(ph * .5 + .6 * sin(s3.x * 1.3)));
}
float dome(float f, float w){ float x = clamp(f / w, 0., 1.); return sqrt(1. - (1. - x) * (1. - x)); }
float smax(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * .25; }`;
  const LIGHT = `
float cov(float f){ return clamp(.5 + f / clamp(fwidth(f), 1e-3, 8.), 0., 1.); }   // plafond : la distance aux lettres saute d'un coup loin d'elles
float tone(float k, float a, float b, float w){ return smoothstep(a - w, a + w, k) * (1. - smoothstep(b - w, b + w, k)); }
/* couleur de la peinture : foncé, couleur, puis un ruban clair et blanc de largeur ve */
vec3 paint(vec3 c, float k, float ve){ float w = fwidth(k) * 1.2 + .004;
  vec3 o = mix(c, c * .55, tone(k, -1., .14, w)); o = mix(o, mix(c, vec3(1.), .40), tone(k, .74 - ve, .92, w)); return mix(o, vec3(.97), tone(k, .84 - ve, .84, w) * step(.001, ve)); }
vec3 lit(vec3 col, float hx, float hy, float e, float gl){
  vec3 n = normalize(vec3(-hx, -hy, e)), L = normalize(vec3(-.52, -.66, .62)), V = vec3(0., 0., 1.), H = normalize(L + V);
  float d = dot(n, L), wr = clamp(d * .75 + .35, 0., 1.3), h = max(dot(n, H), 0.), sp = pow(h, 70.), s2 = pow(h, 14.);
  vec3 r = reflect(-V, n), lt = mix(col, vec3(1.), .42); float sky = smoothstep(.25, .75, -r.y * .8 - r.x * .45);
  vec3 o = mix(col * vec3(.20, .22, .40), col, clamp(wr * 1.12, 0., 1.)) * (.74 + .42 * wr);
  return o + (sp * .85 + s2 * .12) * gl + sky * .12 * lt * gl;
}`;
  /* ---------- nappes, touches et traits ---------- */
  const F1 = `#version 300 es
precision highp float; out vec4 o;
uniform vec2 uR, uV; uniform float uT, uZ, uWa, uSd, uWb; uniform vec4 uFr; uniform vec4 uB[14]; uniform vec2 uBr[14]; uniform int uN;
${MATTER}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uR.y - gl_FragCoord.y) * uV.x / uR.x, u = uFr.xy, q = vec2(dot(p, u), dot(p, vec2(-u.y, u.x)));
  coil((vec2(q.x - uFr.z * .8, q.y) + uSd * vec2(613., 377.)) * uZ, uT, uWa);
  float f = q.x - uFr.z + ((big - .5) * 620. + (mid - .5) * 95.) * uFr.w;
  for (int i = 0; i < uN; i++){
    vec2 a = uB[i].xy, w = p - a + (s3 - sg) * uWb, e = uB[i].zw - a; if (max(uBr[i].x, uBr[i].y) < .5) continue;
    float h = clamp(dot(w, e) / max(dot(e, e), 1e-3), 0., 1.); f = smax(f, mix(uBr[i].x, uBr[i].y, h) - length(w - e * h) + (mid - .5) * uWb * .5, 34. / uZ);
  }
  vec2 m = folds(); o = vec4(f, dome(f, 66. / uZ) * m.x / uZ, m.y, 0.);
}`;
  const F2 = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D uS; uniform vec2 uR, uV, uQ; uniform vec3 uC; uniform float uZ, uSh, uVe;
${LIGHT}
vec4 S(vec2 p){ return texture(uS, clamp(vec2(p.x, uV.y - p.y) / uV, .002, .998) * uQ); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uR.y - gl_FragCoord.y) * uV.x / uR.x; vec4 c = S(p); float a = cov(c.x), e = 2.4 / sqrt(uZ);
  vec3 col = lit(paint(uC, c.z, uVe), S(p + vec2(e, 0.)).y - S(p - vec2(e, 0.)).y, S(p + vec2(0., e)).y - S(p - vec2(0., e)).y, e * 2.6, 1.);
  float z = 1. / uZ, sh = max(smoothstep(-46., 30., S(p - vec2(16., 26.) * z).x / z) * .5, smoothstep(-14., 10., S(p - vec2(5., 8.) * z).x / z) * .38) * uSh;
  vec2 bd = min(p, uV - p); sh *= smoothstep(0., 22. * z, min(bd.x, bd.y));
  o = vec4(col * a, a) + vec4(vec3(.02, .025, .06) * sh, sh) * (1. - a);
}`;
  const prog = (gl, fs) => {
    const p = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); });
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); }
    return { p, u };
  };
  /* contexte prêt à dessiner ; n textures de calcul de w × h */
  function open(cv, w, h, n) {
    const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: false });
    if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('WebGL 2 incomplet');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const fb = gl.createFramebuffer(), tx = []; gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    for (let i = 0; i < n; i++) {
      const t = gl.createTexture(); tx.push(t); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
    }
    gl.drawBuffers(tx.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('texture de calcul refusée');
    return { gl, fb, w, h };
  }
  const rgb = hex => hexRgb(hex).map(v => v / 255);

  class Peinture {
    constructor(cv, k) { this.cv = cv; this.k = k; Object.assign(this, open(cv, Math.ceil(cv.width * k), Math.ceil(cv.height * k), 1)); this.A = prog(this.gl, F1); this.B = prog(this.gl, F2); }
    /* w, h : taille en points ; px : pixels par point ; fr : [angle, position, ampleur] ; b : gouttes et bras [x0, y0, x1, y1, r0, r1] */
    draw(o) {
      const { gl, A, B, k } = this, W = Math.round(o.w * o.px), H = Math.round(o.h * o.px), w = Math.ceil(W * k), h = Math.ceil(H * k), z = o.z || 1, fr = o.fr || [0, 1e5, 0], b = (o.b || []).slice(0, 14);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, w, h); gl.useProgram(A.p);
      gl.uniform2f(A.u.uR, w, h); gl.uniform2f(A.u.uV, o.w, o.h); gl.uniform1f(A.u.uT, o.t); gl.uniform1f(A.u.uZ, z); gl.uniform1f(A.u.uWa, o.wa || .62); gl.uniform1f(A.u.uSd, o.sd || 0); gl.uniform1f(A.u.uWb, o.wb === undefined ? 64 / z : o.wb);
      gl.uniform4f(A.u.uFr, Math.cos(fr[0]), Math.sin(fr[0]), fr[1], fr[2]); gl.uniform1i(A.u.uN, b.length);
      if (b.length) { gl.uniform4fv(A.u.uB, b.flatMap(x => x.slice(0, 4))); gl.uniform2fv(A.u.uBr, b.flatMap(x => x.slice(4, 6))); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(B.p);
      gl.uniform2f(B.u.uR, W, H); gl.uniform2f(B.u.uV, o.w, o.h); gl.uniform2f(B.u.uQ, w / this.w, h / this.h); gl.uniform3fv(B.u.uC, rgb(o.hex)); gl.uniform1f(B.u.uZ, z); gl.uniform1f(B.u.uSh, o.sh === undefined ? 1 : o.sh); gl.uniform1f(B.u.uVe, o.ve === undefined ? .09 : o.ve);
      gl.drawArrays(gl.TRIANGLES, 0, 3); return this.cv;
    }
  }

  /* ---------- atelier : touches et traits, dessinés à la demande puis recopiés ---------- */
  let atl, ok = null;
  /* sans carte graphique (accélération matérielle coupée dans OBS, serveur de tests), tout est calculé par le processeur :
     mêmes images en plus petit, sinon un écran mettrait des secondes à arriver. ?hq garde la pleine qualité */
  let soft = null;
  const low = () => {
    if (soft === null) try { const g = document.createElement('canvas').getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); soft = !qp.has('hq') && /swiftshader|llvmpipe|softpipe|basic render|software/i.test(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); const l = g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); } catch (e) { soft = false; }
    return soft ? .36 : 1;
  };
  const AW = 1300, AH = 1100;
  function init() {
    if (ok !== null) return ok; ok = false;
    try { const c = document.createElement('canvas'); c.width = Math.round(AW * RES); c.height = Math.round(AH * RES); atl = new Peinture(c, 1); ok = true; } catch (e) { console.warn('peinture liquide indisponible', e); }
    return ok;
  }
  const h1 = (i, s) => { let h = Math.imul(i | 0, 374761393) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const cl = x => Math.max(0, Math.min(1, x)), out = x => 1 - Math.pow(1 - cl(x), 3), back = x => { x = cl(x) - 1; return 1 + 2.2 * x * x * x + 1.2 * x * x; };
  /* éclaboussure : une flaque au centre, des bras qui partent, quelques gouttes ; k : 0 rien … 1 posée */
  function splash(w, h, seed, k, v = 0) {   // v : temps ; au repos, les bras s'allongent et se rétractent doucement
    const B = [], cx = w / 2, cy = h / 2, g = back(k * 1.5); if (k <= 0) return B; const n = 9, a0 = h1(1, seed) * 6.283, L = Math.max(0, (w - h) * .42), m = 26 + h * .03;
    B.push([cx - L * g, cy, cx + L * g, cy, h * (.355 + .008 * Math.sin(v * 1.1)) * g, h * (.34 + .01 * Math.sin(v * .9 + 2)) * g]);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + (h1(i, seed + 3) - .5) * .7) / n * 6.283, d = back((k - .12 - .05 * (i % 3)) * 1.6) * (v ? 1 - .075 * (.5 + .5 * Math.sin(v * (.7 + .5 * h1(i, seed + 11)) + i * 2.4)) : 1), R = .80 + .2 * h1(i, seed + 5), c = Math.cos(a), s = Math.sin(a), r = h * (.045 + .05 * h1(i, seed + 7)), X = w / 2 - r - m, Y = h / 2 - r - m; if (d <= 0) continue;
      // le bras suit un cadre arrondi : il remplit aussi les coins sans toucher le bord
      const q = Math.pow(Math.pow(Math.abs(c), 3) + Math.pow(Math.abs(s), 3), -1 / 3), x = c * q * X * R, y = s * q * Y * R;
      B.push([cx + x * .45 * d, cy + y * .45 * d, cx + x * d, cy + y * d, h * .15 * d, r * d]);
      if (i % 3 === 1 && R < .9) { const e = out((k - .2) * 1.5), f = Math.min(1, 1 / R) * e; B.push([cx + x * f, cy + y * f, cx + x * f * 1.02, cy + y * f * 1.02, r * .45 * e, r * .3 * e]); }
    }
    return B;
  }
  /* dessine dans g un rectangle w × h de peinture dont le coin est en (x, y) */
  function put(g, x, y, w, h, B, o) {
    if (!B.length && !o.fr) return; const px = Math.min(RES * (o.px || 1) * (low() < 1 ? .6 : 1), AW * RES / w, AH * RES / h), c = atl.draw(Object.assign({ w, h, px, b: B, t: 0 }, o)), W = Math.round(w * px), H = Math.round(h * px);
    g.save(); g.translate(x, y); g.drawImage(c, 0, c.height - H, W, H, 0, 0, w, h); g.restore();
  }
  const burst = (g, hex, cx, cy, w, h, seed, k, t, p = h * .12) => put(g, cx - w / 2 - p, cy - h / 2 - p, w + p * 2, h + p * 2, splash(w, h, seed, k, t ? t - seed : 0).map(b => [b[0] + p, b[1] + p, b[2] + p, b[3] + p, b[4], b[5]]), { hex, sd: seed, t: t || seed, z: Math.max(.9, Math.min(2.6, 620 / h)), ve: .045, wb: 36 });

  /* ---------- nappe : la peinture du fond ----------
     Un seul calque, vivant, qui passe d'un écran à l'autre : elle déferle, se retire et reprend sa place. */
  const NAP = {
    cv: null, p: null, t: 3, lvl: 0, slow: 0, last: 0, on: false,
    st: { pos: 1300, off: 0, wild: 1, a: .35, e: 0, jet: 0 },
    make() {
      if (this.cv) return this.p; const c = this.cv = document.createElement('canvas'); c.className = 'm-nappe'; c.width = Math.round(1920 * RES * low()); c.height = Math.round(1080 * RES * low());
      try { this.p = new Peinture(c, .66); gsap.ticker.add(() => this.tick()); } catch (e) { console.warn('nappe indisponible', e); this.p = null; } return this.p;
    },
    /* gouttes lancées devant la vague, de droite à gauche */
    jets() {
      const j = this.st.jet, B = []; if (j <= 0 || j >= 1) return B; const x0 = (this.st.pos + this.st.off) * 1.02;
      for (let i = 0; i < 7; i++) {
        const q = cl((j - i * .05) / .7); if (q <= 0 || q >= 1) continue; const v = 430 + 260 * h1(i, 5), y = 120 + i * 140, X = x0 - v * out(q) + (y - 540) * -.36, Y = y - 150 * Math.sin(q * 3.1) * h1(i, 9), r = (15 + 22 * h1(i, 7)) * (1 - q * q), l = 90 * (1 - q);
        B.push([X, Y, X + l, Y + l * .4, r, r * .5]);
      } return B;
    },
    /* distance au bord de la nappe, comme dans F1 (sans les gouttes) : dit où une goutte peut se détacher */
    edge(x, y) {
      const s = this.st, ca = Math.cos(s.a), sa = Math.sin(s.a), fr = s.pos + s.off, qx = x * ca + y * sa, qy = -x * sa + y * ca; let u = (qx - fr * .8) * .0021 + 1.3, v = qy * .0040 + 4.1, fq = 1, a = 1, b = 0, c = 0, d = 1, u3 = 0, v3 = 0;   // Q : colonnes (a, b) et (c, d)
      for (let i = 0; i < 8; i++) {
        const zx = (a * u + c * v) * fq, zy = (b * u + d * v) * fq, k = .62 / fq, m = Math.sin(zy + this.t * (.25 + .05 * i)) * k, n = Math.sin(zx + i * 2.1) * k; u += m * a + n * b; v += m * c + n * d;
        const R = [.7986, .6018, -.6018, .7986], A = R[0] * a + R[2] * b, B = R[1] * a + R[3] * b, C = R[0] * c + R[2] * d, D = R[1] * c + R[3] * d; a = A; b = B; c = C; d = D; fq *= 1.42; if (i === 3) { u3 = u; v3 = v; }
      }
      const big = .5 + .25 * Math.sin(v3 * 1.9 + u3 * .7) + .25 * Math.sin(v3 * 3.7 - u3 * 1.1 + 1), mid = .5 + .5 * Math.sin(v * 7.3 + u * 2.1); return qx - fr + ((big - .5) * 620 + (mid - .5) * 95) * s.wild;
    },
    /* au repos : des gouttes se détachent du bord, flottent, puis y retournent */
    drops() {
      if (this.st.e > .3 || this.pools) return []; const B = [], D = this.dr || (this.dr = [0, 1, 2, 3, 4].map(i => ({ n: i, t0: this.t - i * 1.1 }))), lim = 1 - this.st.e / .3;
      D.forEach((g, i) => {
        const L = 4.2 + 1.7 * h1(i, 21); let q = (this.t - g.t0) / L; if (q >= 1 || q < 0 || g.x === undefined) {
          g.n += 5; g.t0 = this.t; q = 0; g.y = 150 + 780 * h1(g.n, 31); let x = -40; while (x < 1960 && this.edge(x, g.y) < 0) x += 24; g.x = x; }
        if (g.x > 1930) return; const f = Math.sin(Math.PI * q), z = Math.min(1, .45 + this.st.wild * .55), far = (60 + 95 * h1(g.n, 33)) * z, r = (13 + 17 * h1(g.n, 35)) * z * Math.min(1, f * 1.8) * lim, X = g.x + 30 - (far + 30) * Math.pow(f, .8), Y = g.y + Math.sin(q * 5 + i) * 16; if (r > 1) B.push([X, Y, X + r * .7 * f, Y + r * .3, r, r * .72]);
      }); return B;
    },
    draw() { const s = this.st; if (this.lvl < 1) s.br = Math.sin(this.t * .9) * 16 * Math.min(1, s.wild + .2); this.p.draw({ w: 1920, h: 1080, px: this.cv.width / 1920, t: this.t, fr: [s.a, s.pos + s.off + (s.br || 0), s.wild], b: this.jets().concat(this.pools || [], this.lvl < 1 ? this.drops() : []), hex: this.hex || '#3b6cff', ve: .075, wb: 40 }); },
    /* au repos : 30 images par seconde ; en mouvement : toutes. Machine trop lente : la nappe ne bouge plus au repos */
    tick() {
      const now = performance.now(), dt = Math.min(.1, (now - this.last) / 1000), busy = this.st.e > .002; if (!this.cv.isConnected || !this.on) { this.last = now; return; }
      if (!busy && (dt < .03 || this.lvl > 0 && !this.dirty)) return; this.last = now;
      this.t += dt * (.62 + 2.6 * this.st.e); this.dirty = false; this.draw();
      if (!busy && !LITE) { this.slow = dt > .06 ? this.slow + 1 : Math.max(0, this.slow - 1); if (this.slow > 24) this.lvl = 1; }
    },
    color(hex) { if (hex !== this.hex) { this.hex = hex; this.dirty = true; } },
    place(el) { if (this.cv.parentNode !== el) el.appendChild(this.cv); this.on = true; this.dirty = true; if (LITE || low() < 1) this.lvl = 1; },
    set([pos, wild, a]) { gsap.killTweensOf(this.st); Object.assign(this.st, { pos, off: 0, wild, a: a === undefined ? .35 : a, e: 0, jet: 0 }); this.dirty = true; },
    /* arrivée sous le volet : la peinture finit de se retirer, avec un léger ressac */
    land(tl, at) { const s = this.st, up = () => { this.dirty = true; }; tl.fromTo(s, { off: -520 }, { off: 40, duration: 1.15, ease: 'power3.out', onUpdate: up }, at).to(s, { off: 0, duration: 1.3, ease: 'sine.inOut', onUpdate: up }, at + 1.15).fromTo(s, { e: .9 }, { e: 0, duration: 2, ease: 'power2.out' }, at); },
    /* victoire : la vague monte du bas, éclate derrière le logo, puis retombe */
    wave(tl, at) { const s = this.st, p = s.pos; tl.to(s, { e: 1, duration: .15 }, at).to(s, { pos: 300, wild: .95, duration: .42, ease: 'power3.out' }, at).to(s, { pos: p + 30, wild: .34, duration: 1.15, ease: 'power2.inOut' }, at + .5).to(s, { pos: p, duration: 1.2, ease: 'sine.inOut' }, at + 1.65).to(s, { e: 0, duration: 1.6, ease: 'power2.out' }, at + 1); },
    /* d'un écran à l'autre : elle déferle jusqu'au premier tiers, puis reflue vers sa nouvelle place */
    surge([pos, wild, a]) {
      const s = this.st; gsap.killTweensOf(s); const tl = gsap.timeline(), top = Math.min(s.pos + s.off, pos) - 760; s.pos += s.off; s.off = 0;
      return tl.to(s, { e: 1, duration: .2, ease: 'sine.out' }, 0).fromTo(s, { jet: 0 }, { jet: 1, duration: .8, ease: 'none' }, .06)
        .to(s, { a: a === undefined ? .35 : a, duration: 1.3, ease: 'sine.inOut' }, 0)
        .to(s, { pos: top, duration: .44, ease: 'power2.inOut' }, 0).to(s, { wild: 1.3, duration: .4, ease: 'sine.inOut' }, 0)
        .to(s, { pos: pos + 36, duration: .86, ease: 'power2.inOut' }, .44).to(s, { wild, duration: .9, ease: 'sine.inOut' }, .48)
        .to(s, { pos, duration: 1.2, ease: 'sine.inOut' }, 1.3).to(s, { e: 0, duration: 1.5, ease: 'power2.out' }, .9);
    }
  };

  /* ---------- volet : la chorégraphie de LIQ (vagues, gouttes, lettres), dans la même peinture épaisse ---------- */
  function volet(LIQ) {
    const V = Object.create(LIQ), aide = LIQ.FS.slice(LIQ.FS.indexOf('uniform float uK'), LIQ.FS.indexOf('float cov('));
    const VF1 = `#version 300 es
precision highp float; layout(location=0) out vec4 a0; layout(location=1) out vec4 a1; layout(location=2) out vec4 a2; uniform float uH; uniform float uSd;
${aide}
${MATTER}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uH - gl_FragCoord.y) * uK, c = p - vec2(960., 540.), u = vec2(.866, -.5), w = vec2(dot(c, u), dot(c, vec2(.5, .866)));
  coil(vec2(w.x - (uIn.x + uOut.x + 1950.) * .8, w.y) + uSd * vec2(613., 377.), uT * 1.6, .62); vec2 m = folds();
  float e = (big - .5) * 250. + (mid - .5) * 70.;
  float fW = front(w, uIn.x + 330., uIn.y, 0.) + e, fA = front(w, uIn.x + 70., uIn.y * .62, .55) + e * 1.1, fD = front(w, uIn.x - 90., uIn.y * .42, 1.) + e * .8;
  float da = 1e5, top = 1e5; for (int i = 0; i < uNd; i++){ float d = cap(p, uDr[i].xy, uDr[i].zw, uDw[i].x, uDw[i].y); if (uDw[i].z > .5) da = min(da, d); else top = min(top, d); }
  if (uT < .75) fW = -smin(-fW, top, 60.);
  float oW = front(w, uOut.x + 360., uOut.y, 2.) + e, oA = front(w, uOut.x + 60., uOut.y * .6, 2.5) + e * 1.1, oC = front(w, uOut.x - 60., uOut.y * .42, 3.) + e;
  float ds = uSh > .2 ? word(p - vec2(.55, .8) * uSh) : 1e5, d = min(word(p), top); if (oW > -400.) d = smin(d, -oW * .6, 90.);
  float H = m.x * dome(fW, 80.) + 40. * dome(fA, 70.) + 40. * dome(fD, 70.);
  float out2 = smoothstep(-300., -60., oW); H += (46. * dome(-d, 20.)) * out2 + 22. * dome(-da, 9.) + 40. * dome(oA, 70.);   // le mot est posé par-dessus, dans la seconde passe
  a0 = vec4(H * dome(-oC, 80.), fW, fA, fD); a1 = vec4(oW, oA, oC, d); a2 = vec4(m.y, ds, da, 0.);
}`, VF2 = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D u0, u1, u2; uniform vec2 uR; uniform vec3 uAc, uNk;
${LIGHT}
void main(){
  vec2 t = gl_FragCoord.xy / uR, k = 1. / vec2(1920., 1080.), e = 2.2 * k; vec4 a = texture(u0, t), b = texture(u1, t), c = texture(u2, t);
  vec3 ac = paint(uAc, c.x, .06), wh = mix(vec3(.97), mix(uAc, vec3(1.), .72), tone(c.x, -1., .2, fwidth(c.x) + .01)), nk = mix(mix(uNk, uNk * 1.5 + uAc * .06, tone(c.x, .6, 3., .06)), uAc * .8, tone(c.x, .965, 3., .012)), col = wh;
  col = mix(col, ac, cov(a.z)); col = mix(col, nk, cov(a.w)); col = mix(col, uAc, cov(-c.z));
  vec4 s1 = texture(u1, t + vec2(-13., 20.) * k); col *= 1. - .55 * smoothstep(26., -14., s1.w) * cov(a.w);
  col = mix(col, uAc, cov(-c.y)); col = mix(col, vec3(.97), max(cov(-b.w), cov(b.x))); col = mix(col, ac, cov(b.y));
  float hx = texture(u0, t + vec2(e.x, 0.)).x - texture(u0, t - vec2(e.x, 0.)).x, hy = texture(u0, t - vec2(0., e.y)).x - texture(u0, t + vec2(0., e.y)).x;
  float ink = cov(a.w) * (1. - max(max(cov(-b.w), cov(b.x)), max(cov(-c.y), cov(-c.z)))); vec2 lp = (gl_FragCoord.xy / uR - vec2(.5, .537)) * vec2(1.9, 3.2);
  col = lit(col, hx * (1. - .35 * ink), hy * (1. - .35 * ink), 5.7, 1. - ink * mix(.86, .5, smoothstep(.5, 1.5, length(lp)))); float al = cov(a.y) * (1. - cov(b.z));
  // le mot : à plat, au-dessus de la vague, avec sa propre ombre. Il ne redevient de la peinture que lorsque la vague blanche l'emporte
  float net = 1. - smoothstep(-300., -60., b.x), s2 = texture(u1, t + vec2(-9., 15.) * k).w; col *= 1. - net * (.62 * smoothstep(34., -16., s1.w) + .25 * smoothstep(8., -6., s2));
  float dx = texture(u1, t + vec2(e.x, 0.)).w - texture(u1, t - vec2(e.x, 0.)).w, dy = texture(u1, t - vec2(0., e.y)).w - texture(u1, t + vec2(0., e.y)).w, bev = smoothstep(-11., -1., b.w) * clamp((dx * .5 + dy * .8) / 4.4, 0., 1.);
  col = mix(col, uAc, cov(-c.y) * net); col = mix(col, vec3(.985) * (1. - .16 * bev), cov(-b.w) * net);
  vec4 f = texture(u0, t + vec2(-16., 26.) * k), g = texture(u1, t + vec2(-16., 26.) * k); float sh = smoothstep(-50., 30., f.y) * smoothstep(-50., 30., -g.z) * .5;
  o = vec4(col * al, al) + vec4(vec3(.02, .025, .06) * sh, sh) * (1. - al);
}`;
    Object.assign(V, {
      ok: null, gl: null, cv: null, u: {}, L: null, HIT: 1.18,
      init() {
        if (this.ok !== null) return this.ok && !this.gl.isContextLost(); this.ok = false;
        try {
          const cv = document.createElement('canvas'), q = .75; cv.className = 's-gl'; cv.width = Math.round(1920 * RES * low()); cv.height = Math.round(1080 * RES * low());
          const w = Math.round(cv.width * q), h = Math.round(cv.height * q), c = open(cv, w, h, 3), gl = c.gl; this.c = c; this.A = prog(gl, VF1); this.B = prog(gl, VF2); this.u = this.A.u;
          gl.useProgram(this.B.p); ['u0', 'u1', 'u2'].forEach((n, i) => gl.uniform1i(this.B.u[n], i)); gl.uniform2f(this.B.u.uR, cv.width, cv.height);
          gl.useProgram(this.A.p); this.gl = gl; this.letters(gl); gl.uniform1f(this.u.uK, 1920 / w); gl.uniform1f(this.u.uH, h);
          STG.el.insertBefore(cv, $(STG.el, '.s-rule')); this.cv = cv; this.ok = true;
        } catch (e) { console.warn('volet en peinture indisponible', e); } return this.ok;
      },
      colors() { const gl = this.gl; this.n = (this.n || 0) + 1; gl.useProgram(this.B.p); gl.uniform3fv(this.B.u.uAc, rgb(S.brand.accent)); gl.uniform3f(this.B.u.uNk, .055, .06, .08); gl.useProgram(this.A.p); gl.uniform1f(this.u.uSd, this.n % 5); },
      frame(t) { const gl = this.gl; gl.useProgram(this.A.p); gl.bindFramebuffer(gl.FRAMEBUFFER, this.c.fb); gl.viewport(0, 0, this.c.w, this.c.h); LIQ.frame.call(this, t);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height); gl.useProgram(this.B.p); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    });
    return V;
  }

  /* coulée : la peinture vient de la gauche jusqu'à len, au bord incliné et ondulant */
  const coulee = (g, hex, len, w, h, seed, t, o) => { const n = Math.hypot(1, .3); put(g, 0, 0, w, h, [], Object.assign({ hex, fr: [Math.PI + Math.atan(.3), -(len + h * .3) / n, .075], z: 2.5, sd: seed, t: seed + (t || 0), ve: 0, sh: .8 }, o)); };

  return { Peinture, open, prog, rgb, MATTER, LIGHT, init, burst, coulee, splash, NAP, volet, get ok() { return ok === true; }, get lent() { return low() < 1; } };
})();

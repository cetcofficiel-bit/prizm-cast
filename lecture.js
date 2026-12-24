'use strict';
/* PRIZM Cast : lit l'écran d'observateur de Valorant sur l'image de la source « Valorant » d'OBS : la barre du haut, le joueur observé en bas, et le tableau (Tab) quand il est ouvert.
   Tourne à part (Worker) pour ne pas ralentir les animations. L'image vient d'OBS (serveur WebSocket) en 1280×720, sans l'overlay.
   Lecture.read(px) → { l:[score,sûreté], r:[…], time:[texte,sûreté], planted, atk:'l'|'r'|null, slots:[10 × { agent, ok, alive, hp, ult, on, spike }] } */
const Lecture = (() => {
  const W = 1280, H = 80;   // seules les 80 premières lignes servent
  const X = [310, 354, 398, 442, 486, 794, 838, 882, 926, 970];   // centre des portraits, équipe de gauche puis de droite
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  /* ---------- chiffres : petit réseau appris sur des images publiques (165 pixels → 0 à 9, ou rien) ---------- */
  const NET = {"h": 40, "s": [0.00821986049413681, 0.0165940560400486], "w": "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"};
  const w = new Int8Array(b64(NET.w).buffer), PW = 11, PH = 15, IN = PW * PH, HID = NET.h, OUT = 11, O1 = IN * HID, O2 = O1 + HID, O3 = O2 + HID * OUT;
  function digit(x) {
    const h = new Float32Array(HID), o = new Float32Array(OUT); let s = 0, m = -1e9;
    for (let j = 0; j < HID; j++) { let v = w[O1 + j]; for (let i = 0; i < IN; i++) v += x[i] * w[i * HID + j]; h[j] = Math.max(0, v * NET.s[0]); }
    for (let k = 0; k < OUT; k++) { let v = w[O3 + k]; for (let j = 0; j < HID; j++) v += h[j] * w[O2 + j * OUT + k]; o[k] = v * NET.s[1]; m = Math.max(m, o[k]); }
    for (let k = 0; k < OUT; k++) s += o[k] = Math.exp(o[k] - m);
    return o.map(v => v / s);
  }
  const best = (p, a, b) => { let k = a; for (let i = a + 1; i <= b; i++) if (p[i] > p[k]) k = i; return k; };
  function patch(g, cx, cy, pw, ph) {   // le blanc du texte est ramené entre 0 et 1, quel que soit le décor derrière
    const o = new Float32Array(IN); let lo = 255, hi = 0;
    for (let j = 0, n = 0; j < PH; j++) for (let i = 0; i < PW; i++, n++) {
      const x = cx - pw / 2 + (i + .5) * pw / PW - .5, y = cy - ph / 2 + (j + .5) * ph / PH - .5, a = x | 0, b = y | 0, u = x - a, v = y - b, q = b * W + a;
      const z = o[n] = (g[q] * (1 - u) + g[q + 1] * u) * (1 - v) + (g[q + W] * (1 - u) + g[q + W + 1] * u) * v; if (z < lo) lo = z; if (z > hi) hi = z;
    }
    for (let n = 0; n < IN; n++) o[n] = (o[n] - lo) / (hi - lo + 6); return o;
  }
  function score(g, u, t, o, y) {   // un chiffre au centre, ou deux
    const U = digit(patch(g, u, y, 14, 18)), D = digit(patch(g, t, y, 14, 18)), N = digit(patch(g, o, y, 14, 18));
    const iu = best(U, 0, 9), id = best(D, 1, 2), io = best(N, 0, 9), two = D[id] * N[io], one = U[iu] * (1 - Math.min(D[id], N[io]));
    return one >= two ? [iu, one] : [id * 10 + io, two];
  }
  function timer(g) {
    const [m, d, s] = [623.5, 641.5, 653.5].map(x => digit(patch(g, x, 31, 15, 21.5))), a = best(m, 0, 1), b = best(d, 0, 5), c = best(s, 0, 9);
    return [`${a}:${b}${c}`, m[a] * d[b] * s[c]];
  }

  /* ---------- losange du joueur observé et spike sous le porteur ---------- */
  const TPL = {"on": {"y": 5, "h": 14, "w": 26, "d": "AwUHCgsMCwwMCwkTGiQeEAkJBgoGBgYJCAgDBAUJCw0MCggNEzqArIQ4GQgICwcFBggIBwYGBgsMDw4LDBIjl7e5tHxDEQ4OCwkICwoLBQcHDRMRCw4WQYq/dC5zuJlEJxEZGxUMBw0HCw0iV2o4IkGNtnI2ESV7tpBDMVhxRR4RDg8RHnfC2J54pMCOLR8jEDCCwKWdzd+pUCsZXmNz0/T/79zozINmZGNpaHfM7O38/+icdGIfHy+d1d61lLi9czIoLigyYLbKudnZuWA1JxMUGUiIjVUvXLWtRSMXDUOfr2ZPfpBjKxoXDA4PFionEgYOW6SkVyBAq7RbHBUmKx8QDhAKDA0UEhQICAweWLydaqC1ZBweBRQVDwkLDAwMCwwKDAgIAgUSU5q8tFQaCgoGBgkABwYEDw0NDA0MDQoLCwsPMkdGIAkOEAkJBQcBAAgODAwQDxEYGBMRFQIGBw8SDA8PCwAIBQICBw=="}, "sp": {"y": 59, "h": 18, "w": 32, "d": "FBkhHyElISQjIyIiHyAfIykqGx4nJyQjIyQbFRAPDQoYHSAnPlJVWFdXW1lWWFZSVldNTlpaWVhUVE45IBYMDBwgIEFXUz85NzY8PTo7OiElODAwOzs8Pj49SU0zHhIRHB8wVWGm3tzp6uvp5OHMeorX4uTq6evj3dSgXEskEhEcH0dcjdfy2vH///r28tZygdXx9/v68eXs8s13TjAPDxUcVmTX6Mhyp/j668SGQSlCVILI7PTRc47r6cBPRBMSDhVNaMrkklKM5vCyXSUfNjQqJGC/77ZYZdHruFBLERAOFkpZldiemsXuulQ5THeXkWwsIGfK06uV1eWHUzoNDRQYOFZsv+31++hsOmWZhl1pk4hUO4v2+u3zr1ZRKA8RExYoWGuG7fn6zjxGm28yHyo4iZA3WvL69ORxWz8dDxASFB84XWTC9Pe6OEKhXBwiHxtxnjBS4fTspFBYKRoQDxETGyxEWoHd7rs6Q6BTGCggHGuXLkjc88ZmTz0dFREPEBIZHzZbXLrkwUBHoFgdJiMic5g2SOHulVRTKxwTDw8NFBkeMj1pctXKSjd9kWE5QniWazxa3cBaXy8hGBMQDg8UGhsnNl1llpJRMjxThIqYhUktN2Wme1pRJBoSDQoJERUaGx4oPFpNeLGEPSU3bGAiGT2fxHRNXDUVEAsHBAEUFhcaHBwkTViC4NOIVzk7Mi9lt+7eaFtKHgwGAwIAARQTFBgcHB0yWGe+6ObOwrGs0On397JTVyQRDQcFAwID"}};
  for (const k in TPL) { const t = TPL[k], d = Float32Array.from(b64(t.d)), m = d.reduce((a, b) => a + b) / d.length; let s = 0; for (let i = 0; i < d.length; i++) { d[i] -= m; s += d[i] * d[i]; } t.v = d; t.n = Math.sqrt(s); }
  function like(g, t, x) {
    let m = 0, s = 0, c = 0; const n = t.w * t.h, x0 = x - t.w / 2;
    for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) m += g[(t.y + j) * W + x0 + i]; m /= n;
    for (let j = 0, k = 0; j < t.h; j++) for (let i = 0; i < t.w; i++, k++) { const v = g[(t.y + j) * W + x0 + i] - m; s += v * v; c += v * t.v[k]; }
    return s / n < 16 ? 0 : c / (Math.sqrt(s) * t.n);
  }

  const grey = (px, h) => { const g = new Uint8Array(W * h); for (let i = 0, p = 0; i < g.length; i++, p += 4) g[i] = Math.min(px[p], px[p + 1], px[p + 2]); return g; };

  /* ---------- portraits : comparés aux icônes des agents (retournées pour l'équipe de droite) ---------- */
  const A = 27; let AG = [];
  function prep(px, n0, flip, rows) {   // px : icône réduite à n0×n0, RVBA ; rows : lignes visibles
    const c = [], v = [], m = [0, 0, 0]; let n = 0;
    for (let y = 0; y < (rows || n0); y++) for (let x = 0; x < n0; x++) { const i = (y * n0 + (flip ? n0 - 1 - x : x)) * 4; if (px[i + 3] <= 200) continue; c.push(y * W + x); v.push(px[i], px[i + 1], px[i + 2]); n++; }
    const mean = v.reduce((a, b) => a + b, 0) / v.length; let s = 0; for (let i = 0; i < v.length; i++) { v[i] -= mean; s += v[i] * v[i]; }
    return { at: Int32Array.from(c), v: Float32Array.from(v), s };
  }
  const agents = list => { AG = list.map(a => ({ name: a.name, l: prep(a.px, A, false), r: prep(a.px, A, true), t: a.small ? prep(a.small, 21, false, 19) : null })); };
  function match(px, t, o) {   // [ressemblance, force] : la force tombe quand le portrait n'est plus qu'un fantôme
    let m = 0, s = 0, c = 0; const n = t.at.length * 3;
    for (let i = 0; i < t.at.length; i++) { const p = (o + t.at[i]) * 4; m += px[p] + px[p + 1] + px[p + 2]; } m /= n;
    for (let i = 0, k = 0; i < t.at.length; i++) { const p = (o + t.at[i]) * 4; for (let j = 0; j < 3; j++, k++) { const v = px[p + j] - m; s += v * v; c += v * t.v[k]; } }
    return [c / Math.sqrt(s * t.s + 1), c / (t.s + 1)];
  }
  function face(px, k) {
    const right = k > 4, x = X[k] + (right ? 0 : 1) - 13; let b = null;
    for (const a of AG) for (const dx of [-1, 0, 1]) { const [r, f] = match(px, right ? a.r : a.l, 20 * W + x + dx); if (!b || r > b.r) b = { name: a.name, r, f }; }
    return b || { name: '', r: 0, f: 0 };
  }

  /* ---------- barre de vie ----------
     Blanche ; rouge quand il reste peu de vie ; verte pendant un soin. La partie vide laisse voir le décor à travers un voile blanc (65 %).
     hp = null : décor trop clair pour voir où la barre s'arrête, on garde la dernière valeur sûre. */
  function barre(px, x) {
    const at = (y, i, c) => px[(y * W + x + i) * 4 + c], N = 27, V = [];
    for (let i = -12; i <= 14; i++) V.push([0, 1, 2].map(c => (at(52, i, c) + at(53, i, c)) / 2));
    const avg = (f, a, b) => { let s = 0; for (let i = a; i < b; i++) s += f(V[i]); return s / (b - a); };
    let n = 0; for (let i = 0; i < 25; i++) { const m = Math.min(...V[i]), o = Math.max(...[47, 48, 57, 58].map(y => Math.min(at(y, i - 12, 0), at(y, i - 12, 1), at(y, i - 12, 2)))); if (m > 190 && m - o > 18) n++; }
    // couleur : on cherche où la teinte de gauche s'arrête
    const edge = (f, min) => {
      const base = Math.min(avg(f, 15, 20), avg(f, 18, 24)), peak = Math.max(avg(f, 1, 3), avg(f, 2, 4), avg(f, 0, 2)); if (peak - base < min) return 0;
      const half = base + (peak - base) * .5; let k = 1; while (k < 24 && f(V[k]) > half) k++; if (k >= 24) return 1;
      const u = f(V[k - 1]), w = f(V[k]); return Math.max(.02, Math.min(1, (k - .5 + (u - half) / Math.max(1, u - w)) / 25));
    };
    const r = edge(v => v[0] - (v[1] + v[2]) / 2, 30); if (r && r < .72 && avg(v => v[0] - v[1], 1, 3) > 35) return { hp: r, col: 'rouge', n: Math.max(n, 20) };
    const rr = v => v[0] - (v[1] + v[2]) / 2; if (n < 6 && Math.max(rr(V[0]), rr(V[1]), rr(V[2])) - avg(rr, 6, 20) > 18) return { hp: .06, col: 'rouge', n: 20 };
    const green = v => v[1] - v[0], gl = avg(green, 1, 4), gb = [47, 58].reduce((s, y) => s + at(y, -8, 1) - at(y, -8, 0) + at(y, 0, 1) - at(y, 0, 0), 0) / 4;
    if (gl > 70 && gl - gb > 55 && avg(v => v[1], 1, 4) > 170) { const e = edge(green, 35); return { hp: e || 1, col: 'vert', n: Math.max(n, 20) }; }
    // blanche : la longueur qui explique le mieux l'image, colonne par colonne
    const E = V.map((_, i) => [0, 1, 2].map(c => 166 + .35 * (at(58, i - 12, c) + at(59, i - 12, c)) / 2)), F = [252, 249, 243];
    const err = (v, T) => Math.abs(v[0] - T[0]) + Math.abs(v[1] - T[1]) + Math.abs(v[2] - T[2]);
    if (n < 6 || err([0, 1, 2].map(c => avg(v => v[c], 1, 6)), F) > 70) return { hp: null, col: 'blanc', n };
    let s = 0, b = -1e9, k = 0; V.forEach((v, i) => { s += err(v, E[i]) - err(v, F); if (i > 2 && i < N && s > b) { b = s; k = i + 1; } });
    const z = E.slice(Math.min(k, 21), Math.min(k, 21) + 5); if (z.reduce((a, e) => a + err(e, F), 0) / z.length < 45) return { hp: null, col: 'blanc', n };
    const p = k < N ? err(V[k], E[k]) / Math.max(1, err(V[k], E[k]) + err(V[k], F)) : 0, hp = (k + p - 1.4) / 25;   // p : part de blanc dans la colonne de la limite ; calé sur la vie écrite en bas de l'écran
    return { hp: hp > .945 ? 1 : hp, col: 'blanc', n };
  }

  function slot(px, g, k) {
    const x = X[k], f = face(px, k), at = (y, i, c) => px[(y * W + x + i) * 4 + c];
    const v = barre(px, x), bar = v.n;
    // croix rouge posée sur le portrait à la mort
    let cross = 0; for (let y = 22; y < 44; y++) for (let i = -10; i <= 10; i++) if (at(y, i, 0) > 175 && at(y, i, 1) < 95 && at(y, i, 2) < 95) cross++;
    const dead = cross > 90 && bar < 12, ok = f.r > .7 && f.f > .45;
    // fond jaune au-dessus du portrait : ultime prêt
    let ult = 0; for (let y = 14; y < 18; y++) for (let i = -12; i <= 12; i += 2) ult += ((at(y, i, 0) + at(y, i, 1)) / 2 - at(y, i, 2)) / 52;
    let side = 0; for (let y = 14; y < 18; y++) for (const i of [-20, -19, -18, 18, 19, 20]) side += ((at(y, i, 0) + at(y, i, 1)) / 2 - at(y, i, 2)) / 24;
    return { agent: f.r > .7 ? f.name : '', near: f.name, sim: f.r, ok, alive: !dead && (ok || bar >= 20), bar, cross, hp: v.hp, col: v.col, ultv: ult - side, ult: ult - side > 28, on: like(g, TPL.on, x), spike: like(g, TPL.sp, x) };
  }


  /* ---------- argent : « ¤ 4,300 », « 4 300 ¤ »… ----------
     Un second petit réseau dit si un cadre contient un chiffre, le symbole ¤ ou rien ; les montants vont de 50 en 50, jusqu'à 9 000. */
  const SIG = { s: 0.013608, w: '9gkA8wsC7woH6wYP7AEU7/4U8v8P8wEL8gIM8QAP8P0T9AUH8QYJ7wYM7gUN8wIM+v4J//0E/f8E9wEI8QAP7vwW6fgf4/Yn7fIhBPAMI+3wP+fbQeXaK+nsC/EE8/YX6fMj7fcc7PUf/O4XEOYKK9/2RtXlRNXnJ9/6Cu4I9fYV7/Eg+PkQ+v0JBfz/C/r8FfrxI/PqH/PuC/n8+wQB9QQI+PUSAvkGAgf3ARPr+R/o8y/e8y/e7y7j6int6SXx8Rf4AvsE/vQO+QIF8xL77hz17yrn8Snn7Cfu6yD16Rz78A4BBPMJ+vMT9QIK8wcG+P8KAAP9CAD4Cvr8Dfn7AgT6+QUCAvEN+fgP9wQF+AIG+/YP//sGBPsBCvMDFPD8DPz4/wAB/+8S+v8H+Qj//Qb++wID9Q/88xL7+Qr9CQH2CwPyAwH8/u8T+gIE9gv//hDy/xfq9yrf8i/f9CriAB3jCRHmCQTzAvEM+/MS8/8OAAH/Dfz4GP7pIwDdJf7dIfPsE+7/BPANBOcV/e0W8vcX+/cODu8CJOryNerhNuvgJ+XzDOMR9+ci/uIf//EQ9fcU9vcTBPMJFO3+Ie3yIe/wEu4A+u0Z7e4l+uoc/fwH+P8J8wEM8gIM8QIN8QMM8AQM6wQR5QMY6QIV+P4KuMl/' }, sw = new Int8Array(b64(SIG.w).buffer);
  function sign(p) { const o = [0, 0, 0]; for (let k = 0; k < 3; k++) { let v = sw[IN * 3 + k]; for (let i = 0; i < IN; i++) v += p[i] * sw[i * 3 + k]; o[k] = v * SIG.s; } const m = Math.max(...o), e = o.map(v => Math.exp(v - m)), t = e[0] + e[1] + e[2]; return e.map(v => v / t); }
  /* x0..x1 : où peut finir le dernier chiffre ; z : taille (1 en bas de l'écran, 0.75 dans le tableau) ; mid : centre du texte s'il est centré */
  function money(g, y, x0, x1, z, mid) {
    const memo = {}, at = x => { const k = Math.round(x * 2); return memo[k] || (memo[k] = (() => { const p = patch(g, k / 2, y, 8.2 * z, 11.6 * z); return { d: digit(p), s: sign(p) }; })()); };
    let b = [0, 0], two = 0;
    for (let x = x0; x <= x1; x += .5) {
      const u = at(x); if (u.d[0] * u.s[0] < .3) continue;
      const t = at(x - 7 * z), c = at(x - 14 * z), ten = Math.max(t.d[0], t.d[5]), T5 = t.d[5] > t.d[0] ? 50 : 0;
      const test = (v, p, lead) => {
        for (const side of [0, 1]) {
          const sx = side ? x + 9.8 * z : lead - 9.4 * z; let q = p * Math.max(at(sx).s[1], at(sx - .5).s[1], at(sx + .5).s[1]); if (side) q *= 1 - at(lead - 7.5 * z).s[0];
          if (mid !== undefined) q *= Math.max(0, 1 - Math.max(0, Math.abs((x + lead) / 2 + (side ? 4.9 : -4.7) * z - mid) - 1.5) * .5);
          if (q > b[1]) { if (v !== b[0]) two = b[1]; b = [v, q]; } else if (v !== b[0] && q > two) two = q;
        }
      };
      test(0, u.d[0] * u.s[0], x);
      if (T5) test(50, u.d[0] * u.s[0] * t.d[5] * t.s[0], x - 7 * z);
      const p2 = u.d[0] * u.s[0] * ten * t.s[0] * c.s[0]; if (p2 < .05) continue;
      const h = best(c.d, 1, 9), h0 = best(c.d, 0, 9); test(h * 100 + T5, p2 * c.d[h], x - 14 * z);
      for (const e of [9.5, 11]) { const m = at(x - (14 + e) * z), k = best(m.d, 1, 9); test(k * 1000 + h0 * 100 + T5, p2 * c.d[h0] * m.d[k] * m.s[0], x - (14 + e) * z); }
    }
    return b[1] > .43 && b[1] - two > .07 && b[0] <= 9000 ? b : [null, b[1]];
  }

  /* points d'ultime : une rangée de losanges centrée, un par point ; les gagnés sont à la couleur de l'équipe ou jaunes. → [points, total] ou null */
  function pips(px, g, full) {
    const P = 5.5, C = 751.8, at = (f, x) => { const i = Math.floor(x), k = x - i; return f(i) * (1 - k) + f(i + 1) * k; };
    const lum = x => { let v = 0; for (let y = 46; y < 51; y++) v += g[y * W + x] / 5; return v; }, c = x => at(lum, x) - (at(lum, x - P / 2) + at(lum, x + P / 2)) / 2;
    let b = 0, bs = -1e9, two = -1e9;
    for (let n = 5; n < 10; n++) {
      const v = Array.from({ length: n + 6 }, (_, j) => c(C + (j - 3 - (n - 1) / 2) * P)), m = Math.max(4, v.slice(3, n + 3).sort((x, y) => x - y)[n >> 1]);
      let s = -.55 * n; v.forEach((q, j) => { q = Math.max(-1, Math.min(1, q / m)); s += j < 3 || j >= n + 3 ? -Math.max(0, q) : q; });
      if (s > bs) { two = bs; bs = s; b = n; } else if (s > two) two = s;
    }
    if (bs < .2 * b || bs - two < .5) return null; if (full) return [b, b];
    // teinte et clarté de chaque losange, moins celles du décor juste au-dessus ; le dernier est toujours éteint tant que l'ultime n'est pas prêt
    const F = Array.from({ length: b }, (_, j) => {
      const x = C + (j - (b - 1) / 2) * P, t = (y0, y1) => [0, 1, 2].map(k => at(i => { let v = 0; for (let y = y0; y < y1; y++) v += px[(y * W + i) * 4 + k] / (y1 - y0); return v; }, x)), f = ([r, v, u]) => [v - r, (u - r) * .5, (r * .299 + v * .587 + u * .114) * .6], a = f(t(48, 51)), h = f(t(43, 45));
      return a.map((v, k) => v - .6 * h[k]); });
    const mid = L => [0, 1, 2].map(k => L.reduce((s, v) => s + v[k], 0) / L.length), dist = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]);
    let n = 0, top = 0, gap = 0, w = 0, big = 0;
    for (let k = 1; k < b; k++) { const A = F.slice(0, k), B = F.slice(k), ma = mid(A), mb = mid(B), d = dist(ma, mb), e = Math.sqrt((A.reduce((s, v) => s + dist(v, ma) ** 2, 0) + B.reduce((s, v) => s + dist(v, mb) ** 2, 0)) / b), v = d * Math.sqrt(k * (b - k)) / (e + 4); big = Math.max(big, d); if (v > top) { top = v; n = k; gap = d; w = e; } }
    return big < 12 ? [0, b] : gap > 25 && gap > 3.6 * w ? [n, b] : null;
  }

  /* ---------- bas de l'écran : le joueur observé ----------
     Lignes 640 à 720. → { hp, cr, ab: [C, Q, E] en [charges pleines, charges], ult: [points, total] } ; null = pas lu */
  function low(px) {
    const g = grey(px, H), one = x => { const p = digit(patch(g, x, 43.5, 19, 28.5)), k = best(p, 0, 9); return [k, p[k]]; }; let hp = null;
    const c = [392.5, 407.5, 424.5].map(one), d = [401.5, 418.5].map(one), o = one(410), two = d[0][1] * d[1][1];
    if (c[0][0] === 1 && !c[1][0] && !c[2][0] && c[0][1] * c[1][1] * c[2][1] > .5) hp = 100;
    else if (d[0][0] && two > .85) hp = d[0][0] * 10 + d[1][0]; else if (o[0] && o[1] > .97 && two < .3) hp = o[0];
    // compétences : une barre par charge, à la couleur de l'équipe ou jaune, blanche une fois utilisée
    const lit = (x, y) => { let r = 0, v = 0, b = 0; for (const j of [0, 1]) { const p = ((y + j) * W + x) * 4; r += px[p] / 2; v += px[p + 1] / 2; b += px[p + 2] / 2; } return (v > 150 && v - r > 55) || (r > 150 && r - v > 70 && r - b > 50) || (r > 190 && v > 170 && v - b > 40); };
    const lum = (x, y) => (g[y * W + x] + g[(y + 1) * W + x]) / 2, top = x => { const p = (56 * W + x) * 4; return Math.max(px[p], px[p + 1], px[p + 2]); };
    const ab = [526, 601, 677].map(x => { let l = 0, r = 0; for (let i = 5; i <= 16; i++) { l += lit(x - i, 56); r += lit(x + i, 56); }
      let gap = 0; for (const i of [-1, 0, 1, 2]) gap = Math.max(gap, Math.min(top(x - 5 + i), top(x + 6 + i)) - top(x + i)); const cut = gap > 45 || (l > 8) !== (r > 8); return cut ? [(l > 8) + (r > 8), 2] : [l + r > 16 ? 1 : 0, 1]; });
    let full = 0; for (let i = -16; i <= 16; i++) full += lit(753 + i, 56);
    const pt = pips(px, g, full > 24);
    const cr = money(g, 56.2, 1226, 1244, 1); return { hp, cr: cr[0], ab: hp === null ? null : ab, ult: hp === null ? null : pt };
  }

  /* ---------- tableau des scores (touche Tab) ----------
     Lignes 204 à 504. En observateur, il montre l'argent, l'arme, le bouclier et les K/D/A des dix joueurs. → null s'il n'est pas ouvert, sinon 10 × { agent, cr, arme, sh: 0 sans bouclier, 1 léger, 2 lourd, ult:[points, total], kda:[kills, morts, assists] } */
  const TY = [33.3, 55.8, 78.6, 101, 123.7, 186.3, 209, 231.7, 254.3, 277], TH = 300, TA = 21; let GUN = [];
  const guns = list => { GUN = list.map(a => { let m = 0; const v = Float32Array.from(a.px); for (const z of v) m += z; m /= v.length; let s = 0; for (let i = 0; i < v.length; i++) { v[i] -= m; s += v[i] * v[i]; } return { name: a.name, v, n: Math.sqrt(s) }; }); };   // silhouettes : 90×24, centrées
  function row(px, y) {   // agent de la ligne
    let b = { name: '', r: 0 }, two = 0;
    for (const a of AG) { let m = 0; const t = a.t; for (const ox of [382, 383]) for (const oy of [Math.round(y - 10.5), Math.round(y - 9.5)]) m = Math.max(m, match(px, t, oy * W + ox)[0]); if (m > b.r) { two = b.r; b = { name: a.name, r: m }; } else if (m > two) two = m; }
    return b.r > .55 && b.r - two > .1 ? b.name : '';
  }
  /* kills, morts, assists : un ou deux chiffres centrés dans leur colonne. null : pas sûr */
  function kda(g, y) {
    return [635.6, 662.2, 688.8].map(x => {
      const [u, t, o] = [0, -2.6, 2.6].map(e => { const p = patch(g, x + e, y, 7.2, 9.7), d = digit(p), n = sign(p)[0]; return k => d[k] === undefined ? d : d[k] * n; }), top = (f, a) => best(f(-1), a, 9);
      const i = top(u, 0), d = top(t, 1), c = top(o, 0), one = u(i) * (1 - Math.min(t(d), o(c))), two = t(d) * o(c); return Math.max(one, two) < .45 ? null : one >= two ? i : d * 10 + c;
    });
  }
  function board(px) {
    if (!row(px, TY[0]) && !row(px, TY[5]) && !row(px, TY[2])) return null;
    const names = TY.map(y => row(px, y)); if (names.filter(Boolean).length < 7) return null;
    const g = grey(px, TH);
    return TY.map((y, k) => {
      const cr = money(g, y, 834, 848, .75, 832), y0 = Math.round(y) - 12;
      let gun = { name: '', r: 0 };
      for (const a of GUN) for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) {
        let m = 0, s = 0, c = 0; for (let j = 3; j < 21; j++) for (let i = 0; i < 90; i++) m += g[(y0 + dy + j) * W + 696 + dx + i]; m /= 18 * 90;
        for (let j = 3; j < 21; j++) for (let i = 0; i < 90; i++) { const v = g[(y0 + dy + j) * W + 696 + dx + i] - m; s += v * v; c += v * a.v[j * 90 + i]; }
        const r = c / (Math.sqrt(s) * a.n + 1); if (r > gun.r) gun = { name: a.name, r };
      }
      const d = x => { const p = digit(patch(g, x, y, 6.4, 9)), i = best(p, 0, 9); return [i, p[i]]; }, a = d(573.9), b = d(591), u = a[1] > .8 && b[1] > .8 && b[0] >= 5 && a[0] <= b[0] ? [a[0], b[0]] : null;
      let bg = 0, sh = 0; for (let j = 6; j < 19; j++) for (const x of [780, 782, 803, 805]) bg += g[(y0 + j) * W + x] / 52; for (let j = 6; j < 19; j++) for (let x = 786; x < 799; x++) sh += g[(y0 + j) * W + x] - bg > (255 - bg) * .45;
      return { agent: names[k], cr: cr[0], arme: gun.r > .66 ? gun.name : '', sh: sh > 58 ? 2 : sh > 20 ? 1 : 0, ult: u, kda: kda(g, y) };
    });
  }

  /* ---------- historique des rounds, au milieu du tableau ----------
     Une ligne par équipe (celle de gauche en haut), une icône par round gagné. → 24 × null ou { d:[teinte haut, teinte bas], w: 0 en haut | 1 en bas, m:{ e, d, t, x } } :
     ressemblance avec élimination, désamorçage, temps écoulé, explosion. Modèles 13×13 : teinte (vert moins rouge), puis clarté. */
  const ICO = Object.fromEntries(Object.entries({
    e: ['0000011100000001223332210001234555432101245677765421234678987643223578999875321357899987531235789998753223467898764321245677765421012345554321000122333221000000011100000', '0000000000000013111211131003654555456300158876788510014897579841001576777675100176479746710015767776751001489757984100158876788510036545554563001311121113100000000000000'],
    d: ['0002222221000001344443210001245666532101135677764320113678887532101368999864210136899997420124688999852012467789985200135667776410012345555531000123333331000001222111000', '0000111120011001354256200100169417940011116963794101111698689410011148768720000014987972000013797689610011498415972000168510268500026520002760001310000134000000000001100'],
    t: ['0000111110000001123332110001234555432101134566654311123456665432101245666542100134677764310013689998631001469999964100135799975310012467876421000134555431000001222221000', '0233433343320137877777873101584232485100026510156200100374147300100016858610000000488840000000279997200000258999852000159999999510037999999973001333333333100000000000000'],
    x: ['0000000000000000011211000000012333210000012345432100012456665421013456787654313568899988653368999999986346899989998643578777778753356665556665324454434454422333322233332', '1212223222121111113531111101111474111101110169610111123126962132102544797445200168887888610114998689941126799646997622799631369972059730003795002441000144200000000000000']
  }).map(([k, l]) => [k, l.map(s => { const v = Float32Array.from(s, Number), m = v.reduce((a, b) => a + b) / 169; let n = 0; v.forEach((x, i) => { v[i] = x - m; n += v[i] * v[i]; }); return { v, n: Math.sqrt(n) }; })]));
  function hist(px) {
    const sig = [p => px[p + 1] - px[p], p => px[p] * .299 + px[p + 1] * .587 + px[p + 2] * .114];
    const cut = (c, cx, cy) => { const o = new Float32Array(169), f = sig[c], x0 = Math.floor(cx), y0 = Math.floor(cy), u = cx - x0, v = cy - y0; for (let j = 0; j < 13; j++) for (let i = 0; i < 13; i++) { const p = ((y0 + j - 6) * W + x0 + i - 6) * 4, q = p + W * 4; o[j * 13 + i] = (f(p) * (1 - u) + f(p + 4) * u) * (1 - v) + (f(q) * (1 - u) + f(q + 4) * u) * v; } return o; };
    const ncc = (a, t) => { let m = 0, s = 0, c = 0; for (const x of a) m += x / 169; for (let i = 0; i < 169; i++) { const x = a[i] - m; s += x * x; c += x * t.v[i]; } return c / (Math.sqrt(s) * t.n + 1); };
    return Array.from({ length: 24 }, (_, n) => {
      const x = 444.8 + 14.46 * (n + (n > 11)), Y = [146.9, 163.6], hue = Y.map(y => cut(0, x, y));
      const d = hue.map(a => { let c = 0, r = 0; for (let j = 0; j < 13; j++) for (let i = 0; i < 13; i++) { const v = a[j * 13 + i]; if (i > 2 && i < 10 && j > 2 && j < 10) c += v / 49; else if (!i || !j || i > 11 || j > 11) r += v / 48; } return c - r; });
      const w = Math.abs(d[0]) > Math.abs(d[1]) ? 0 : 1; if (Math.abs(d[w]) < 14 || Math.abs(d[1 - w]) > Math.abs(d[w]) * .6) return null;
      const sg = Math.sign(d[w]), H = [-.5, 0, .5].map(o => cut(0, x + o, Y[w])), G = [-.7, 0, .7].flatMap(o => [-.5, 0, .5].map(q => cut(1, x + o, Y[w] + q))), m = {};
      for (const k in ICO) { const a = Math.max(...H.map(c => ncc(c, ICO[k][0]) * sg)), b = G.map(c => ncc(c, ICO[k][1])); m[k] = .4 * a + .6 * Math.max(...b, sg < 0 ? -Math.min(...b) : -1); }   // une icône rouge peut être plus sombre que le décor
      return { d, w, m };
    });
  }

  function read(px) {
    const g = grey(px, H);
    // spike posé : triangle rouge à la place du chrono, sans rouge autour
    let ri = 0, ni = 0, ro = 0, no = 0;
    for (let y = 11; y < 56; y++) for (let x = 609; x < 674; x++) { const d = Math.abs(x - 641), h = 27 * (60 - y) / 52, inn = d < h - 3; if (!inn && !(d > h + 5 && y > 26)) continue;
      const p = (y * W + x) * 4, r = px[p], z = r > 105 && r > 1.9 * px[p + 1] && r > 1.9 * px[p + 2]; if (inn) { ni++; ri += z; } else { no++; ro += z; } }
    const time = timer(g), planted = ri / ni - ro / no > .15 && time[1] < .9;
    // fond de chaque équipe : rouge pour celle qui attaque, vert pour celle qui défend
    const tint = x0 => { let s = 0; for (let y = 23; y < 43; y++) for (let x = x0; x < x0 + 12; x++) { const p = (y * W + x) * 4; s += px[p] - px[p + 1]; } return s / 240; }, side = tint(500) - tint(768);
    const slots = X.map((_, k) => slot(px, g, k)), pick = k => { const b = Math.max(...slots.map(s => s[k])), at = slots.findIndex(s => s[k] === b), two = Math.max(...slots.filter((_, i) => i !== at).map(s => s[k])); return [at, b, two]; };
    const on = pick('on'), sp = pick('spike');
    slots.forEach((s, i) => { s.on = i === on[0] && on[1] > .55 && on[1] - on[2] > .08; s.spike = !planted && i === sp[0] && sp[1] > .6; });
    return { l: score(g, 548.5, 543, 554, 33.5), r: score(g, 731.5, 726, 737, 33), time: planted ? ['', 0] : time, planted, side, atk: Math.abs(side) > 25 ? (side > 0 ? 'l' : 'r') : null, slots };
  }
  return { read, low, board, hist, grey, kda, agents, guns, W, H, A, TA, TH, TY };
})();

/* ================= LIAISON AVEC OBS =================
   Protocole obs-websocket 5 (OBS 28 et plus). Messages reçus : { start:{ port, key, icons, armes } } ou { stop:true } ; envoyés : { st, d } ou { lu, bas, tab, hist } */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) (() => {
  const EVERY = 200;   // une lecture toutes les 200 ms
  let cfg = null, ws = null, src = '', busy = 0, retry = 0, timer = 0, n = 0, ready = null, last = '';
  const cv = new OffscreenCanvas(Lecture.W, 720), g = cv.getContext('2d', { willReadFrequently: true });
  const st = (s, d) => { if (last !== s + d) { last = s + d; postMessage({ st: s, d: d || '' }); } };
  const sha = async s => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))));
  async function icons(list, armes) {
    const c = new OffscreenCanvas(90, 27), z = c.getContext('2d', { willReadFrequently: true }), out = [], gun = [];
    const small = async (blob, w, h) => { const b = await createImageBitmap(blob, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); return b; };
    const px = (b, x, y, w, h) => { z.clearRect(0, 0, 90, 27); z.drawImage(b, x, y); b.close(); return z.getImageData(0, 0, w, h).data; };
    await Promise.all(list.map(async a => { try {
      /* une image déjà affichée par la page est en cache sans autorisation de lecture : on la redemande */
      const f = await (await fetch(a.icon).catch(() => fetch(a.icon, { cache: 'reload' }))).blob(), b = await small(f, Lecture.A, Lecture.A), t = await small(f, Lecture.TA, Lecture.TA);
      out.push({ name: a.name, px: px(b, 0, 0, Lecture.A, Lecture.A), small: px(t, 0, 0, Lecture.TA, Lecture.TA) });
    } catch (e) {} }).concat(armes.map(async n => { try {   // dans le tableau, une silhouette fait le tiers de l'image de assets/armes, centrée
      const f = await (await fetch(new URL(`assets/armes/${n}.webp`, self.location.href))).blob(), o = await createImageBitmap(f), w = Math.round(o.width / 3), h = Math.round(o.height / 3); o.close();
      gun.push({ name: n, px: px(await small(f, w, h), (90 - w) >> 1, (24 - h) >> 1, 90, 24).filter((_, i) => i % 4 === 3) });
    } catch (e) {} })));
    Lecture.agents(out); Lecture.guns(gun);
  }
  const ask = (type, data) => { try { ws.send(JSON.stringify({ op: 6, d: { requestType: type, requestId: type + (++n), requestData: data || {} } })); } catch (e) {} };
  const shot = () => { if (!cfg || !ws || ws.readyState !== 1) return; busy = Date.now(); ask('GetSourceScreenshot', { sourceName: src, imageFormat: 'jpg', imageWidth: 1280, imageHeight: 720, imageCompressionQuality: 92 }); };
  const next = ms => { clearTimeout(timer); timer = setTimeout(shot, ms); };
  /* la source du fichier OBS s'appelle « Valorant » ; sinon la première capture trouvée */
  function choose(list) {
    const by = f => (list.find(f) || {}).inputName, kind = k => by(i => (i.unversionedInputKind || i.inputKind || '').includes(k));
    src = by(i => i.inputName === 'Valorant') || by(i => /valorant/i.test(i.inputName) && /capture/.test(i.inputKind)) || kind('game_capture') || kind('window_capture') || kind('monitor_capture') || '';
    if (src) shot(); else { st('source'); timer = setTimeout(() => ask('GetInputList'), 3000); }
  }
  async function image(b, t) {
    g.drawImage(b, 0, 0, Lecture.W, 720); b.close();
    const px = (y, h) => g.getImageData(0, y, Lecture.W, h).data, lu = Lecture.read(px(0, Lecture.H));
    const tb = px(204, Lecture.TH), tab = Lecture.board(tb);
    postMessage({ lu, bas: Lecture.low(px(640, Lecture.H)), tab, hist: tab && Lecture.hist(tb), t });
  }
  function open() {
    clearTimeout(retry); clearTimeout(timer); last = ''; if (!cfg) return; if (ws) { ws.onclose = null; ws.close(); } let s; const again = () => { ws = null; clearTimeout(timer); if (cfg) retry = setTimeout(open, 3000); };
    try { s = ws = new WebSocket('ws://127.0.0.1:' + cfg.port); } catch (e) { st('absent'); return again(); }
    s.onclose = e => { if (s !== ws) return; if (e.code === 4009) st('refuse'); else st('absent'); again(); };
    s.onmessage = async e => {   // s !== ws : réponse d'une ancienne connexion, arrivée après une pause
      if (s !== ws) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.op === 0) {
        const a = m.d.authentication, d = { rpcVersion: 1, eventSubscriptions: 0 };
        if (a) d.authentication = await sha(await sha(cfg.key + a.salt) + a.challenge); if (s === ws) s.send(JSON.stringify({ op: 1, d }));
      } else if (m.op === 2) { await ready; if (s === ws) ask('GetInputList'); }
      else if (m.op === 7) {
        const ok = m.d.requestStatus && m.d.requestStatus.result, r = m.d.responseData || {};
        if (m.d.requestType === 'GetInputList') return choose(ok ? r.inputs || [] : []);
        if (!ok) { st('source'); src = ''; clearTimeout(timer); timer = setTimeout(() => ask('GetInputList'), 2000); return; }
        let bad = false; try { await image(await createImageBitmap(await (await fetch(r.imageData)).blob()), performance.now()); } catch (x) { bad = true; }
        if (s !== ws) return; bad ? st('source') : st('ok', src);
        next(Math.max(20, EVERY - (Date.now() - busy)));
      }
    };
  }
  onmessage = async e => {
    if (e.data.image) { await ready; return image(e.data.image, e.data.t); }   // vidéo ou capture ouverte dans la page Aperçu
    if (e.data.stop) { cfg = null; clearTimeout(timer); clearTimeout(retry); if (ws) { ws.onclose = null; ws.close(); ws = null; } last = ''; return; }
    const c = e.data.start; if (!ready) ready = icons(c.icons, c.armes || []); if (c.port) { cfg = c; open(); }
  };
})();

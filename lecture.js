'use strict';
/* PRIZM Cast : lit l'écran d'observateur de Valorant sur l'image de la source « Valorant » d'OBS : la barre du haut, le joueur observé en bas, et le tableau (Tab) quand il est ouvert.
   Tourne à part (Worker) pour ne pas ralentir les animations. L'image vient d'OBS (serveur WebSocket) en 1280×720, sans l'overlay.
   Lecture.read(px) → { l:[score, sûreté, sûreté de chaque score], r:[…], time:[texte, sûreté, sûreté de chaque seconde], planted, atk:'l'|'r'|null, slots:[10 × { agent, ok, alive, hp, ult, on, spike }] } */
const Lecture = (() => {
  const W = 1280, H = 80;   // seules les 80 premières lignes servent
  const X = [310, 354, 398, 442, 486, 794, 838, 882, 926, 970];   // centre des portraits, équipe de gauche puis de droite
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  /* ---------- chiffres : petits réseaux appris sur des images publiques (165 pixels → 0 à 9, ou rien) ----------
     HAUT : score et chrono, y compris sur un décor très clair ; NET : vie, argent et tableau */
  const HAUT = {"h": 48, "s": [0.01148605439811945, 0.014312133193016052], "w": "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"};
  const NET = {"h": 40, "s": [0.00821986049413681, 0.0165940560400486], "w": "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"};
  const PW = 11, PH = 15, IN = PW * PH, OUT = 11;
  const reseau = net => {
    const w = new Int8Array(b64(net.w).buffer), HID = net.h, O1 = IN * HID, O2 = O1 + HID, O3 = O2 + HID * OUT, h = new Float32Array(HID);
    return x => {
      const o = new Float32Array(OUT); let s = 0, m = -1e9;
      for (let j = 0; j < HID; j++) h[j] = w[O1 + j]; for (let i = 0; i < IN; i++) { const v = x[i]; if (v) for (let j = 0, q = i * HID; j < HID; j++) h[j] += v * w[q + j]; } for (let j = 0; j < HID; j++) h[j] = Math.max(0, h[j] * net.s[0]);
      for (let k = 0; k < OUT; k++) { let v = w[O3 + k]; for (let j = 0; j < HID; j++) v += h[j] * w[O2 + j * OUT + k]; o[k] = v * net.s[1]; m = Math.max(m, o[k]); }
      for (let k = 0; k < OUT; k++) s += o[k] = Math.exp(o[k] - m);
      for (let k = 0; k < OUT; k++) o[k] /= s; return o;
    };
  };
  const digit = reseau(NET), haut = reseau(HAUT);
  const best = (p, a, b) => { let k = a; for (let i = a + 1; i <= b; i++) if (p[i] > p[k]) k = i; return k; };
  function patch(g, cx, cy, pw, ph) {   // le blanc du texte est ramené entre 0 et 1, quel que soit le décor derrière
    const o = new Float32Array(IN); let lo = 255, hi = 0;
    for (let j = 0, n = 0; j < PH; j++) for (let i = 0; i < PW; i++, n++) {
      const x = cx - pw / 2 + (i + .5) * pw / PW - .5, y = cy - ph / 2 + (j + .5) * ph / PH - .5, a = x | 0, b = y | 0, u = x - a, v = y - b, q = b * W + a;
      const z = o[n] = (g[q] * (1 - u) + g[q + 1] * u) * (1 - v) + (g[q + W] * (1 - u) + g[q + W + 1] * u) * v; if (z < lo) lo = z; if (z > hi) hi = z;
    }
    for (let n = 0; n < IN; n++) o[n] = (o[n] - lo) / (hi - lo + 6); return o;
  }
  function score(g, u, t, o, y) {   // un chiffre au centre, ou deux → [score, sûreté, sûreté de chaque score de 0 à 29]
    const U = haut(patch(g, u, y, 14, 18)), D = haut(patch(g, t, y, 14, 18)), N = haut(patch(g, o, y, 14, 18)), iu = best(U, 0, 9), id = best(D, 1, 2), io = best(N, 0, 9), non = 1 - Math.min(D[id], N[io]);
    const p = Array.from({ length: 30 }, (_, n) => n < 10 ? U[n] * non : D[n / 10 | 0] * N[n % 10]), one = U[iu] * non, two = D[id] * N[io];
    return one >= two ? [iu, one, p] : [id * 10 + io, two, p];
  }
  /* « 1:23 », ou « 23.45 » en fin de round sur les versions récentes du jeu → [texte, sûreté, sûreté de chaque seconde de 0 à 100] */
  function timer(g) {
    const [m, d, s] = [623.5, 641.5, 653.5].map(x => haut(patch(g, x, 31, 15, 21.5))), [t, u, v, w] = [619.7, 631.6, 648, 660.4].map(x => haut(patch(g, x, 31.5, 15, 21.5))), c = v[best(v, 0, 9)] * w[best(w, 0, 9)];
    const p = Array.from({ length: 101 }, (_, n) => Math.max(m[n / 60 | 0] * d[(n % 60) / 10 | 0] * s[n % 10], n < 60 ? t[n / 10 | 0] * u[n % 10] * c : 0)); let b = 0; p.forEach((x, n) => { if (x > p[b]) b = n; });
    return [`${b / 60 | 0}:${String(b % 60).padStart(2, '0')}`, p[b], p];
  }

  /* ---------- losange du joueur observé et spike sous le porteur ---------- */
  const TPL = {"on": {"y": 5, "h": 14, "w": 26, "d": "AwUHCgsMCwwMCwkTGiQeEAkJBgoGBgYJCAgDBAUJCw0MCggNEzqArIQ4GQgICwcFBggIBwYGBgsMDw4LDBIjl7e5tHxDEQ4OCwkICwoLBQcHDRMRCw4WQYq/dC5zuJlEJxEZGxUMBw0HCw0iV2o4IkGNtnI2ESV7tpBDMVhxRR4RDg8RHnfC2J54pMCOLR8jEDCCwKWdzd+pUCsZXmNz0/T/79zozINmZGNpaHfM7O38/+icdGIfHy+d1d61lLi9czIoLigyYLbKudnZuWA1JxMUGUiIjVUvXLWtRSMXDUOfr2ZPfpBjKxoXDA4PFionEgYOW6SkVyBAq7RbHBUmKx8QDhAKDA0UEhQICAweWLydaqC1ZBweBRQVDwkLDAwMCwwKDAgIAgUSU5q8tFQaCgoGBgkABwYEDw0NDA0MDQoLCwsPMkdGIAkOEAkJBQcBAAgODAwQDxEYGBMRFQIGBw8SDA8PCwAIBQICBw=="}, "sp": {"y": 59, "h": 18, "w": 32, "d": "FBkhHyElISQjIyIiHyAfIykqGx4nJyQjIyQbFRAPDQoYHSAnPlJVWFdXW1lWWFZSVldNTlpaWVhUVE45IBYMDBwgIEFXUz85NzY8PTo7OiElODAwOzs8Pj49SU0zHhIRHB8wVWGm3tzp6uvp5OHMeorX4uTq6evj3dSgXEskEhEcH0dcjdfy2vH///r28tZygdXx9/v68eXs8s13TjAPDxUcVmTX6Mhyp/j668SGQSlCVILI7PTRc47r6cBPRBMSDhVNaMrkklKM5vCyXSUfNjQqJGC/77ZYZdHruFBLERAOFkpZldiemsXuulQ5THeXkWwsIGfK06uV1eWHUzoNDRQYOFZsv+31++hsOmWZhl1pk4hUO4v2+u3zr1ZRKA8RExYoWGuG7fn6zjxGm28yHyo4iZA3WvL69ORxWz8dDxASFB84XWTC9Pe6OEKhXBwiHxtxnjBS4fTspFBYKRoQDxETGyxEWoHd7rs6Q6BTGCggHGuXLkjc88ZmTz0dFREPEBIZHzZbXLrkwUBHoFgdJiMic5g2SOHulVRTKxwTDw8NFBkeMj1pctXKSjd9kWE5QniWazxa3cBaXy8hGBMQDg8UGhsnNl1llpJRMjxThIqYhUktN2Wme1pRJBoSDQoJERUaGx4oPFpNeLGEPSU3bGAiGT2fxHRNXDUVEAsHBAEUFhcaHBwkTViC4NOIVzk7Mi9lt+7eaFtKHgwGAwIAARQTFBgcHB0yWGe+6ObOwrGs0On397JTVyQRDQcFAwID"}};
  /* on : chaque ligne perd sa moyenne, le filet blanc horizontal de la barre ne compte donc plus. sp : sans le centre, qui laisse voir le décor */
  const MASK = { on: () => true, sp: (i, j) => Math.hypot(i - 15.5, j - 8.5) > 5.5 };
  for (const k in TPL) {
    const t = TPL[k], d = b64(t.d); t.L = []; t.s = 0; let all = [];
    for (let j = 0; j < t.h; j++) { const l = []; for (let i = 0; i < t.w; i++) if (MASK[k](i, j)) l.push([j * W + i, d[j * t.w + i]]); if (k === 'on') t.L.push(l); else all = all.concat(l); }
    if (all.length) t.L.push(all);
    t.L = t.L.map(l => { const m = l.reduce((s, p) => s + p[1], 0) / l.length; l.forEach(p => { p[1] -= m; t.s += p[1] * p[1]; }); return { at: Int32Array.from(l, p => p[0]), v: Float32Array.from(l, p => p[1]) }; });
  }
  function like(g, t, x) {
    let s = 0, c = 0; const o = t.y * W + x - t.w / 2;
    for (const l of t.L) { const n = l.at.length; let m = 0; for (let i = 0; i < n; i++) m += g[o + l.at[i]]; m /= n; for (let i = 0; i < n; i++) { const v = g[o + l.at[i]] - m; s += v * v; c += v * l.v[i]; } }
    return s / (t.w * t.h) < 1.5 ? 0 : c / Math.sqrt(s * t.s);
  }

  const clair = (g, x, y0 = 6) => { let s = 0; for (let y = y0; y < y0 + 12; y++) for (let i = -12; i < 12; i++) s += g[y * W + x + i]; return s / 288; };   // décor derrière la marque : sur du blanc elle ne se voit pas
  const grey = (px, h) => { const g = new Uint8Array(W * h); for (let i = 0, p = 0; i < g.length; i++, p += 4) g[i] = Math.min(px[p], px[p + 1], px[p + 2]); return g; };

  /* ---------- portraits : comparés aux icônes des agents (retournées pour l'équipe de droite) ; la barre les coupe à la 24e ligne ---------- */
  const A = 27; let AG = [];
  function prep(px, n0, flip, rows) {   // px : icône réduite à n0×n0, RVBA ; rows : lignes visibles
    const c = [], v = [], m = [0, 0, 0]; let n = 0;
    for (let y = 0; y < (rows || n0); y++) for (let x = 0; x < n0; x++) { const i = (y * n0 + (flip ? n0 - 1 - x : x)) * 4; if (px[i + 3] <= 200) continue; c.push(y * W + x); v.push(px[i], px[i + 1], px[i + 2]); n++; }
    const mean = v.reduce((a, b) => a + b, 0) / v.length; let s = 0; for (let i = 0; i < v.length; i++) { v[i] -= mean; s += v[i] * v[i]; }
    return { at: Int32Array.from(c), v: Float32Array.from(v), s };
  }
  const agents = list => { DERN.fill(null); AG = list.map(a => ({ name: a.name, l: prep(a.px, A, false, 24), r: prep(a.px, A, true, 24), t: a.small ? prep(a.small, 21, false, 19) : null })); };
  function match(px, t, o) {   // [ressemblance, force] : la force tombe quand le portrait n'est plus qu'un fantôme
    let m = 0, s = 0, c = 0; const n = t.at.length * 3;
    for (let i = 0; i < t.at.length; i++) { const p = (o + t.at[i]) * 4; m += px[p] + px[p + 1] + px[p + 2]; } m /= n;
    for (let i = 0, k = 0; i < t.at.length; i++) { const p = (o + t.at[i]) * 4; for (let j = 0; j < 3; j++, k++) { const v = px[p + j] - m; s += v * v; c += v * t.v[k]; } }
    return [c / Math.sqrt(s * t.s + 1), c / (t.s + 1)];
  }
  const DERN = new Array(10).fill(null);   // dernier agent reconnu à chaque place : s'il est toujours là, inutile de comparer aux autres
  function face(px, k) {
    const right = k > 4, x = X[k] + (right ? 0 : 1) - 13; let b = null;
    const essai = (a, dy = 0) => { for (const dx of [-1, 0, 1]) { const [r, f] = match(px, right ? a.r : a.l, (20 + dy) * W + x + dx); if (!b || r > b.r) b = { name: a.name, r, f, a }; } };
    if (DERN[k]) { essai(DERN[k]); if (b.r > .8) return b; }
    for (const a of AG) if (a !== DERN[k]) essai(a);
    if (b && b.r > .5 && b.r < .85) { const a = b.a; essai(a, -1); essai(a, 1); }   // image réduite autrement : le portrait peut tomber une ligne plus haut ou plus bas
    DERN[k] = b && b.r > .8 ? b.a : null; return b || { name: '', r: 0, f: 0 };
  }

  /* ---------- barre de vie ----------
     Blanche à partir de 50 ; rouge en dessous ; verte pendant un soin. La partie vide laisse voir le décor à travers un voile blanc (65 %) ; à 5 ou 6 de vie elle paraît entièrement vide.
     Toutes les longueurs sont essayées, de 2 en 2 : celle qui redessine le mieux la barre et ses bords gagne. Le flou de l'image, le blanc exact et le décor derrière la barre changent d'une capture à l'autre : ils sont essayés aussi.
     hp = null : décor trop clair pour voir où la barre s'arrête, on garde la dernière valeur sûre. pr : vraisemblance de chaque longueur, pour le suivi. */
  const BL = 26.9, BN = 27, BF = [252, 249, 246], B0 = -3, BC = 34, BH = 51;   // longueur en pixels ; couleur de la partie pleine ; colonnes regardées, bords compris ; longueurs essayées
  // FLOU[flou][longueur] : part pleine de chaque colonne, et colonnes que le bout de la barre touche
  const FLOU = [.5, 1, 1.8].map(s => {
    const phi = x => { const z = Math.abs(x) / s / Math.SQRT2, t = 1 / (1 + .3275911 * z), y = (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-z * z) / 2; return x > 0 ? 1 - y : y; };
    const cov = L => Float32Array.from({ length: BC }, (_, i) => { let v = 0; for (let q = 0; q < 4; q++) { const c = i + B0 + .125 + q * .25; v += (phi(c) - phi(c - L)) / 4; } return v; }), plein = cov(BL);
    return Array.from({ length: BH }, (_, h) => { const f = h ? cov(BL * h / (BH - 1)) : new Float32Array(BC); let a = 0, b = BC; while (a < BC && plein[a] - f[a] < .01) a++; while (b > a && f[b - 1] < .01) b--; return { f, a, b }; });
  });
  const bv = new Float32Array(BC * 3), bd = new Float32Array(BC * 3), ba = new Float32Array(BC * 3), bg = new Float32Array(BC * 9), bw = new Float32Array(BC * 9), cf = new Float32Array(BC + 1), ce = new Float32Array(BC + 1);
  function barre(px, k, vit) {
    const x0 = X[k] + (k > 4 ? -14.1 : -13.32), a0 = Math.floor(x0), u = x0 - a0, at = (y, i, c) => { const p = (y * W + a0 + i) * 4 + c; return px[p] * (1 - u) + px[p + 4] * u; };   // bord gauche mesuré sur des captures : il n'est pas le même des deux côtés
    let pn = 0, pd = 300, sn = 0, sd = 300;   // présence : 1 sur une barre blanche, 0 sans barre ; s : même mesure contre le plus clair du dessus et du dessous (un bord de décor clair ne passe pas)
    for (let n = 0, i = B0; n < BC; n++, i++) for (let c = 0; c < 3; c++) {
      const v = bv[n * 3 + c] = (at(52, i, c) + at(53, i, c)) / 2; bd[n * 3 + c] = (at(57, i, c) + at(58, i, c)) / 2; ba[n * 3 + c] = at(48, i, c);
      if (i > 1 && i < 25) { const d = (at(58, i, c) + at(59, i, c)) / 2, t = at(47, i, c), h = (t + 2 * d) / 3, m = Math.max(t, d); pn += (v - h) * (BF[c] - h); pd += (BF[c] - h) ** 2; sn += (v - m) * (BF[c] - m); sd += (BF[c] - m) ** 2; }
    }
    const p = pn / pd, s = sn / sd, pr = new Float32Array(BH).fill(1e9); if (p <= .5 && !vit) return { hp: null, col: 'blanc', n: 0, p, s, q: 0, pr: null };
    // rouge ou verte seulement si le début de la barre l'est nettement plus que le décor ; presque vide (r0) : seulement plus que la suite de la barre et que le décor à sa gauche
    const teinte = (z, i0, i1, f) => { let m = 0; for (let i = i0 - B0; i < i1 - B0; i++) m += f(z[i * 3], z[i * 3 + 1], z[i * 3 + 2]); return m / (i1 - i0); };
    const net = f => { const e = Math.max(teinte(bv, 0, 2, f), teinte(bv, 1, 3, f), teinte(bv, 2, 4, f)); return Math.min(e, e - teinte(bd, 0, 5, f), e - teinte(ba, 0, 5, f)); };
    const rou = (r, g, b) => r - (g + b) / 2, r0 = bv[(1 - B0) * 3 + 1] < 200 ? Math.min(teinte(bv, 0, 1, rou) - teinte(bv, 5, 14, rou), teinte(bv, 0, 1, rou) - teinte(bv, -2, -1, rou)) : 0, nr = net(rou), nv = net((r, g) => g - r);
    // blanc de cette barre : pris sur son début, toujours plein quand elle est blanche
    const moi = [0, 1, 2].map(c => { const z = []; for (let i = 2; i < 12; i++) z.push(bv[(i - B0) * 3 + c]); z.sort((a, b) => a - b); return (z[4] + z[5]) / 2; }), T = [];
    const blanche = Math.min(...moi);
    if (r0 <= 22 && blanche > 160) { T.push(['blanc', BF, 24, 50, 0]); if (blanche > 220) T.push(['blanc', moi, 24, 50, 60 + 5 * moi.reduce((s, v, c) => s + Math.abs(v - BF[c]), 0)]); } if (r0 <= 22 && nr <= 20 && nv <= 40) T.push(['vide', BF, 0, 0, 200]);
    if (Math.max(nr, r0) >= 8 || blanche <= 160 && nv < 20) T.push(['rouge', [200, 90, 102], 0, 25, 0]); if (nv >= 40) T.push(['vert', [95, 246, 172], 0, 50, 0]);
    // décor derrière chaque colonne : celui du dessus, du dessous ou le mélange, au mieux
    let b = -1, col = 'blanc', rien = 0; for (let i = 0; i < BC; i++) { let z = 135; for (let m = 0; m < 3; m++) { let e = 0; for (let c = 0; c < 3; c++) { const q = i * 3 + c, d = ba[q] * m / 2 + bd[q] * (1 - m / 2); bg[m * BC * 3 + q] = d; bw[m * BC * 3 + q] = 164 + 4 * (2 - c) + (.31 + .01 * c) * d; e += Math.abs(d - bv[q]); } if (e < z) z = e; } rien += z; }
    for (const F of FLOU) { const In = F[BH - 1].f; for (const [nom, w, h0, h1, plus] of T) {
      const cout = (i, f) => { const n = In[i], g = n - f, o = 1 - n, q = i * 3, x = f * w[0] - bv[q], y = f * w[1] - bv[q + 1], z = f * w[2] - bv[q + 2]; let r = 135; for (let m = 0, p = q; m < 3; m++, p += BC * 3) { const e = Math.abs(x + g * bw[p] + o * bg[p]) + Math.abs(y + g * bw[p + 1] + o * bg[p + 1]) + Math.abs(z + g * bw[p + 2] + o * bg[p + 2]); if (e < r) r = e; } return r; };
      // loin du bout de la barre, une colonne est pleine ou vide : sommes faites une fois pour toutes
      for (let i = 0; i < BC; i++) { cf[i + 1] = cf[i] + cout(i, In[i]); ce[i + 1] = ce[i] + cout(i, 0); }
      for (let h = h0; h <= h1; h++) { const { f, a, b: z } = F[h]; let e = plus + ce[BC] - ce[Math.max(a, z)] + cf[a]; for (let i = a; i < z; i++) e += cout(i, f[i]); if (e < pr[h]) { pr[h] = e; if (b < 0 || e < pr[b]) { b = h; col = nom; } } }
    } }
    if (b < 0) return { hp: null, col: 'blanc', n: 0, p, s, q: 0, pr: null };
    if (pr[b] > 2200) return { hp: null, col: 'blanc', n: 0, p, s, q: 0, pr: null };   // rien ne ressemble à une barre : elle est cachée
    const gain = (rien - pr[b]) / 30, vue = col === 'rouge' ? nr > 30 || r0 > 16 : col === 'vert', n = p > .5 || vue && gain > (p > .2 ? 1.5 : 4) ? 25 : 0;
    let alt = 1e9; for (let h = 0; h < BH; h++) if (Math.abs(h - b) > 4) alt = Math.min(alt, pr[h]); const q = (alt - pr[b]) / 30, flou = pr[b] > 1200 && q < 1; for (let h = 0; h < BH; h++) pr[h] = Math.max(-99, -pr[h] / 30);
    return { hp: q < .15 || flou ? null : b > 47 ? 1 : Math.max(.03, b / (BH - 1)), col: col === 'vide' ? 'rouge' : col, n, p: n ? Math.max(p, vue ? 1 : 0) : p, s: vue && n ? Math.max(s, 1) : s, q, pr };
  }

  const YE = [237, 246, 155], GR = [75, 165, 125], ULT = [[14, 21, .57], [23, 29, .5], [36, 43, .5]];
  function slot(px, g, k) {
    const x = X[k], f = face(px, k), at = (y, i, c) => px[(y * W + x + i) * 4 + c];
    const v = barre(px, k, f.r > .7), bar = v.n;
    // croix rouge posée sur le portrait à la mort
    let cross = 0; for (let y = 22; y < 44; y++) for (let i = -10; i <= 10; i++) if (at(y, i, 0) > 175 && at(y, i, 1) < 95 && at(y, i, 2) < 95) cross++;
    const dead = cross > 90 && bar < 12 && f.r < .88, ok = f.r > .7 && f.f > .45, alive = !dead && (ok || bar >= 20 && v.s > .35);
    // boîte jaune derrière le portrait : ultime prêt. De chaque côté du portrait et ligne par ligne, le dedans est comparé à ce que donnerait la boîte jaune, la boîte verte ou rien, d'après le décor juste à côté
    let ult = 0;
    for (const [y0, y1, a] of ULT) { let s = 0; for (let y = y0; y < y1; y++) for (const sd of [-1, 1]) {
      let e0 = 0, eg = 0, e1 = 0;
      for (let c = 0; c < 3; c++) {
        const i = (at(y, sd * 11, c) + at(y, sd * 12, c)) / 2, o = (at(y, sd * 16, c) + at(y, sd * 17, c) + at(y, sd * 18, c)) / 3, b = (i - a * YE[c]) / (1 - a);
        e0 += Math.abs(i - o); eg += Math.abs(i - .45 * o - .55 * GR[c]); e1 += Math.abs(i - (1 - a) * o - a * YE[c]) + (Math.max(0, -20 - b) + Math.max(0, b - 275)) * (1 - a);
      }
      s += Math.min(75, e0, eg) - Math.min(75, e1);
    } ult += s / (y1 - y0); }
    // sur : la lecture « en vie » ou « mort » ne fait aucun doute
    return { agent: f.r > .7 ? f.name : '', near: f.name, sim: f.r, ok, alive, sur: alive ? f.r > .8 && bar >= 20 : cross > 90 || f.r < .6 && Math.abs(v.p) < .15, bar, cross, hp: v.hp, col: v.col, q: v.q, pr: v.pr, ultv: ult, ult: ult > 3, ultn: ult < -20, on: like(g, TPL.on, x), spike: like(g, TPL.sp, x) };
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
    const c = [392.5, 407.5, 424.5].map(one), d = [401.5, 417].map(one), o = one(410), two = d[0][1] * d[1][1];
    if (!c[1][0] && !c[2][0] && (c[0][0] === 1 ? c[0][1] * c[1][1] * c[2][1] > .5 : c[1][1] * c[2][1] > .95)) hp = 100;   // deux zéros nets à ces places : c'est 100, même si le 1 se perd dans le décor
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

  /* ---------- spike posé : l'icône rouge à la place du chrono ----------
     Comparée à un modèle, un point sur deux, de deux façons : l'écart entre le rouge et les autres couleurs, et le vert seul (décors rouges ou orange). Rend [les deux additionnées, la première] */
  const POSE = ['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'].map(t => { const v = Float32Array.from(b64(t)), m = v.reduce((a, b) => a + b) / v.length; let s = 0; v.forEach((x, i) => { v[i] = x - m; s += v[i] * v[i]; }); return { v, s, p: new Float32Array(v.length) }; });
  function pose(px) {
    let n = 0; const [a, b] = POSE;
    for (let y = 0; y < 29; y++) for (let x = 0; x < 33; x++, n++) { let u = 0, v = 0; for (const o of [0, 1, W, W + 1]) { const p = ((6 + y * 2) * W + 608 + x * 2 + o) * 4; u += px[p] - Math.max(px[p + 1], px[p + 2]); v += px[p + 1]; } a.p[n] = u / 4; b.p[n] = v / 4; }
    const [r, g] = POSE.map(t => { let m = 0, s = 0, c = 0; for (const v of t.p) m += v; m /= n; for (let i = 0; i < n; i++) { const v = t.p[i] - m; s += v * v; c += v * t.v[i]; } return c / Math.sqrt((s + 1e4) * t.s); }); return [r + Math.max(0, g), r];
  }

  /* chaque zone est lue à part : si l'une plante, elle rend une valeur « pas lu » et les autres continuent. NON : combien de fois de suite chaque zone a planté */
  const NON = {}, dit = new Set(), zone = (nom, f, secours) => { try { const v = f(); NON[nom] = 0; return v; } catch (e) { NON[nom] = (NON[nom] || 0) + 1; if (!dit.has(nom)) { dit.add(nom); console.error('PRIZM Cast, lecture : ' + nom, e); } return secours; } };
  /* zones en panne depuis au moins trois lectures ; plus de deux joueurs en panne : « les joueurs » */
  const pannes = () => { const L = Object.keys(NON).filter(k => NON[k] > 2), j = L.filter(k => k.startsWith('le joueur n°')); return j.length > 2 ? L.filter(k => !j.includes(k)).concat('les joueurs') : L; };
  /* joueur ou spike illisible : on redonne sa dernière lecture */
  const VU = new Array(10).fill(null), RIEN = { agent: '', near: '', sim: 0, ok: false, alive: true, sur: false, bar: 0, cross: 0, hp: null, col: 'blanc', q: 0, pr: null, ultv: 0, ult: false, ultn: false, on: 0, spike: 0 }, zeros = n => new Array(n).fill(0); let VUP = [0, 0];
  function read(px) {
    const g = grey(px, H);
    const time = zone('le chrono', () => timer(g), ['', 0, zeros(101)]), plv = VUP = zone('le spike posé', () => pose(px), VUP), planted = plv[0] > .85 && time[1] < .9;
    // fond de chaque équipe : rouge pour celle qui attaque, vert pour celle qui défend
    const tint = x0 => { let s = 0; for (let y = 23; y < 43; y++) for (let x = x0; x < x0 + 12; x++) { const p = (y * W + x) * 4; s += px[p] - px[p + 1]; } return s / 240; }, side = zone('les côtés', () => tint(500) - tint(768), 0);
    const slots = X.map((_, k) => ({ ...(VU[k] = zone('le joueur n°' + (k + 1), () => slot(px, g, k), VU[k] || RIEN)) })), pick = k => { const b = Math.max(...slots.map(s => s[k])), at = slots.findIndex(s => s[k] === b), two = Math.max(...slots.filter((_, i) => i !== at).map(s => s[k])); return [at, b, two]; };
    if (!zone('le joueur observé', () => { const on = pick('on'), sp = pick('spike');
      slots.forEach((s, i) => { s.onv = s.on; s.onc = clair(g, X[i]); s.spv = s.spike; s.spc = clair(g, X[i], TPL.sp.y); s.on = i === on[0] && on[1] > .36 && on[1] - on[2] > .1; s.spike = !planted && i === sp[0] && sp[1] > .5; }); return true; })) slots.forEach(s => { s.on = s.spike = false; });
    const non = [0, 0, zeros(30)], sc = zone('le score', () => [score(g, 548.5, 543, 554, 33.5), score(g, 731.5, 726, 737, 33)], [non, non]);
    return { l: sc[0], r: sc[1], time: planted ? ['', 0] : time, planted, plv, tc: clair(g, 641), side, atk: Math.abs(side) > 25 ? (side > 0 ? 'l' : 'r') : null, slots };
  }
  /* ---------- où est la barre ? ----------
     Résolution étirée (4:3, 16:10…) ou capture un peu décalée : tout est plus large et les repères ci-dessus tombent à côté. Les dix barres de vie, toujours à la même distance les unes des autres, donnent l'échelle.
     px : haut de l'image brute, CH lignes. → [{ sx, sy, dx, dy }], les plus probables d'abord ; un point (x, y) de la barre normale est en (640 + dx + sx (x - 640), dy + sy y) */
  const CH = 110;
  function cherche(px) {
    const g = grey(px, CH), C = new Float32Array(W + 1), out = [];
    for (let y = 30; y < CH - 2; y++) {
      for (let x = 0; x < W; x++) C[x + 1] = C[x] + (g[y * W + x] + g[(y + 1) * W + x]) / 2;
      const moy = (a, b) => (C[Math.round(b)] - C[Math.round(a)]) / (Math.round(b) - Math.round(a)); let m = null;
      for (let sx = .8; sx < 1.46; sx += .01) for (let dx = -12; dx <= 12; dx += 2) {
        const eq = k0 => { let s = 0; for (let k = k0; k < k0 + 5; k++) { const c = 640 + dx + sx * (X[k] - 640), v = moy(c - 11 * sx, c + 11 * sx); s += Math.max(-20, Math.min(60, v - moy(c - 21 * sx, c - 16 * sx), v - moy(c + 16 * sx, c + 21 * sx))); } return s; };
        const s = Math.max(eq(0), 0) + Math.max(eq(5), 0); if (!m || s > m.s) m = { s, sx, dx, y };
      }
      if (m.s > 80) out.push(m);
    }
    out.sort((a, b) => b.s - a.s); const L = [];
    for (const m of out) { if (L.length > 3) break; if (!L.some(o => Math.abs(o.y - m.y) < 4)) L.push(m); }
    return L.flatMap(m => [1, m.sx].map(sy => ({ sx: m.sx, sy, dx: m.dx, dy: m.y + .5 - sy * 52.5 })));
  }
  /* à quel point la barre est bien cadrée : portraits reconnus et chrono */
  const note = lu => lu.slots.reduce((s, o) => s + (o.ok ? o.sim : 0), 0) + (lu.planted ? .8 : lu.time[1]);

  return { zone, pannes, cherche, note, CH, read, low, board, hist, grey, kda, agents, guns, W, H, A, TA, TH, TY };
})();

/* ce qui compte à l'écran dans une lecture : si ça change, l'image suivante est relue tout de suite pour confirmer (chaque mort, chaque score demande deux lectures d'accord) */
Lecture.signe = lu => [lu.planted, lu.l[0], lu.r[0], ...lu.slots.map(o => (o.alive ? 'o' : 'x') + (o.on ? '*' : '') + (o.spike ? 's' : '') + (o.hp == null ? '' : Math.round(o.hp / .04)))].join();

/* ================= LIAISON AVEC OBS =================
   Protocole obs-websocket 5 (OBS 28 et plus). Messages reçus : { start:{ port, key, film, icons, armes } }, { stop:true } ou { prise, image, ms } ; envoyés : { lu, bas, tab, hist }, { st, d } ou { prise } ; st 'ok' : d nomme les zones pas lues, 'vide' : la source, 'image' et 'bug' : le message d'erreur */
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) (() => {
  /* 10 lectures par seconde, et une de plus dès que quelque chose change. Si OBS met du temps à donner l'image (PC chargé), on espace pour lui laisser un tiers du temps ; hors match, 3 par seconde suffisent */
  const VITE = 100, LENT = 400, REPOS = 300; let cout = 20, sans = 0, tabT = -1e9;
  /* ancienne cadence (deux tiers du temps laissés à OBS, pas de relecture) : pendant un coup de frein, ou toujours avec &cadence=ancienne à la fin de l'adresse de la source dans OBS */
  const doux = () => cfg && cfg.ancienne || Date.now() < freinT;
  const pas = () => vif && !doux() ? 0 : Math.max(sans > 30 ? REPOS : VITE, Math.min(LENT, cout * (doux() ? 3 : 1.5)));
  /* une lecture vient d'être faite : la suivante doit-elle être immédiate ? Jamais deux fois de suite, et seulement si la barre est à l'écran */
  let vif = false, avant = '';
  const juge = lu => { const z = Lecture.signe(lu); vif = !vif && !sans && avant !== '' && z !== avant; avant = z; compte(); if (Date.now() - statT > 2000) { statT = Date.now(); ask('GetStats'); } };
  /* frein : toutes les 2 s, OBS dit combien d'images il a sautées (rendu et encodage). Une sur cent ou plus : ancienne cadence pendant 30 s, puis 1, 2, 4 et 5 min si ça recommence. On repart de 30 s après 2 min sans souci */
  let freinT = 0, freinD = 0, statT = 0, stat = null;
  const frein = r => {
    const p = stat, t = Date.now(), part = (s, n) => { const d = r[n] - p[n]; return d > 0 && r[s] - p[s] > 1 ? (r[s] - p[s]) / d : 0; }; stat = { ...r, t };
    if (!p || t - p.t > 5000) return;
    const c = [['rendu', part('renderSkippedFrames', 'renderTotalFrames')], ['encodage', part('outputSkippedFrames', 'outputTotalFrames')]].filter(x => x[1] >= .01).map(x => x[0]); if (!c.length) return;
    if (t > freinT) { freinD = t > freinT + 120000 ? 30000 : Math.min(300000, freinD * 2); freinS += freinT - freinA; freinA = t; freinN++; } freinT = t + freinD; freinC = c.join(' et ');
  };
  /* pour la régie, message { cad } toutes les 2 s : cadence et temps de réponse d'OBS sur les 5 dernières secondes ; frein : nombre, temps total, raison, temps restant. Rien ici ne décide de la cadence.
     lus : [heure, temps de réponse d'OBS] de chaque lecture ; freinA : début du dernier frein ; freinS : durée des freins d'avant. Un frein prolongé compte pour un */
  let rep = 0, freinN = 0, freinS = 0, freinA = 0, freinC = ''; const lus = [];
  const compte = () => { const t = Date.now(); lus.push([t, rep]); while (lus[0][0] < t - 5000) lus.shift(); };
  const mesure = () => {
    const t = Date.now(), L = lus.filter(x => x[0] > t - 5000), k = L.length, f = k && L[k - 1][0];
    return { lps: k > 1 ? Math.round(10000 * (k - 1) / ((t - f > 1000 ? t : f) - L[0][0])) / 10 : 0, obs: k ? Math.round(L.reduce((s, x) => s + x[1], 0) / k) : 0, su: !!stat, n: freinN, total: freinS + Math.max(0, Math.min(t, freinT) - freinA), cause: freinC, reste: Math.max(0, freinT - t) };
  };
  setInterval(() => { if (cfg) postMessage({ cad: mesure() }); }, 2000);
  let cfg = null, ws = null, src = '', busy = 0, retry = 0, timer = 0, n = 0, ready = null, last = '';
  const cv = new OffscreenCanvas(Lecture.W, 720), g = cv.getContext('2d', { willReadFrequently: true });
  /* l'état est redit toutes les 2 s, même sans changement : sans nouvelles, auto.js sait que ce Worker est planté et en lance un neuf */
  let etat = { st: 'arret', d: '' };
  const st = (s, d) => { etat = { st: s, d: d || '' }; if (last !== s + d) { last = s + d; postMessage(etat); } };
  setInterval(() => postMessage(etat), 2000);
  const sha = async s => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))));
  /* une icône qui n'arrive pas en 5 s est abandonnée, puis redemandée toutes les 10 s. La lecture commence au plus tard 4 s après, avec ce qui est arrivé */
  const dodo = ms => new Promise(r => setTimeout(r, ms)), out = [], gun = []; let sansIcones = false, demandees = false;
  const charge = (u, o) => fetch(u, { ...o, signal: AbortSignal.timeout(5000) });
  async function icons(list, armes) {
    const c = new OffscreenCanvas(90, 27), z = c.getContext('2d', { willReadFrequently: true });
    const small = async (blob, w, h) => { const b = await createImageBitmap(blob, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); return b; };
    const px = (b, x, y, w, h) => { z.clearRect(0, 0, 90, 27); z.drawImage(b, x, y); b.close(); return z.getImageData(0, 0, w, h).data; };
    await Promise.all(list.map(async a => { try {
      /* une image déjà affichée par la page est en cache sans autorisation de lecture : on la redemande */
      const f = await (await charge(a.icon).catch(() => charge(a.icon, { cache: 'reload' }))).blob(), b = await small(f, Lecture.A, Lecture.A), t = await small(f, Lecture.TA, Lecture.TA);
      out.push({ name: a.name, px: px(b, 0, 0, Lecture.A, Lecture.A), small: px(t, 0, 0, Lecture.TA, Lecture.TA) });
    } catch (e) {} }).concat(armes.map(async n => { try {   // dans le tableau, une silhouette fait le tiers de l'image de assets/armes, centrée
      const f = await (await charge(new URL(`assets/armes/${n}.webp`, self.location.href))).blob(), o = await createImageBitmap(f), w = Math.round(o.width / 3), h = Math.round(o.height / 3); o.close();
      gun.push({ name: n, px: px(await small(f, w, h), (90 - w) >> 1, (24 - h) >> 1, 90, 24).filter((_, i) => i % 4 === 3) });
    } catch (e) {} })));
  }
  function prepare(list, armes) {
    const donne = () => { Lecture.agents(out); Lecture.guns(gun); sansIcones = !out.length || out.length < list.length; };
    const tout = (async () => { for (;;) { const n = out.length; await icons(list.filter(a => !out.some(o => o.name === a.name)), armes.filter(x => !gun.some(o => o.name === x))); if (out.length > n || !n) donne(); if (!sansIcones || !list.length) return; await dodo(10000); } })().catch(x => console.error('PRIZM Cast, lecture : icônes', x));
    return Promise.race([tout, dodo(4000).then(() => { if (out.length < list.length) donne(); })]);
  }
  const ask = (type, data) => { try { ws.send(JSON.stringify({ op: 6, d: { requestType: type, requestId: type + (++n), requestData: data || {} } })); } catch (e) {} return type + n; };
  /* chien de garde : tant qu'une réponse d'OBS est attendue, il sait quoi faire si elle n'arrive pas. Une image perdue est redemandée après 1,5 s, puis 3 s, puis 6 s ; ensuite la liaison est rouverte */
  let chien = 0, voulu = '', muet = 0, refus = 0, rate = 0;
  const garde = (ms, f) => { clearTimeout(chien); chien = setTimeout(f, ms); };
  const silence = () => { if (++muet > 1) st('muet'); if (muet > 2) { muet = 0; open(); } else shot(); };
  const liste = () => { garde(4000, () => { st('muet'); open(); }); ask('GetInputList'); };
  /* une image reçue n'a pas pu être lue : à la troisième de suite, la régie dit pourquoi */
  const echec = (s, x) => { if (++rate > 2) st(s, String(x && x.message || x)); if (rate === 1) console.error('PRIZM Cast, lecture : ' + s, x); };
  const shot = () => { if (!cfg || !ws || ws.readyState !== 1) return; busy = Date.now(); garde(1500 << muet, silence); voulu = ask('GetSourceScreenshot', { sourceName: src, imageFormat: 'jpg', imageWidth: 1280, imageHeight: 720, imageCompressionQuality: 92 }); };
  const next = ms => { clearTimeout(timer); timer = setTimeout(shot, ms); };
  /* page Aperçu : la vidéo ouverte dans la page tient la place d'OBS. Mêmes demandes et mêmes réponses que par le WebSocket : la boucle ne fait pas la différence, seule la source d'image change.
     Pour chaque capture, { prise } part vers la page, qui répond { prise, image, ms }. L'image devient le JPEG demandé (taille et qualité lues dans la demande), rendu ms millisecondes après celle-ci, jamais avant.
     Sans image (vidéo pas prête), la capture est refusée, comme par OBS. GetStats reste sans réponse : le frein n'est pas simulé */
  let film = null;
  function Film() {
    const c = new OffscreenCanvas(1, 1), z = c.getContext('2d'); let q = null, t0 = 0;
    const dit = m => queueMicrotask(() => { if (s.readyState === 1 && s.onmessage) s.onmessage({ data: JSON.stringify(m) }); });
    const rend = (d, r) => dit({ op: 7, d: { requestType: d.requestType, requestId: d.requestId, requestStatus: { result: !!r, code: r ? 100 : 702 }, responseData: r } });
    const s = {
      readyState: 1, close() { s.readyState = 3; },
      send(x) { const { op, d } = JSON.parse(x); if (op === 1) dit({ op: 2 }); else if (d.requestType === 'GetInputList') rend(d, { inputs: [{ inputName: 'Valorant' }] }); else if (d.requestType === 'GetSourceScreenshot') { q = d; t0 = Date.now(); postMessage({ prise: d.requestId }); } },
      async donne({ prise, image, ms }) {
        const d = q, a = t0; if (!d || prise !== d.requestId || s.readyState !== 1) return image && image.close(); q = null; let r = null;
        if (image) try {
          const { imageWidth: w, imageHeight: h, imageCompressionQuality: k } = d.requestData; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; z.imageSmoothingQuality = 'medium'; } z.drawImage(image, 0, 0, w, h);   // « medium » : la réduction la plus proche de celle d'OBS 32 (écart moyen mesuré : 0,5 sur 255)
          image.close();
          r = { imageData: new FileReaderSync().readAsDataURL(await c.convertToBlob({ type: 'image/jpeg', quality: k / 100 })) };
        } catch (x) { console.error('PRIZM Cast, lecture : image de la vidéo', x); }
        setTimeout(rend, Math.max(0, ms - (Date.now() - a)), d, r);
      }
    };
    dit({ op: 0, d: {} }); return film = s;
  }
  /* la source du fichier OBS s'appelle « Valorant » ; sinon la première capture trouvée */
  function choose(list) {
    const by = f => (list.find(f) || {}).inputName, kind = k => by(i => (i.unversionedInputKind || i.inputKind || '').includes(k));
    src = by(i => i.inputName === 'Valorant') || by(i => /valorant/i.test(i.inputName) && /capture/.test(i.inputKind)) || kind('game_capture') || kind('window_capture') || kind('monitor_capture') || '';
    if (src) shot(); else { st('source'); timer = setTimeout(liste, 3000); }
  }
  /* cadre : où se trouve la barre dans l'image ; null, à sa place normale. L'image est redressée avant toute lecture */
  let cadre = null, perdu = 0, chT = -1e9;
  const pose = (b, c) => { g.setTransform(1, 0, 0, 1, 0, 0); if (c) { g.clearRect(0, 0, Lecture.W, 720); g.setTransform(1 / c.sx, 0, 0, 1 / c.sy, 640 - (640 + c.dx) / c.sx, -c.dy / c.sy); } g.drawImage(b, 0, 0, Lecture.W, 720); };
  function cadrer(b) {
    const essai = c => { pose(b, c); return Lecture.note(Lecture.read(g.getImageData(0, 0, Lecture.W, Lecture.H).data)); };
    pose(b, null); const L = Lecture.cherche(g.getImageData(0, 0, Lecture.W, Lecture.CH).data); const avant = L.length ? essai(cadre) : 0; let m = null, s = 0;
    for (const c of L) { const v = essai(c); if (v > s) { s = v; m = c; } } if (s < 2 || avant > 3 && s < avant + 1) return;   // déjà bien cadré : rien à gagner
    for (const f of [1, .5]) for (const [k, d] of [['sx', .008], ['dx', 2], ['dy', 1.5], ['sy', .02], ['sx', .004], ['dx', 1], ['dy', 1]]) for (const n of [-1, 1]) for (let i = 0; i < 4; i++) { const c = { ...m, [k]: m[k] + n * d * f }, v = essai(c); if (v <= s) break; s = v; m = c; }
    if (s > Math.max(6, avant + 1)) { cadre = m; perdu = 0; }   // au moins sept portraits, ou six et le chrono
  }
  async function image(b, t) {
    /* barre pas vue depuis un moment : on la cherche ailleurs, une fois toutes les 1,5 s */
    if (perdu > 12 && performance.now() - chT > 1500) { chT = performance.now(); Lecture.zone('le cadrage', () => cadrer(b)); }
    pose(b, cadre); b.close(); g.setTransform(1, 0, 0, 1, 0, 0);
    const px = (y, h) => g.getImageData(0, y, Lecture.W, h).data, lu = Lecture.read(px(0, Lecture.H));
    sans = lu.planted || lu.time[1] > .8 || lu.slots.filter(s => s.ok).length > 1 ? 0 : sans + 1;
    juge(lu);
    perdu = lu.slots.filter(s => s.ok).length > 3 ||   // une ou deux têtes seules : souvent un hasard dans une image étirée
      lu.planted ||   // le spike posé se reconnaît : la barre est à sa place, même sans chrono et avec peu de joueurs en vie
      lu.time[1] > .8 && lu.l[1] > .85 && lu.r[1] > .85 ? 0 : perdu + 1;
    /* le tableau ouvert est long à lire (40 ms) : 4 fois par seconde suffisent */
    const m = performance.now(), tb = m - tabT < 230 ? null : px(204, Lecture.TH), tab = tb && Lecture.zone('le tableau', () => Lecture.board(tb), null); if (tab) tabT = m;
    postMessage({ lu, bas: Lecture.zone('le bas de l\'écran', () => Lecture.low(px(640, Lecture.H)), null), tab, hist: tab && Lecture.zone('les rounds précédents', () => Lecture.hist(tb), null), t, sx: cadre ? cadre.sx : 1, cadre });
  }
  function open() {
    clearTimeout(retry); clearTimeout(timer); clearTimeout(chien); voulu = ''; if (!cfg) return; if (ws) { ws.onclose = null; ws.close(); } let s; const again = () => { ws = null; clearTimeout(timer); clearTimeout(chien); if (cfg) retry = setTimeout(open, 3000); };
    try { s = ws = cfg.film ? Film() : new WebSocket('ws://127.0.0.1:' + cfg.port); } catch (e) { st('absent'); return again(); }
    garde(6000, () => { st('muet'); s.onclose = null; s.close(); again(); });   // OBS a décroché mais ne dit rien
    s.onclose = e => { if (s !== ws) return; if (e.code === 4009) st('refuse'); else st('absent'); again(); };
    s.onmessage = e => recu(e).catch(x => { console.error('PRIZM Cast, lecture', x); st('bug', x.message); garde(3000, open); });   // quoi qu'il arrive, on repart
    async function recu(e) {   // s !== ws : réponse d'une ancienne connexion, arrivée après une pause
      if (s !== ws) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.op === 0) {
        const a = m.d.authentication, d = { rpcVersion: 1, eventSubscriptions: 0 };
        if (a) d.authentication = await sha(await sha(cfg.key + a.salt) + a.challenge); if (s === ws) s.send(JSON.stringify({ op: 1, d }));
      } else if (m.op === 2) { garde(9000, open); await ready; if (s === ws) liste(); }
      else if (m.op === 7) {
        if (m.d.requestType === 'GetStats') return m.d.responseData && frein(m.d.responseData);
        if (m.d.requestType === 'GetSourceScreenshot') rep = Date.now() - busy;
        const ok = m.d.requestStatus && m.d.requestStatus.result, r = m.d.responseData || {};
        if (m.d.requestType === 'GetInputList') { clearTimeout(chien); if (ok) return choose(r.inputs || []); st('charge'); timer = setTimeout(liste, 1000); return; }   // OBS démarre ou change de collection de scènes
        if (m.d.requestId !== voulu) return; voulu = ''; garde(6000, open); muet = 0;   // réponse arrivée trop tard : une autre image a déjà été demandée
        /* image refusée : souvent une fraction de seconde (Alt+Tab, changement de résolution). Cinq essais rapides avant de le dire et de revoir la liste des sources */
        if (!ok) { clearTimeout(timer); if (++refus < 5) return next(200); st('vide', src); timer = setTimeout(liste, 1000); return; }
        cout += (Math.min(500, Date.now() - busy) - cout) * .2; refus = 0; let b = null;
        try { b = await createImageBitmap(await (await fetch(r.imageData)).blob()); } catch (x) { echec('image', x); }
        if (s !== ws) return b && b.close();
        if (b) try { await image(b, performance.now()); rate = 0; st('ok', Lecture.pannes().concat(sansIcones ? 'les portraits des agents' : []).join(', ')); } catch (x) { echec('bug', x); }
        next(Math.max(15, pas() - (Date.now() - busy)));
      }
    }
  }
  onmessage = async e => {
    if (e.data.prise) return film ? film.donne(e.data) : e.data.image && e.data.image.close();   // page Aperçu : l'image demandée
    if (e.data.image) { await ready; return image(e.data.image, e.data.t); }   // banc d'essai seulement (outils/banc) : une image donnée à la main, hors de la boucle
    if (e.data.stop) { cfg = null; clearTimeout(timer); clearTimeout(retry); clearTimeout(chien); if (ws) { ws.onclose = null; ws.close(); ws = null; } st('arret'); last = ''; return; }
    const c = e.data.start; if (!demandees) { demandees = c.icons.length > 0; ready = prepare(c.icons, c.armes || []); } if (c.port || c.film) { cfg = c; last = ''; etat = { st: 'ouvre', d: '' }; open(); }
  };
})();

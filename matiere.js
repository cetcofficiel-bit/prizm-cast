'use strict';
/* PRIZM Cast : matières de l'overlay (régie › Style de l'overlay)
   'papier'  : papier froissé, déchirures et peinture, comme les affiches
   'nuit'    : l'habillage sombre d'origine ; rien n'est ajouté
   Chaque écran est monté comme d'habitude, puis MAT.dress(r) glisse les papiers et la peinture dessous.
   La peinture (fluide.js) est réservée aux grands effets : le fond, qui passe d'un écran à l'autre, le volet et l'agent du MVP.
   Croix, logos, barres et marques d'équipe sont des aplats ou du papier de couleur, nets et lisibles. Sans WebGL 2, les images de assets/matiere/ prennent le relais.
   Les cartes de assets/matiere/ contiennent relief | reflet | masse côte à côte, en gris : la couleur est posée ici. */
const MAT = (() => {
  const IM = {}, TINT = new Map(), DIR = 'assets/matiere/';
  let now = 'nuit', wearUrl = '';
  const wet = () => now === 'papier' && FLU.init();   // peinture liquide disponible
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const hash = (x, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, s) => { const i = Math.floor(x), t = x - i, u = t * t * (3 - 2 * t); return hash(i, s) * (1 - u) + hash(i + 1, s) * u; };

  /* ---------- chargement ---------- */
  const TEX = ['papier-clair', 'papier-noir', 'peinture-large', 'peinture-tache'], want = () => S.brand.style === 'nuit' ? 'nuit' : 'papier';
  const img = (n, dir) => IM[n] || (IM[n] = loadImg((dir || DIR) + n + '.webp').then(i => { let v = i; if (n.startsWith('papier')) { v = mk(i.width, i.height); v.getContext('2d').drawImage(i, 0, 0); } return IM[n].v = v; }).catch(e => { delete IM[n]; throw e; }));
  const get = n => IM[n] && IM[n].v;
  function load(st) {
    if (st === 'nuit') return Promise.resolve();
    const list = TEX.map(n => img(n));
    list.push(img('usure', 'assets/affiche/').then(u => {   // usure de l'encre : le gris devient de la transparence
      if (wearUrl) return; const w = mk(700, 420), g = w.getContext('2d'); g.drawImage(u, 0, 0); const d = g.getImageData(0, 0, 700, 420);
      for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = 92 + d.data[i] * .64; g.putImageData(d, 0, 0); wearUrl = w.toDataURL();
      document.documentElement.style.setProperty('--usure', `url(${wearUrl})`);
    }));
    return Promise.all(list);
  }
  const dark = (hex, k) => '#' + hexRgb(hex).map(v => Math.round(v * k).toString(16).padStart(2, '0')).join('');
  const lum = hex => { const [r, g, b] = hexRgb(hex); return .2126 * r + .7152 * g + .0722 * b; };
  /* couleur lisible sur papier clair : assombrie jusqu'à un contraste suffisant */
  const inkOf = hex => { let k = 1; while (k > .3 && lum(dark(hex, k)) > 88) k -= .06; return dark(hex, k); };
  /* applique le style demandé s'il est chargé ; sinon le charge et rappelle done */
  function sync(done) {
    const st = want(), root = document.documentElement;
    const put = () => { now = st; if (st === 'nuit') { delete root.dataset.mat; } else { root.dataset.mat = '1'; } warm(); };
    [['acc', S.brand.accent], ['ta', S.teamA.color], ['tb', S.teamB.color]].forEach(([k, h]) => root.style.setProperty(`--${k}-ink`, inkOf(h)));
    const need = st === 'nuit' ? [] : TEX.concat('usure');
    if (need.every(get)) { const ch = now !== st; put(); return ch ? Promise.resolve(true) : null; }
    // images absentes (hors connexion, fichier manquant) : l'habillage sombre prend le relais
    return load(st).then(() => { if (want() !== st) return false; put(); if (done) done(); return true; }).catch(e => { console.warn('matière indisponible', e); return false; });
  }

  /* ---------- peinture à la couleur voulue ---------- */
  function tint(name, hex, k) {   // k : assombrit (texte blanc par-dessus)
    const key = name + hex + (k || ''); if (TINT.has(key)) { const v = TINT.get(key); TINT.delete(key); TINT.set(key, v); return v; }
    const im = get(name), w = Math.round(im.width / 3 * RES), h = Math.round(im.height * RES), m = mk(w * 3, h), z = m.getContext('2d', { willReadFrequently: true }); z.drawImage(im, 0, 0, w * 3, h);
    const s = z.getImageData(0, 0, w * 3, h).data, C = hexRgb(hex), c = mk(w, h), g = c.getContext('2d'), d = g.createImageData(w, h), p = d.data, q = k || 1;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const j = (y * w * 3 + x) * 4, a = s[j + w * 8]; if (a < 6) continue;
      const f = s[j] / 170 * q, t = Math.max(0, s[j + w * 4] - 4) / 251 * .85 * q;
      for (let n = 0; n < 3; n++) { const v = Math.min(255, C[n] * f); p[i + n] = v + (255 - v) * t; } p[i + 3] = a > 249 ? 255 : a;
    }
    g.putImageData(d, 0, 0); m.width = 0; TINT.set(key, c);
    while (TINT.size > 14) { const [k0, v0] = TINT.entries().next().value; TINT.delete(k0); v0.width = 0; }
    return c;
  }
  const pale = hex => lum(hex) > 195 ? dark(hex, .74) : hex;   // couleur très claire posée sur du papier clair
  const piece = (n, hex, k) => tint('peinture-' + n, hex, k);
  const shadow = (g, o, b, y) => { g.shadowColor = `rgba(4,6,16,${o})`; g.shadowBlur = b * RES; g.shadowOffsetY = y * RES; g.shadowOffsetX = y * .4 * RES; };
  const pop = x => { x = Math.min(1, x) - 1; return 1 + 2 * x * x * x + x * x; };   // pousse, dépasse à peine, se pose
  /* grande touche autour d'un point (peinture jetée) */
  function burst(g, hex, cx, cy, w, h, o) {
    o = o || {}; const n = o.g === undefined ? 1 : o.g; if (wet()) return FLU.burst(g, o.k ? dark(hex, o.k) : hex, cx, cy, w, h, o.sd || 1 + Math.round(cx * 7 + w) % 61, n, o.v ? (o.sd || 1) + o.v : undefined);
    if (n <= 0) return; g.save(); g.translate(cx, cy); if (n < 1) { const z = pop(n * 1.4); g.scale(z, z); } if (o.r) g.rotate(o.r); g.scale(o.fx ? -1 : 1, 1); shadow(g, .5, 16, 8); g.drawImage(piece('tache', hex, o.k), -w / 2, -h / 2, w, h); g.restore();
  }

  /* ---------- papier déchiré ---------- */
  /* contour déchiré : bord du papier (O) et bord de l'impression (I), en points */
  function rip(P, seed, amp, rim, step) {
    const O = [], I = []; let area = 0, s = 0; step = step || 2; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; }); const sg = area > 0 ? 1 : -1;
    P.forEach((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l * sg, ny = -(b[0] - a[0]) / l * sg;
      for (let t = 0; t < l; t += step, s += step) {
        const x = a[0] + (b[0] - a[0]) * t / l, y = a[1] + (b[1] - a[1]) * t / l, e = Math.min(1, t / 14, (l - t) / 14);
        const d = e * amp * ((vn(s * .02, seed) - .5) * 26 + (vn(s * .09, seed + 1) - .5) * 11 + (vn(s * .4, seed + 2) - .5) * 5);
        const r = Math.max(1.5, rim * (.2 + 1.5 * Math.pow(vn(s * .045, seed + 3), 1.6)) + (vn(s * .4, seed + 4) - .5) * rim * .5);
        O.push([x + nx * d, y + ny * d]); I.push([x + nx * (d - r), y + ny * (d - r)]);
      } });
    return { O, I };
  }
  const path = Q => { const z = new Path2D(); Q.forEach((v, i) => i ? z.lineTo(v[0], v[1]) : z.moveTo(v[0], v[1])); z.closePath(); return z; };
  const tear = (P, seed, amp, rim) => { const t = rip(P, seed, amp, rim); return { o: path(t.O), i: path(t.I) }; };
  /* une feuille. tone : 'light' ou 'dark' ; over : dessin imprimé sur la feuille */
  function sheet(g, P, tone, seed, amp, rim, over) {
    const t = tear(P, seed, amp, rim), im = get(tone === 'light' ? 'papier-clair' : 'papier-noir'), k = .62, W = im.width * k, H = im.height * k, ox = -hash(seed, 91) * 420, oy = -hash(seed, 92) * 300;
    g.save(); shadow(g, .55, 11, 5); g.fillStyle = '#e6e4de'; g.fill(t.o); g.restore();
    g.save(); g.clip(t.o); g.clip(t.i); const X = Math.max(...P.map(p => p[0])) + 40, Y = Math.max(...P.map(p => p[1])) + 40; for (let x = ox; x < X; x += W) for (let y = oy; y < Y; y += H) g.drawImage(im, x, y, W, H);
    if (over) over(g); g.restore();
    g.save(); g.clip(t.o); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.stroke(t.i); g.restore(); return t;
  }
  const quad = (x0, y0, x1, y1, s) => { const j = i => (hash(s, i) - .5) * 5; return [[x0, y0 + j(1)], [x1, y0 + j(2)], [x1 + j(3), y1], [x0 + j(4), y1 + j(5)]]; };

  /* ---------- pose sur les écrans ---------- */
  /* canvas de la taille d'un élément, glissé sous son contenu (ou dessus) */
  function canvas(el, cls, w, h, before) {
    const c = mk(w * RES, h * RES); c.className = 'm-c ' + cls; c.style.width = w + 'px'; c.style.height = h + 'px'; const g = c.getContext('2d'); g.scale(RES, RES);
    el.insertBefore(c, before === undefined ? el.firstChild : before); return g;
  }
  /* pièces déjà dessinées (feuilles, cadres, dalles) : dessinées une fois, puis recopiées à chaque montage. what : tout ce dont le dessin dépend */
  const PIECES = new Map(); let pixels = 0;
  function pose(el, cls, what, w, h, draw, before) {
    const g = canvas(el, cls, w, h, before); if (LITE) { draw(g); return g; }
    const key = [what, w, h].join('|'); let c = PIECES.get(key);
    if (c) { PIECES.delete(key); PIECES.set(key, c); }
    else {
      c = mk(w * RES, h * RES); const z = c.getContext('2d'); z.scale(RES, RES); draw(z); PIECES.set(key, c); pixels += c.width * c.height;
      while (pixels > 24e6 && PIECES.size > 1) { const [k0, v0] = PIECES.entries().next().value; PIECES.delete(k0); pixels -= v0.width * v0.height; v0.width = 0; }
    }
    g.drawImage(c, 0, 0, w, h); return g;
  }
  /* peinture qui s'écoule : draw(k) redessine le calque, de 0 (rien) à 1 (posé). Elle démarre avec l'entrée de l'écran (grow) */
  function flow(el, draw) { const r = el.closest('.scr'); if (!r || !wet()) return draw(1); (r._flow = r._flow || []).push({ k: 0, el, draw }); draw(0); }
  function grow(tl, r, at) {
    (r._flow || []).forEach((p, i, L) => { const box = p.el.getBoundingClientRect(), x = box.left / (SCREEN.getBoundingClientRect().width || 1);
      tl.fromTo(p, { k: 0 }, { k: 1, duration: 1.05, ease: 'none', onUpdate: () => { if (p.el.isConnected) p.draw(p.k); }, onComplete: () => vit(p) }, at + .22 + x * .3 + (L.length > 6 ? i * .035 : i * .1)); });
  }
  /* une fois posée, la peinture continue de bouger : 30 images par seconde, arrêtée si la machine ne suit pas */
  function vit(p) {
    if (LITE || FLU.lent) return; let last = performance.now(), v = 0, slow = 0; if (p.vit) return; p.vit = true;
    const f = () => {
      if (!p.el.isConnected) return gsap.ticker.remove(f); const now = performance.now(), dt = (now - last) / 1000; if (dt < .03) return; last = now;
      if (dt > .06) { if (++slow > 24) return gsap.ticker.remove(f); } else slow = Math.max(0, slow - 1); v += Math.min(.1, dt); p.draw(1, v);
    }; gsap.ticker.add(f);
  }
  function plate(el, tone, seed, o) {
    if (!el) return; o = o || {}; const w = el.offsetWidth, h = el.offsetHeight; if (!w || !h) return;
    el.classList.add(tone === 'light' ? 'm-lt' : 'm-dk'); const f = o.over;
    pose(el, 'm-pl', ['feuille', tone, seed, o.rim, f && f.key], w, h, g => sheet(g, quad(5, 4, w - 5, h - 7, seed), tone, seed, .22, o.rim || 5, f && (z => f(z, w, h))));
  }
  /* dessin imprimé sur une feuille ; key : ce qui le distingue d'un autre */
  const print = (key, f) => { f.key = key; return f; };
  /* marque d'équipe sur un bord de feuille : un aplat, au bord incliné comme le logo */
  const mark = (hex, dir, len) => print([hex, dir, len], (g, w, h) => { const x = dir > 0 ? 0 : w, k = h * .18 * dir; g.fillStyle = hex; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + len * dir + k, 0); g.lineTo(x + len * dir - k, h); g.lineTo(x, h); g.fill(); });
  /* papier à la couleur de l'équipe */
  const teinte = hex => g => { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = hex; g.fillRect(0, 0, 1920, 1080); g.restore(); };
  /* feuille d'or : réservée au MVP */
  const feuille = (g, w, h) => { const d = g.createLinearGradient(0, 0, w, h); [[0, '#fff0b3'], [.2, '#f2b72c'], [.42, '#b97a10'], [.55, '#ffe28a'], [.75, '#e5a21d'], [1, '#fff0b3']].forEach(([k, c]) => d.addColorStop(k, c)); return d; };
  /* image encadrée par une déchirure (portraits, maps) : le contenu passe dans un cadre découpé, le bord blanc est posé dessus */
  function tile(el, seed, o) {
    const w = el.offsetWidth, h = el.offsetHeight, cut = o.cut === undefined ? 28 : o.cut, inn = document.createElement('div');
    inn.className = 'm-in'; while (el.firstChild) inn.appendChild(el.firstChild); el.appendChild(inn);
    const t = rip([[5, cut + 5], [w - 5, 6], [w - 6, h - 6], [6, h - 5]], seed, .26, 5, 3);
    inn.style.clipPath = `path("M${t.O.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}Z")`;
    const rim = g => { const p = path(t.O); p.addPath(path(t.I)); g.fillStyle = o.or ? feuille(g, w, h) : '#eceae4'; g.fill(p, 'evenodd'); if (o.or) { g.strokeStyle = feuille(g, w, h); g.lineWidth = 9; g.stroke(path(t.I)); } };
    if (o.back) pose(inn, 'm-fond', ['fond', seed, o.back], w, h, g => { g.drawImage(get('papier-clair'), -hash(seed, 7) * 900, -hash(seed, 8) * 300); teinte(o.back)(g); });
    const sh = inn.querySelector('.shade, .sh'), inf = inn.querySelector('.inf'); if (!sh || !inf) return pose(el, 'm-rim', ['cadre', seed], w, h, rim, null);
    // un seul calque : dégradé, liseré de couleur, étiquette déchirée sous le texte, bord blanc du cadre
    const top = inf.offsetTop - 18, tone = o.tone || 'light'; sh.style.display = 'none'; inf.classList.add(tone === 'light' ? 'm-lt' : 'm-dk');
    pose(inn, 'm-bas', ['etiquette', seed, tone, o.color, top, o.or], w, h, g => {
      const gr = g.createLinearGradient(0, top - 130, 0, top); gr.addColorStop(0, 'rgba(8,9,14,0)'); gr.addColorStop(1, 'rgba(8,9,14,.55)'); g.fillStyle = gr; g.fillRect(0, top - 130, w, 130);
      if (o.color) { g.fillStyle = o.color; g.beginPath(); g.moveTo(0, top - 5); g.lineTo(w, top - 12); g.lineTo(w, top + 40); g.lineTo(0, top + 40); g.fill(); }
      sheet(g, [[-20, top + 5], [w + 20, top - 3], [w + 20, h + 30], [-20, h + 30]], tone, seed + 3, .3, 6, o.or && teinte('#f5c13c')); rim(g);
    }, sh.nextSibling);
  }
  /* feuille posée de travers sur une autre, à la couleur de l'équipe (dalles des logos) */
  function slab(el, tone, hex, seed, sw, sh, rot, w, h) {
    if (!el) return; w = w || el.offsetWidth; h = h || el.offsetHeight;
    pose(el, 'm-pl', ['dalle', tone, hex, seed, sw, sh, rot], w, h, g => {
      const une = (W, H, r, t, sd, over) => { g.save(); g.translate(w / 2, h / 2); g.rotate(r); g.translate(-W / 2, -H / 2); sheet(g, quad(0, 0, W, H, sd), t, sd, .5, 7, over); g.restore(); };
      une(sw + 26, sh + 22, rot > 0 ? rot - .075 : rot + .075, 'light', seed + 20, teinte(hex)); une(sw, sh, rot, tone, seed);
    });
  }

  /* fond : papier clair pour les écrans sans map, papier noir et image de la map pour les autres */
  const bgSpec = { w: 1920, h: 1080, z: 1.02, filter: 'grayscale(1) contrast(1.2) brightness(.72)', alpha: .44 };
  /* place de la couleur selon l'écran : elle s'écarte quand le texte occupe toute la largeur */
  const DENSE = new Set(['rosters', 'veto', 'maps', 'casters', 'scoreboard', 'teamstats', 'leaders', 'mvp']);
  /* nappe : [distance du bord gauche le long de la coulée, ampleur des langues, angle de la coulée]. Plus calme quand le texte va jusqu'au bord */
  const PLACE = { intro: [1790, .5, -.15], rosters: [1810, .5], veto: [1640, .8], maps: [1810, .5], casters: [1640, .8], scoreboard: [1810, .5], teamstats: [1820, .5], leaders: [1640, .8], mvp: [1800, .5], next: [1540, .8], winner: [1790, .5], pause: [1420, .9], series: [1010, .34, Math.PI / 2] };
  const lake = s => PLACE[s] || [1380, .9];
  /* la nappe est à la couleur de l'événement ; pour une victoire, à celle de l'équipe qui gagne */
  const hue = r => r.dataset.s === 'series' ? colorOf(seriesWinner(S)) : S.brand.accent;
  const hold = r => { const m = r.querySelector('.m-mv'), N = FLU.NAP; if (!m || !N.p) return; N.color(hue(r)); N.pools = r.dataset.s === 'series' ? [[-80, 1130, 190, 1090, 250, 90], [2000, 1130, 1730, 1090, 250, 90]] : null; N.place(m); };
  const shift = s => s === 'intro' ? 900 : DENSE.has(s) ? 220 : 0;   // sans WebGL 2 : décalage de l'image fixe
  /* même fond d'un écran à l'autre : la peinture déferle, puis se retire à sa nouvelle place */
  function follow(o, n) {
    const a = o.querySelector('.m-mv'), b = n.querySelector('.m-mv'); if (!a || !b) return null;
    if (wet() && FLU.NAP.p) { hold(n); return FLU.NAP.surge(lake(n.dataset.s)); }
    return gsap.fromTo(n.querySelector('.m-decor'), { autoAlpha: 0 }, { autoAlpha: 1, duration: .8, ease: 'sine.out' });
  }
  /* grands calques du fond : dessinés une fois par style et par couleur, puis recopiés (un écran se monte pendant le volet) */
  const KEEP = new Map();
  function kept(key, draw, y0 = 0, h = 1080) {
    let c = KEEP.get(key); if (c) { KEEP.delete(key); KEEP.set(key, c); return c; }
    c = mk(1920 * RES, h * RES); const g = c.getContext('2d'); g.scale(RES, RES); g.translate(0, -y0); draw(g); KEEP.set(key, c);
    while (KEEP.size > 6) { const [k0, v0] = KEEP.entries().next().value; KEEP.delete(k0); v0.width = 0; }
    return c;
  }
  const sol = lt => kept('sol' + lt, g => g.drawImage(get(lt ? 'papier-clair' : 'papier-noir'), 0, 0, 1920, 1080));
  /* bande déchirée au ras du bas, dans l'autre papier : le calque ne couvre que le bas de l'image */
  const BAS = 960;
  const bande = lt => kept('bande' + lt, g => sheet(g, [[-30, 1032], [1950, 1006], [1950, 1130], [-30, 1130]], lt ? 'dark' : 'light', 17, .9, 11), BAS, 1080 - BAS);
  const decor = hex => kept('decor' + hex, g => { shadow(g, .45, 24, 10); g.drawImage(piece('large', hex), 1110, 0, 1260, 1080); });
  function ground(r, c) {
    const lt = c.dataset.ground === 'light', cp = (d, s) => d.getContext('2d').drawImage(s, 0, 0);
    cp(c, sol(lt)); cp(r.querySelector('.m-bande'), bande(lt));
    if (wet() && FLU.NAP.make()) {   // une seule nappe : elle reste sur l'ancien écran tant qu'il est à l'antenne
      r.querySelector('.m-decor').remove(); if (![...SCREEN.children].some(o => o !== r && o.contains(FLU.NAP.cv))) { hold(r); FLU.NAP.set(lake(r.dataset.s)); }
    } else { cp(r.querySelector('.m-decor'), decor(S.brand.accent)); gsap.set(r.querySelector('.m-mv'), { x: shift(r.dataset.s) }); }
  }
  /* écran retiré : la nappe passe sur celui qui reste */
  function leave(r) { const N = FLU.NAP; if (!N.cv || !r.contains(N.cv)) return; const o = [...SCREEN.children].filter(x => x !== r && x.querySelector('.m-mv')).pop(); if (o) { hold(o); N.set(lake(o.dataset.s)); } else { N.cv.remove(); N.on = false; } }
  /* entrée d'un écran (appelé par bgIn) : la nappe finit de se retirer, puis la peinture des feuilles s'écoule */
  function enter(tl, r, at, still) {
    if (now === 'nuit') return; r.classList.toggle('wet', LIQ2.ok === true);
    if (FLU.NAP.p && r.contains(FLU.NAP.cv)) { if (r.dataset.s === 'series') FLU.NAP.wave(tl, at + 2.06); else if (!still) FLU.NAP.land(tl, 0); }
    grow(tl, r, at);
  }
  /* bords vivants : une feuille qui s'ouvre ou se ferme n'est pas coupée au cutter, son bord ondule comme la peinture.
     Les animations restent les mêmes ; après chaque image, la découpe droite est redessinée avec un bord liquide */
  const wob = (s, p, a) => ((vn(s * .013 + p * 3, 5) - .5) * 1.5 + (vn(s * .041 - p * 4, 9) - .5) * .6) * a;
  function soft(el, p) {
    const c = el.style.clipPath, w = el.offsetWidth, h = el.offsetHeight, A = Math.min(64, 18 + Math.min(w, h) * .14); if (!w || !h) return; const P = []; let n;
    if (c.startsWith('inset')) {
      n = c.match(/-?[\d.]+/g).map(Number); while (n.length < 4) n.push(n[n.length - 2] || 0); if (!c.includes('%') || n[0] || n[2]) return;
      const R = w - n[1] * w / 100, L = n[3] * w / 100, e = q => Math.min(1, q / 40);
      for (let y = 0; y <= h; y += 12) P.push([n[1] > .05 ? R + wob(y, p, A) * e(Math.min(R, w - R)) : w, y]);
      for (let y = h; y >= 0; y -= 12) P.push([n[3] > .05 ? L + wob(y, p + 9, A) * e(Math.min(L, w - L)) : 0, y]);
    } else if (c.startsWith('polygon')) {
      n = c.match(/-?[\d.]+/g).map(Number); if (n.length !== 8) return; const [x0, y0, x1, y1, , y2, , y3] = n, up = y0 + y1 > 64, dn = y2 < h - 4, e = Math.min(1, Math.max(0, (y3 - y0) / 60));
      for (let i = 0; i <= 24; i++) { const x = x0 + (x1 - x0) * i / 24; P.push([x, y0 + (y1 - y0) * i / 24 + (up ? wob(x, p, A) * e : 0)]); }
      for (let i = 24; i >= 0; i--) { const x = x0 + (x1 - x0) * i / 24; P.push([x, y3 + (y2 - y3) * i / 24 + (dn ? wob(x, p + 9, A) * e : 0)]); }
    } else return;
    el.style.clipPath = `polygon(${P.map(v => v[0].toFixed(1) + 'px ' + v[1].toFixed(1) + 'px').join(',')})`;
  }
  function vif(tl) {
    if (now === 'nuit' || !tl || !tl.getChildren) return tl;
    tl.getChildren(true, true, false).forEach(t => { if (typeof t.vars.clipPath !== 'string' || t._vif) return; t._vif = 1; const f = t.vars.onUpdate; t.eventCallback('onUpdate', () => { if (f) f.call(t); const p = t.progress(); if (p > 0 && p < 1) t.targets().forEach(e => soft(e, p)); }); });
    return tl;
  }
  /* bande inclinée (slantIn, slantOut) avec les mêmes bords ; a et b : bords gauche et droit en haut */
  function band(a, b, h, k, w) {
    const P = [], A = Math.min(46, 10 + h * .2), out = x => x <= 1 || x >= w + h * k - 1;
    for (let y = 0; y <= h; y += 8) P.push([b - y * k + (out(b) ? 0 : wob(y, b * .004, A)), y]); for (let y = h; y >= 0; y -= 8) P.push([a - y * k + (out(a) ? 0 : wob(y, a * .004 + 9, A)), y]);
    return `polygon(${P.map(v => v[0].toFixed(1) + 'px ' + v[1].toFixed(1) + 'px').join(',')})`;
  }
  /* prépare tout à l'avance, un calque à la fois : rien à calculer quand un écran arrive */
  let hot = '', hotT = 0;
  function warm() {
    const k = [now, S.brand.accent, S.teamA.color, S.teamB.color].join(); if (now === 'nuit' || k === hot) return; hot = k; clearTimeout(hotT);
    const L = [() => sol(true), () => sol(false), () => bande(true), () => bande(false)].concat(FLU.init() ? [() => { FLU.NAP.make(); }] : [() => decor(S.brand.accent)], [() => { LIQ2.init(); }])
      .concat(FLU.ok ? [] : [S.brand.accent, S.teamA.color, S.teamB.color].flatMap(h => [() => piece('tache', h)]));
    const step = () => { const f = L.shift(); if (!f || now === 'nuit') return; f(); hotT = setTimeout(step, 60); }; hotT = setTimeout(step, 200);
  }
  function groundHTML(map, crop) {
    const cv = (cls, d, h = 1080) => `<canvas class="${cls}"${d} width="${1920 * RES}" height="${h * RES}"></canvas>`;
    return `<div class="bx-brand">${cv('m-ground', ` data-ground="${map ? 'dark' : 'light'}"`)}${map ? crop : ''}<div class="m-mv">${cv('m-decor', '')}</div>${cv('m-bande', '', 1080 - BAS)}</div>`;
  }

  const colorOf = k => teamOf(S, k).color;
  function dress(r) {
    if (now === 'nuit') return; const s = r.dataset.s, q = x => r.querySelector(x), all = x => [...r.querySelectorAll(x)];
    r.classList.add(MAP_BG.has(s) || s === 'series' ? 'm-dk' : 'm-lt');
    const gr = q('.m-ground'), sd = q('.sv-dark'), mv = q('.m-mv'); if (sd && mv && wet()) sd.appendChild(mv);   // vainqueur de la série : la vague passe devant le papier noir
    if (gr) ground(r, gr);
    const lt = r.classList.contains('m-lt'), A = colorOf('A'), B = colorOf('B'), other = lt ? 'dark' : 'light';
    const strip = q('.wn-strip'); if (strip) plate(strip, 'dark', 31, { over: print([A, B], (g, w, h) => { mark(A, 1, 22)(g, w, h); mark(B, -1, 22)(g, w, h); }) });   // la couleur reste au bord : le logo est sur du papier noir
    const nt = q('.nx-time'); if (nt) plate(nt, 'dark', 58, { over: mark(S.brand.accent, 1, 26) });
    if (s === 'winner') slab(q('.wn-slab'), 'light', colorOf(mapWinner(S)), 41, 470, 470, -.05);
    all('.nx-slab').forEach((e, i) => slab(e, 'dark', S.brand.accent, 50 + i, 640, 300, i ? .018 : -.022));
    all('.in-slab').forEach((e, i) => slab(e, 'dark', i ? B : A, 52 + i, 470, 340, i ? .03 : -.035));
    all('.ts-row').forEach((e, i) => plate(e, 'light', 60 + i));
    all('.tp').forEach((e, i) => plate(e, 'light', 70 + i, { over: mark(i ? B : A, 1, 112) }));
    all('.mv-st').forEach((e, i) => e.classList.contains('hi') ? plate(e, 'dark', 80 + i, { over: mark(dark(colorOf(mvpRef(S, statSet(S)).k), .8), 1, 999) }) : plate(e, 'light', 80 + i));
    if (s === 'mvp') { const art = q('.mv-art'), g = canvas(art, 'm-fond', 1110, 1080); flow(art, (k, v) => { g.clearRect(0, 0, 1110, 1080); burst(g, colorOf(mvpRef(S, statSet(S)).k), 530, 520, 1080, 1000, { g: k, sd: 5, v }); }); }
    all('.ro-row').forEach((e, i) => plate(e, 'dark', 90 + i, { over: mark(i < 5 ? A : B, i < 5 ? 1 : -1, 100) }));
    all('.cs-plate').forEach((e, i) => plate(e, 'dark', 110 + i, { over: mark(S.brand.accent, -1, 30) }));
    all('.cs-frame').forEach((e, i) => {   // ouverture déchirée autour de la webcam
      const w = e.offsetWidth, h = e.offsetHeight; pose(e, 'm-pl', ['webcam', i], w, h, g => {
        const t = rip([[24, 27], [w - 24, 26], [w - 25, h - 25], [25, h - 24]], 120 + i, .3, 7), p = path(rip([[13, 15], [w - 13, 14], [w - 14, h - 14], [14, h - 13]], 124 + i, .4, 1).O);
        p.addPath(path(t.O)); shadow(g, .45, 9, 4); g.fillStyle = '#eceae4'; g.fill(p, 'evenodd'); }); });
    all('.card').forEach((e, i) => tile(e, 130 + i, { or: e.classList.contains('mvp'), back: e.classList.contains('mvp') ? '#f2b42a' : e.dataset.side === 'B' ? B : A, color: e.dataset.side === 'B' ? B : A }));
    all('.ld-card').forEach((e, i) => tile(e, 150 + i, { back: e.dataset.side === 'B' ? B : A, color: e.dataset.side === 'B' ? B : A }));
    all('.mp-tile').forEach((e, i) => tile(e, 160 + i, e.classList.contains('up') ? { tone: 'dark' } : { color: e.querySelector('.rs .w') ? (e.querySelector('.rs b').classList.contains('w') ? A : B) : S.brand.accent }));
    all('.vt-tile').forEach((e, i) => tile(e, 170 + i, e.classList.contains('ban') ? { tone: 'dark' } : { color: S.brand.accent }));
    const sm = q('.sb-map'); if (sm) tile(sm, 180, {});
    all('.sv-chip').forEach((e, i) => plate(e, 'light', 190 + i));
    all('.sv-logo').forEach(e => slab(e, 'light', colorOf(seriesWinner(S)), 45, 330, 232, -.03, 800, 400));
    all('.sv-dark').forEach(e => { const g = canvas(e, '', 1920, 1080); g.drawImage(get('papier-noir'), 0, 0, 1920, 1080); g.drawImage(bande(false), 0, BAS, 1920, 1080 - BAS); });
    const tr = q('.chr-tr'); if (tr && tr.textContent.trim()) plate(tr, other, 210, { rim: 4 });   // petite étiquette : lisible même sur la couleur
  }
  /* petit bandeau en jeu */
  function bug(el) {
    if (now === 'nuit') return; const a = el.querySelector('.bg-t.a'), b = el.querySelector('.bg-t.b'), n = el.querySelector('.bg-sc'); if (!a || !b || !n) return;
    const A = colorOf('A'), B = colorOf('B'), x = Math.max(n.offsetLeft + n.offsetWidth, b.offsetLeft + b.offsetWidth - 8);
    plate(el, 'dark', 201, { over: print([A, B, x], (g, w, h) => { g.fillStyle = A; g.fillRect(0, 0, 14, h); g.fillStyle = B; g.fillRect(x, 0, 8, h); }) });
    plate(n, 'light', 203);
  }

  return { load, sync, dress, enter, leave, follow, vif, band, bug, burst, teinte, tear, sheet, mk, hash, vn, bgSpec, groundHTML, get, get on() { return now !== 'nuit'; }, get style() { return now; } };
})();

'use strict';
/* PRIZM Cast : matières de l'overlay (régie › Style de l'overlay)
   'papier'  : papier froissé, déchirures et peinture, comme les affiches
   'cristal' : le même papier, avec des cristaux taillés comme le logo à la place de la peinture
   'nuit'    : l'habillage sombre d'origine ; rien n'est ajouté
   Chaque écran est monté comme d'habitude, puis MAT.dress(r) glisse les papiers, la peinture ou les cristaux dessous.
   Les animations ne changent pas : elles s'appliquent aux mêmes éléments. Tout est dessiné une fois, dans des canvas.
   Les cartes de assets/matiere/ contiennent relief | reflet | masse côte à côte, en gris : la couleur est posée ici. */
const MAT = (() => {
  const IM = {}, TINT = new Map(), DIR = 'assets/matiere/';
  let now = 'nuit', wearUrl = '';
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const hash = (x, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, s) => { const i = Math.floor(x), t = x - i, u = t * t * (3 - 2 * t); return hash(i, s) * (1 - u) + hash(i + 1, s) * u; };

  /* ---------- chargement ---------- */
  const NAMES = { papier: 'peinture', cristal: 'cristal' };
  const img = (n, dir) => IM[n] || (IM[n] = loadImg((dir || DIR) + n + '.webp').then(i => { let v = i; if (n.startsWith('papier')) { v = mk(i.width, i.height); v.getContext('2d').drawImage(i, 0, 0); } return IM[n].v = v; }).catch(e => { delete IM[n]; throw e; }));
  const get = n => IM[n] && IM[n].v;
  function load(st) {
    if (!NAMES[st]) return Promise.resolve();
    const list = ['papier-clair', 'papier-noir'].concat(['large', 'tache', 'trait'].map(x => `${NAMES[st]}-${x}`)).map(n => img(n));
    if (st === 'cristal') list.push(img('logo-taille', 'assets/affiche/'));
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
    const st = NAMES[S.brand.style] ? S.brand.style : 'nuit', root = document.documentElement;
    const put = () => { now = st; if (st === 'nuit') { delete root.dataset.mat; delete root.dataset.style; } else { root.dataset.mat = '1'; root.dataset.style = st; } warm(); };
    [['acc', S.brand.accent], ['ta', S.teamA.color], ['tb', S.teamB.color]].forEach(([k, h]) => root.style.setProperty(`--${k}-ink`, inkOf(h)));
    const need = st === 'nuit' ? [] : ['papier-clair', 'papier-noir', 'usure', `${NAMES[st]}-large`, `${NAMES[st]}-tache`, `${NAMES[st]}-trait`].concat(st === 'cristal' ? 'logo-taille' : []);
    if (need.every(get)) { const ch = now !== st; put(); return ch ? Promise.resolve(true) : null; }
    // images absentes (hors connexion, fichier manquant) : l'habillage sombre prend le relais
    return load(st).then(() => { if ((NAMES[S.brand.style] ? S.brand.style : 'nuit') !== st) return false; put(); if (done) done(); return true; }).catch(e => { console.warn('matière indisponible', e); return false; });
  }

  /* ---------- peinture et pierre à la couleur voulue ---------- */
  function tint(name, hex, k) {   // k : assombrit (texte blanc par-dessus)
    const key = name + hex + (k || ''); if (TINT.has(key)) { const v = TINT.get(key); TINT.delete(key); TINT.set(key, v); return v; }
    const im = get(name), stone = name[0] !== 'p', w = Math.round(im.width / 3 * RES), h = Math.round(im.height * RES), m = mk(w * 3, h), z = m.getContext('2d', { willReadFrequently: true }); z.drawImage(im, 0, 0, w * 3, h);
    const s = z.getImageData(0, 0, w * 3, h).data, C = hexRgb(hex), c = mk(w, h), g = c.getContext('2d'), d = g.createImageData(w, h), p = d.data, q = k || 1;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const j = (y * w * 3 + x) * 4, a = s[j + w * 8]; if (a < 6) continue;
      const f = s[j] / 170 * q, sp = Math.max(0, s[j + w * 4] - 4) / 251 * .85 * q, t = stone ? Math.max(sp, Math.min(1, Math.max(0, f - 1)) * .55) : sp;
      for (let n = 0; n < 3; n++) { const v = Math.min(255, C[n] * f + (stone ? 6 : 0)); p[i + n] = v + (255 - v) * t; } p[i + 3] = a > 249 ? 255 : a;
    }
    g.putImageData(d, 0, 0); m.width = 0; TINT.set(key, c);
    while (TINT.size > 14) { const [k0, v0] = TINT.entries().next().value; TINT.delete(k0); v0.width = 0; }
    return c;
  }
  const pale = hex => lum(hex) > 195 ? dark(hex, .74) : hex;   // couleur très claire posée sur du papier clair
  const piece = (n, hex, k) => tint(`${NAMES[now] || 'peinture'}-${n}`, hex, k);
  const shadow = (g, o, b, y) => { g.shadowColor = `rgba(4,6,16,${o})`; g.shadowBlur = b * RES; g.shadowOffsetY = y * RES; g.shadowOffsetX = y * .4 * RES; };
  /* grande touche autour d'un point (peinture jetée, ou gerbe de cristaux) */
  function burst(g, hex, cx, cy, w, h, o) {
    o = o || {}; g.save(); g.translate(cx, cy); if (o.r) g.rotate(o.r); g.scale(o.fx ? -1 : 1, 1); shadow(g, .5, 16, 8); g.drawImage(piece('tache', hex, o.k), -w / 2, -h / 2, w, h); g.restore();
  }
  /* trait posé depuis un bord : la pointe est au bout. dir 1 : vers la droite, -1 : vers la gauche */
  function stroke(g, hex, x, y, len, h, dir, o) {
    const c = piece('trait', hex, o && o.k), full = c.height * len / h, sw = Math.min(c.width, full);
    g.save(); g.translate(x, y); g.scale(dir < 0 ? -1 : 1, 1); if (!(o && o.flat)) shadow(g, .45, 7, 3);
    if (o && o.whole) g.drawImage(c, 0, -h / 2, len, h); else g.drawImage(c, c.width - sw, 0, sw, c.height, 0, -h / 2, len, h); g.restore();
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
    g.save(); g.clip(t.o); g.clip(t.i); const X = g.canvas.width / RES, Y = g.canvas.height / RES; for (let x = ox; x < X; x += W) for (let y = oy; y < Y; y += H) g.drawImage(im, x, y, W, H);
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
  function plate(el, tone, seed, o) {
    if (!el) return; o = o || {}; const w = el.offsetWidth, h = el.offsetHeight; if (!w || !h) return;
    const g = canvas(el, 'm-pl', w, h); if (!o.keep) el.classList.add(tone === 'light' ? 'm-lt' : 'm-dk');
    sheet(g, quad(5, 4, w - 5, h - 7, seed), tone, seed, o.amp || .22, o.rim || 5, o.over && (z => o.over(z, w, h)));
  }
  /* marque d'équipe sur un bord de feuille : une touche qui entre vers l'intérieur */
  const mark = (hex, dir, len) => (g, w, h) => {
    const x = dir > 0 ? -6 : w + 6; if (now !== 'cristal') return stroke(g, hex, x, h / 2, len, h * 1.12, dir);
    [[.95, .5, .5], [.72, .28, .42], [.6, .76, .42]].forEach(([l, y, t]) => stroke(g, hex, x - dir * 20, h * y, len * l + 20, h * t * 1.25, dir, { whole: 1 }));
  };
  /* image encadrée par une déchirure (portraits, maps) : le contenu passe dans un cadre découpé, le bord blanc est posé dessus */
  function tile(el, seed, o) {
    const w = el.offsetWidth, h = el.offsetHeight, cut = o.cut === undefined ? 28 : o.cut, inn = document.createElement('div');
    inn.className = 'm-in'; while (el.firstChild) inn.appendChild(el.firstChild); el.appendChild(inn);
    const t = rip([[5, cut + 5], [w - 5, 6], [w - 6, h - 6], [6, h - 5]], seed, .26, 5, 3);
    inn.style.clipPath = `path("M${t.O.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}Z")`;
    const r = canvas(el, 'm-rim', w, h, null), p = path(t.O); p.addPath(path(t.I)); r.fillStyle = '#eceae4'; r.fill(p, 'evenodd');
    if (o.back) { const g = canvas(inn, 'm-fond', w, h); g.drawImage(get('papier-noir'), -hash(seed, 7) * 900, -hash(seed, 8) * 300); burst(g, o.back, w / 2, h * .36, Math.max(w * 2.1, h * .7), h * .78, { fx: seed % 2, r: (hash(seed, 9) - .5) * .5 }); }
    const sh = inn.querySelector('.shade, .sh'), inf = inn.querySelector('.inf');
    if (sh && inf) {   // étiquette déchirée sous le texte
      const top = inf.offsetTop - 18, g = canvas(inn, 'm-bas', w, h, sh.nextSibling), tone = o.tone || 'light'; sh.style.display = 'none'; inf.classList.add(tone === 'light' ? 'm-lt' : 'm-dk');
      const gr = g.createLinearGradient(0, top - 130, 0, top); gr.addColorStop(0, 'rgba(8,9,14,0)'); gr.addColorStop(1, 'rgba(8,9,14,.55)'); g.fillStyle = gr; g.fillRect(0, top - 130, w, 130);
      if (o.color) now === 'cristal' ? burst(g, o.color, w * (seed % 2 ? .3 : .7), top + 34, Math.max(300, w * 1.25), 230, { fx: seed % 2 }) : stroke(g, o.color, seed % 2 ? -14 : w + 14, top + 2, w * 1.06, Math.min(64, 34 + w * .09), seed % 2 ? 1 : -1, { whole: 1 });
      sheet(g, [[-20, top + 5], [w + 20, top - 3], [w + 20, h + 30], [-20, h + 30]], tone, seed + 3, .3, 6);
    }
  }
  /* feuille posée sur une grande touche de couleur (dalles des logos) */
  function slab(el, tone, hex, seed, sw, sh, rot, w, h) {
    if (!el) return; w = w || el.offsetWidth; h = h || el.offsetHeight; const g = canvas(el, 'm-pl', w, h), cr = now === 'cristal';
    burst(g, hex, w / 2, h / 2, w * (cr ? 1.09 : 1.02), h * (cr ? 1.24 : 1.02), { fx: seed % 2 });
    g.save(); g.translate(w / 2, h / 2); g.rotate(rot); g.translate(-sw / 2, -sh / 2); sheet(g, quad(0, 0, sw, sh, seed), tone, seed, .5, 7); g.restore();
  }

  /* fond : papier clair pour les écrans sans map, papier noir et image de la map pour les autres */
  const bgSpec = { w: 1920, h: 1080, z: 1.02, filter: 'grayscale(1) contrast(1.2) brightness(.72)', alpha: .44 };
  /* place de la couleur selon l'écran : elle s'écarte quand le texte occupe toute la largeur. [x, y] ajoutés à la place normale */
  const DENSE = new Set(['rosters', 'veto', 'maps', 'casters', 'scoreboard', 'teamstats', 'leaders', 'mvp']);
  const shift = s => s === 'intro' ? (now === 'cristal' ? [0, 620] : [900, 0]) : now !== 'cristal' && DENSE.has(s) ? [220, 0] : [0, 0];
  /* même fond d'un écran à l'autre : la couleur glisse jusqu'à sa nouvelle place */
  function follow(o, n) {
    const a = o.querySelector('.m-mv'), b = n.querySelector('.m-mv'); if (!a || !b) return null;
    const [x, y] = shift(n.dataset.s); return gsap.fromTo(b, { x: +gsap.getProperty(a, 'x'), y: +gsap.getProperty(a, 'y') }, { x, y, duration: 1.1, ease: 'power3.inOut' });
  }
  /* grands calques du fond : dessinés une fois par style et par couleur, puis recopiés (un écran se monte pendant le volet) */
  const KEEP = new Map();
  function kept(key, draw) {
    let c = KEEP.get(key); if (c) { KEEP.delete(key); KEEP.set(key, c); return c; }
    c = mk(1920 * RES, 1080 * RES); const g = c.getContext('2d'); g.scale(RES, RES); draw(g); KEEP.set(key, c);
    while (KEEP.size > 6) { const [k0, v0] = KEEP.entries().next().value; KEEP.delete(k0); v0.width = 0; }
    return c;
  }
  const sol = lt => kept('sol' + lt, g => g.drawImage(get(lt ? 'papier-clair' : 'papier-noir'), 0, 0, 1920, 1080));
  /* bande déchirée au ras du bas, dans l'autre papier */
  const bande = lt => kept('bande' + lt, g => sheet(g, [[-30, 1032], [1950, 1006], [1950, 1130], [-30, 1130]], lt ? 'dark' : 'light', 17, .9, 11));
  const decor = hex => kept('decor' + now + hex, g => { const st = now === 'cristal'; shadow(g, .45, 24, 10); g.drawImage(piece('large', hex), st ? 0 : 1110, 0, st ? 1920 : 1260, 1080); });
  function ground(r, c) {
    const lt = c.dataset.ground === 'light', [x, y] = shift(r.dataset.s), cp = (d, s) => d.getContext('2d').drawImage(s, 0, 0);
    cp(c, sol(lt)); cp(r.querySelector('.m-decor'), decor(S.brand.accent)); cp(r.querySelector('.m-bande'), bande(lt)); gsap.set(r.querySelector('.m-mv'), { x, y });
  }
  /* prépare tout à l'avance, un calque à la fois : rien à calculer quand un écran arrive */
  let hot = '', hotT = 0;
  function warm() {
    const k = [now, S.brand.accent, S.teamA.color, S.teamB.color].join(); if (now === 'nuit' || k === hot) return; hot = k; clearTimeout(hotT);
    const L = [() => sol(true), () => sol(false), () => bande(true), () => bande(false), () => decor(S.brand.accent)]
      .concat([S.brand.accent, S.teamA.color, S.teamB.color].flatMap(h => ['tache', 'trait'].map(n => () => piece(n, h))));
    const step = () => { const f = L.shift(); if (!f || now === 'nuit') return; f(); hotT = setTimeout(step, 60); }; hotT = setTimeout(step, 200);
  }
  function groundHTML(map, crop) {
    const cv = (cls, d) => `<canvas class="${cls}"${d} width="${1920 * RES}" height="${1080 * RES}"></canvas>`;
    return `<div class="bx-brand">${cv('m-ground', ` data-ground="${map ? 'dark' : 'light'}"`)}${map ? crop : ''}<div class="m-mv">${cv('m-decor', '')}</div>${cv('m-bande', '')}</div>`;
  }

  const colorOf = k => teamOf(S, k).color;
  function dress(r) {
    if (now === 'nuit') return; const s = r.dataset.s, q = x => r.querySelector(x), all = x => [...r.querySelectorAll(x)];
    r.classList.add(MAP_BG.has(s) || s === 'series' ? 'm-dk' : 'm-lt');
    const gr = q('.m-ground'); if (gr) ground(r, gr);
    const lt = r.classList.contains('m-lt'), A = colorOf('A'), B = colorOf('B'), other = lt ? 'dark' : 'light';
    if (now === 'cristal') all('.chr-tl > svg').forEach(v => {   // logo taillé dans la même pierre
      const im = get('logo-taille'), h = 58, w = Math.round(h * (im.width / 3) / im.height), g = mk(w * 2 * RES, h * 2 * RES); g.className = 'm-logo'; g.style.width = w + 'px'; g.style.height = h + 'px';
      const z = g.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(tint('logo-taille', lt ? S.brand.accent : '#dfe4ef'), 0, 0, g.width, g.height); v.replaceWith(g); });
    const strip = q('.wn-strip'); if (strip) plate(strip, other, 31, { over: (g, w, h) => { const l = now === 'cristal' ? 124 : 190; mark(A, 1, l)(g, w, h); mark(B, -1, l)(g, w, h); } });
    if (s === 'winner') slab(q('.wn-slab'), 'light', colorOf(mapWinner(S)), 41, 470, 470, -.05);
    all('.nx-slab').forEach((e, i) => slab(e, 'dark', S.brand.accent, 50 + i, 640, 300, i ? .018 : -.022));
    all('.in-slab').forEach((e, i) => slab(e, 'dark', i ? B : A, 52 + i, 470, 340, i ? .03 : -.035));
    all('.ts-row').forEach((e, i) => plate(e, 'light', 60 + i));
    all('.ts-row .bar i').forEach(e => {   // barres : un trait de peinture ou une lame, la pointe vers l'extérieur
      const w = e.offsetWidth, h = e.parentElement.offsetHeight, left = e.parentElement.classList.contains('a'); if (w < 4) return;
      stroke(canvas(e, '', w, h), pale(left ? A : B), left ? w : 0, h / 2, w, h, left ? -1 : 1, { flat: 1 }); });
    all('.tp').forEach((e, i) => plate(e, 'light', 70 + i, { over: mark(i ? B : A, 1, 190) }));
    all('.mv-st').forEach((e, i) => e.classList.contains('hi') ? plate(e, 'dark', 80 + i, { over: (g, w, h) => { stroke(g, colorOf(mvpRef(S, statSet(S)).k), -8, h * .5, w * 1.1, h * 1.3, 1, { whole: 1, k: .8 }); } }) : plate(e, 'light', 80 + i));
    if (s === 'mvp') { const art = q('.mv-art'), g = canvas(art, 'm-fond', 1110, 1080); burst(g, colorOf(mvpRef(S, statSet(S)).k), 530, 520, 1020, 900); }
    all('.ro-row').forEach((e, i) => plate(e, 'dark', 90 + i, { over: mark(i < 5 ? A : B, i < 5 ? 1 : -1, 176 + hash(i, 3) * 44) }));
    all('.cs-plate').forEach((e, i) => plate(e, 'dark', 110 + i, { over: mark(S.brand.accent, -1, 190) }));
    all('.cs-frame').forEach((e, i) => {   // ouverture déchirée autour de la webcam
      const w = e.offsetWidth, h = e.offsetHeight, g = canvas(e, 'm-pl', w, h), t = rip([[24, 27], [w - 24, 26], [w - 25, h - 25], [25, h - 24]], 120 + i, .3, 7), p = path(rip([[13, 15], [w - 13, 14], [w - 14, h - 14], [14, h - 13]], 124 + i, .4, 1).O);
      p.addPath(path(t.O)); shadow(g, .45, 9, 4); g.fillStyle = '#eceae4'; g.fill(p, 'evenodd'); });
    all('.card').forEach((e, i) => tile(e, 130 + i, { back: e.dataset.side === 'B' ? B : A, color: e.dataset.side === 'B' ? B : A }));
    all('.ld-card').forEach((e, i) => tile(e, 150 + i, { back: e.dataset.side === 'B' ? B : A, color: e.dataset.side === 'B' ? B : A }));
    all('.mp-tile').forEach((e, i) => tile(e, 160 + i, e.classList.contains('up') ? { tone: 'dark' } : { color: e.querySelector('.rs .w') ? (e.querySelector('.rs b').classList.contains('w') ? A : B) : S.brand.accent }));
    all('.vt-tile').forEach((e, i) => tile(e, 170 + i, e.classList.contains('ban') ? { tone: 'dark' } : { color: S.brand.accent }));
    const sm = q('.sb-map'); if (sm) tile(sm, 180, {});
    all('.vt-tile .x').forEach((e, i) => { const g = canvas(e, 'm-x', 220, 220); g.translate(110, 110); (now === 'cristal' ? [-.8, .76, 2.4, -2.36] : [-.76, .8]).forEach((a, n) => { g.save(); g.rotate(a); now === 'cristal' ? stroke(g, '#ff3b48', -14, 0, 112 + n % 2 * 8, 40 - n * 3, 1, { whole: 1 }) : stroke(g, '#ff3b48', -98, 0, 196, 40 - n * 5, 1, { whole: 1 }); g.restore(); }); });
    all('.sv-chip').forEach((e, i) => plate(e, 'light', 190 + i));
    all('.sv-logo').forEach(e => slab(e, 'light', colorOf(seriesWinner(S)), 45, 330, 232, -.03, 800, 400));
    all('.sv-dark').forEach(e => { const g = canvas(e, '', 1920, 1080); g.drawImage(get('papier-noir'), 0, 0, 1920, 1080); g.drawImage(bande(false), 0, 0, 1920, 1080); });
    const tr = q('.chr-tr'); if (tr && tr.textContent.trim()) plate(tr, other, 210, { rim: 4 });   // petite étiquette : lisible même sur la couleur
  }
  /* petit bandeau en jeu */
  function bug(el) { if (now === 'nuit') return; plate(el, 'dark', 201, { over: (g, w, h) => { const a = el.querySelector('.bg-t.a'), b = el.querySelector('.bg-t.b'); if (!a || !b) return; const x = b.offsetLeft + b.offsetWidth, l = now === 'cristal' ? 66 : 92; mark(colorOf('A'), 1, l)(g, w, h); mark(colorOf('B'), -1, l)(g, x - 6, h); stroke(g, colorOf('B'), x - 1, h / 2, 48, h * 1.12, 1, { flat: 1 }); } }); const sc = el.querySelector('.bg-sc'); if (sc) plate(sc, 'light', 203); }

  return { load, sync, dress, follow, bug, tint, piece, burst, stroke, tear, sheet, mk, hash, vn, bgSpec, groundHTML, get, get on() { return now !== 'nuit'; }, get style() { return now; } };
})();

/* PRIZM Cast : dessin des affiches (1080×1920) : jour de match, victoire, défaite
   Les calques fixes sont dans assets/affiche/ (papier et grand mot, peinture, papier noir).
   Ici on ajoute ce qui change : couleur de la peinture, agent, logos, score, date et textes. */
'use strict';
const AF_W = 1080, AF_H = 1920;
const AF_BLUE = '#2f5dff';
const AF_COLORS = [['Bleu PRIZM', AF_BLUE], ['Rouge', '#ee2f3c'], ['Orange', '#ff5a1f'], ['Violet', '#7a3cff'], ['Rose', '#f0287f'], ['Vert', '#0c9c62']];

const AF_POS = [480, 440, 1.08];
/* le tableau est réglé sur une affiche de 1350 de haut : décalage et agrandissement pour 1920 */
const AF_UP = [185, 1.3];
const AF_KINDS = { match: 'Match day', victory: 'Victory', defeat: 'Defeat' };
/* agent selon l'affiche : décalage x, y et agrandissement ; plus grand et plus haut pour une victoire */
const AF_PLACE = { match: [0, 0, 1], victory: [60, -50, 1.16], defeat: [40, -30, 1.04] };

const afCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const afCtx = c => c.getContext('2d', { willReadFrequently: true });
function afImg(src, cors) {
  return new Promise((ok, ko) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ko(new Error('Image introuvable')); i.src = src; });
}
const afLum = hex => { const [r, g, b] = hexRgb(hex); return (.2126 * r + .7152 * g + .0722 * b) / 255; };

/* ---------- calques ---------- */
const AF = { ready: null, img: {}, relief: {}, wear: null, paint: {}, agents: {}, logos: {}, grain: null };
const afLayer = n => AF.img[n] || (AF.img[n] = afImg(`assets/affiche/${n}.webp`).catch(e => { delete AF.img[n]; throw e; }));
function afLoad() {
  if (!AF.ready) AF.ready = (async () => {
    const usure = await afLayer('usure');
    // usure de l'encre : le gris devient de la transparence
    const u = afCv(usure.width, usure.height), ug = afCtx(u); ug.drawImage(usure, 0, 0); const ud = ug.getImageData(0, 0, u.width, u.height);
    for (let i = 0; i < ud.data.length; i += 4) ud.data[i + 3] = ud.data[i] > 235 ? 255 : ud.data[i] < 20 ? 0 : ud.data[i];
    ug.putImageData(ud, 0, 0); AF.wear = u;
    const n = afCv(AF_W, AF_H), ng = afCtx(n), d = ng.createImageData(AF_W, AF_H), p = d.data; let s = 7;
    for (let i = 0; i < p.length; i += 4) { s = (Math.imul(s, 1664525) + 1013904223) | 0; p[i] = p[i + 1] = p[i + 2] = s >>> 24; p[i + 3] = 255; }
    ng.putImageData(d, 0, 0); AF.grain = n;
    await Promise.all(["400 90px Anton", "700 42px 'Saira Semi Condensed'"].map(f => document.fonts.load(f))).catch(() => {});
  })().catch(e => { AF.ready = null; throw e; });
  return AF.ready;
}

/* peinture à la couleur voulue ; la carte contient relief | reflet | masse, côte à côte en gris (une seule gardée : 25 Mo) */
function afPaint(hex, kind, carte) {
  if (AF.paint.hex === hex && AF.paint.kind === kind) return AF.paint.c;
  if (AF.relief.kind !== kind) { const c = afCv(AF_W * 3, AF_H), g = afCtx(c); g.drawImage(carte, 0, 0); AF.relief = { kind, d: g.getImageData(0, 0, AF_W * 3, AF_H).data }; }
  const C = hexRgb(hex), src = AF.relief.d, c = afCv(AF_W, AF_H), g = afCtx(c), d = g.createImageData(AF_W, AF_H), p = d.data;
  for (let y = 0, i = 0; y < AF_H; y++) for (let x = 0; x < AF_W; x++, i += 4) {
    const j = (y * AF_W * 3 + x) * 4, m = src[j + AF_W * 8]; if (m < 6) continue;
    const k = src[j] / 170, sp = Math.max(0, src[j + AF_W * 4] - 4) / 251 * .85;
    for (let q = 0; q < 3; q++) { const z = C[q] * k; p[i + q] = z + (255 - z) * sp; }
    p[i + 3] = m > 249 ? 255 : m;
  }
  g.putImageData(d, 0, 0); AF.paint = { hex, kind, c }; return c;
}

/* pierre taillée (cristaux, logo) : même carte que la peinture, dessinée une fois par couleur */
function afPierre(nom, hex, carte) {
  const o = AF.pierre || (AF.pierre = {}); if (o[nom] && o[nom].hex === hex) return o[nom].c; for (const k in o) if (k.slice(0, 2) === nom.slice(0, 2)) delete o[k];
  const w = carte.width / 3, h = carte.height, m = afCv(carte.width, h), z = afCtx(m); z.drawImage(carte, 0, 0); const src = z.getImageData(0, 0, carte.width, h).data; m.width = 0;
  const C = hexRgb(hex), c = afCv(w, h), g = afCtx(c), d = g.createImageData(w, h), p = d.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const j = (y * w * 3 + x) * 4, a = src[j + w * 8]; if (a < 6) continue;
    const k = src[j] / 170, s = Math.max(Math.max(0, src[j + w * 4] - 4) / 251 * .85, Math.min(1, Math.max(0, k - 1)) * .55);
    for (let q = 0; q < 3; q++) { const v = Math.min(255, C[q] * k + 6); p[i + q] = v + (255 - v) * s; } p[i + 3] = a > 249 ? 255 : a;
  }
  g.putImageData(d, 0, 0); o[nom] = { hex, c }; return c;
}

/* image de l'agent, un peu plus contrastée (en noir et blanc pour une défaite) ; on garde les trois dernières */
async function afAgent(name, gray) {
  const k = normName(name) + (gray ? '-g' : ''); if (AF.agents[k]) return AF.agents[k];
  const a = agentInfo(name); if (!a) return null;
  const im = await afImg(a.portrait, true), c = afCv(im.width, im.height), g = afCtx(c);
  g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) if (p[i + 3]) {
    if (gray) p[i] = p[i + 1] = p[i + 2] = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11;
    for (let q = 0; q < 3; q++) p[i + q] = p[i + q] * 1.18 - 20.4;
  }
  g.putImageData(d, 0, 0);
  const ks = Object.keys(AF.agents); if (ks.length > 2) delete AF.agents[ks[0]];
  return AF.agents[k] = c;
}

/* logo sans ses marges vides ; un logo presque tout blanc disparaîtrait sur le papier clair : il passe en noir */
async function afLogo(src) {
  if (!src) return null; const id = logoId(src); if (AF.logos[id]) return AF.logos[id];
  const im = await afImg(src), s = Math.min(1, 512 / Math.max(im.width, im.height)) || 1, w = Math.max(1, Math.round((im.width || 512) * s)), h = Math.max(1, Math.round((im.height || 512) * s));
  const c = afCv(w, h), g = afCtx(c); g.drawImage(im, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h), p = d.data; let x0 = w, y0 = h, x1 = -1, y1 = -1, all = 0, pale = 0;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (p[i + 3] > 40) {
    all++; if (Math.min(p[i], p[i + 1], p[i + 2]) > 185) pale++;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (!all) return null;
  if (pale / all > .85 && all < w * h * .97) { for (let i = 0; i < p.length; i += 4) { p[i] = 14; p[i + 1] = 16; p[i + 2] = 22; } g.putImageData(d, 0, 0); }
  const o = afCv(x1 - x0 + 1, y1 - y0 + 1); o.getContext('2d').drawImage(c, -x0, -y0);
  if (Object.keys(AF.logos).length > 11) AF.logos = {};
  return AF.logos[id] = o;
}

/* ---------- textes ---------- */
function afDate(P) { const d = fmtDate(P.date, P.lang), t = String(P.time || '').trim(); return [d, t].filter(Boolean).join(', '); }
function afFit(g, text, font, px, x, y, w, min) {
  let s = px; g.font = font.replace('$', s); const m = g.measureText(text).width; if (m > w) { s = Math.max(min, Math.floor(px * w / m)); g.font = font.replace('$', s); }
  let t = text; while (t.length > 1 && g.measureText(t).width > w) t = t.slice(0, -2).trimEnd() + '…';
  g.fillText(t, x, y);
}
/* pas de logo : le nom, coupé en trois lignes au plus, là où il s'écrit le plus grand */
function afName(g, name) {
  const one = [name], w = name.split(/\s+/), size = L => { g.font = '400 100px Anton'; return Math.min(76, 13800 / Math.max(...L.map(t => g.measureText(t).width)), 142 / (L.length * 1.12)); };
  let L = one;
  for (let i = 1; i < w.length; i++) for (let j = i + 1; j <= w.length; j++) { const t = [w.slice(0, i), w.slice(i, j), w.slice(j)].filter(x => x.length).map(x => x.join(' ')); if (size(t) > size(L)) L = t; }
  const s = Math.max(24, size(L));
  g.fillStyle = '#0b0d12'; g.textAlign = 'center'; g.textBaseline = 'middle';
  L.forEach((t, i) => afFit(g, t, '400 $px Anton', s, 0, 4 + (i - (L.length - 1) / 2) * s * 1.12, 140, 24));
}
/* cadrage d'un agent : réglage de base + ce que l'utilisateur a changé (dx, dy en pixels, z en %) */
function afFrame(P) {
  const f = AF_FACE[normName(P.agent)] || [1024, 340], u = (P.frames && P.frames[normName(P.agent)]) || {}, [ox, oy, z] = AF_PLACE[P.kind] || AF_PLACE.match;
  return { hx: f[0], hy: f[1], x: (f[2] || AF_POS[0]) + ox + num(u.dx), y: (f[3] || AF_POS[1]) + AF_UP[0] + oy + num(u.dy), k: (f[4] || AF_POS[2]) * AF_UP[1] * z * (num(u.z) || 100) / 100, flip: !!u.flip };
}

/* grand score, encre usée comme les lettres, posé à gauche, au centre ou à droite du cadre (al = 0, .5, 1) ; le tiret est tracé à mi-hauteur (celui de la police tombe trop bas) */
function afScore(g, a, b, { x, y, w, h, al = 1, col = '#fff', shadow }) {
  const c = afCv(w, h), q = c.getContext('2d'), [ta, tb] = [String(a), String(b)]; q.font = '400 100px Anton'; q.textBaseline = 'alphabetic'; q.fillStyle = col;
  const box = t => { const m = q.measureText(t); return [m.actualBoundingBoxLeft, m.actualBoundingBoxRight + m.actualBoundingBoxLeft, m.actualBoundingBoxAscent]; };
  const [la, wa, up] = box(ta), [lb, wb] = box(tb), gap = 5, dash = 25, s = Math.min(w / (wa + wb + gap * 2 + dash), h / up) * .985, x0 = (w / s - (wa + wb + gap * 2 + dash)) * al;
  q.setTransform(s, 0, 0, s, 0, h - 1);
  q.fillText(ta, x0 + la, 0); q.fillRect(x0 + wa + gap, -up * .5 - 7, dash, 14); q.fillText(tb, x0 + wa + gap * 2 + dash + lb, 0);
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-in'; q.setTransform(-1, 0, 0, -1, w, h); q.drawImage(AF.wear, 0, 0, w, h);
  g.save(); if (shadow) { g.shadowColor = shadow; g.shadowBlur = 28; g.shadowOffsetY = 9; } g.drawImage(c, x, y); g.restore();
}

/* logo (ou nom) centré en x, y dans un cadre w × h, penché de a degrés ; nk = taille du nom quand il n'y a pas de logo */
function afTeam(g, im, name, [x, y, a, w, h, nk = 1.1]) {
  g.save(); g.translate(x, y); g.rotate(a * Math.PI / 180);
  if (im) { const k = Math.min(w / im.width, h / im.height); g.drawImage(im, -im.width * k / 2, -im.height * k / 2, im.width * k, im.height * k); }
  else { g.scale(nk, nk); afName(g, String(name || '?').trim().toUpperCase() || '?'); }
  g.restore();
}
/* déchirure de DEFEAT : elle descend vers la droite et coupe l'agent en deux */
const AF_CUT = x => 1130 + (x - 540) * Math.tan(7 * Math.PI / 180);

/* l'ancien logo est imprimé dans le fond : on repose dessus le papier d'à côté */
function afEfface(g, fond) {
  const c = afCv(300, 130), q = c.getContext('2d'); q.drawImage(fond, 300, 165, 300, 130, 0, 0, 300, 130); q.globalCompositeOperation = 'destination-in'; q.filter = 'blur(9px)'; q.fillRect(22, 18, 256, 94); g.drawImage(c, 20, 165);
}

/* dessine l'affiche dans un canvas ; renvoie ce qui n'a pas pu être chargé */
async function afDraw(canvas, P, alive) {
  const kind = AF_KINDS[P.kind] ? P.kind : 'match', lost = kind === 'defeat', won = kind === 'victory';
  const taille = P.style === 'cristal';
  await afLoad(); const [fond, haut, ...mat] = await Promise.all([...['fond-', 'haut-'], ...(taille ? ['cristal-ar-', 'cristal-av-'] : ['peinture-'])].map(n => afLayer(n + kind)).concat(taille ? afLayer('logo-taille') : []));
  const miss = [], grab = (pr, what) => pr.catch(() => { miss.push(what); return null; });
  const [agent, la, lb] = await Promise.all([grab(afAgent(P.agent, lost), 'agent'), grab(afLogo(P.a.logo), 'logo 1'), grab(afLogo(P.b.logo), 'logo 2')]);
  if (!agent && !miss.includes('agent')) miss.push('agent');
  if (alive && !alive()) return null;
  canvas.width = AF_W; canvas.height = AF_H;
  const g = canvas.getContext('2d'), f = afFrame({ ...P, kind }); g.imageSmoothingQuality = 'high';
  const paint = () => { g.save(); g.shadowColor = 'rgba(8,12,30,.38)'; g.shadowBlur = 22; g.shadowOffsetY = 12; g.drawImage(afPaint(P.color, kind, mat[0]), 0, 0); g.restore(); };
  const hero = (dx = 0, dy = 0) => { if (!agent) return; g.save(); g.shadowColor = 'rgba(6,10,30,.55)'; g.shadowBlur = 36; g.shadowOffsetX = 7; g.shadowOffsetY = 18; g.translate(f.x + dx, f.y + dy); g.scale(f.flip ? -f.k : f.k, f.k); g.drawImage(agent, -f.hx, -f.hy); g.restore(); };
  const half = (y, dx, dy) => { g.save(); g.beginPath(); g.moveTo(0, AF_CUT(0)); g.lineTo(AF_W, AF_CUT(AF_W)); g.lineTo(AF_W, y); g.lineTo(0, y); g.closePath(); g.clip(); hero(dx, dy); g.restore(); };
  const pierre = (im, nom, hex) => { g.save(); g.shadowColor = 'rgba(4,7,24,.7)'; g.shadowBlur = 30; g.shadowOffsetX = 5; g.shadowOffsetY = 12; g.drawImage(afPierre(nom + kind, hex, im), 0, 0); g.restore(); };
  g.drawImage(fond, 0, 0);
  if (taille) { afEfface(g, fond); pierre(mat[0], 'ar', lost ? '#5b6377' : P.color); } else paint();
  if (lost) { half(0, 0, 0); half(AF_H, 130, 60); } else hero();
  if (taille) pierre(mat[1], 'av', P.color);
  g.drawImage(haut, 0, 0);
  if (taille) { const l = afPierre('logo', lost ? '#d5dbe8' : P.color, mat[2]), w = 470; g.save(); g.shadowColor = 'rgba(4,7,18,.5)'; g.shadowBlur = 14; g.shadowOffsetX = 3; g.shadowOffsetY = 7; g.drawImage(l, 36, 118, w, w * l.height / l.width); g.restore(); }

  const F = "700 $px 'Saira Semi Condensed'", main = kind === 'match' ? afDate(P) : String(P.maps || ''), sub = String(P.info || ''), sc = [num(P.sa), num(P.sb)];
  if (won) {
    afTeam(g, la, P.a.name, [176, 1510, 0, 200, 190, 1.45]); afTeam(g, lb, P.b.name, [916, 1500, 0, 156, 148, 1.1]);
    afScore(g, ...sc, { x: 316, y: 1396, w: 470, h: 204, al: .5, col: '#0b0d12' });
  } else {
    const L = lost ? [[762, 1540, -5, 118, 134, 1], [956, 1546, 5, 118, 134, 1]] : [[140, 1498, -6, 130, 148], [432, 1504, 4, 138, 156]];
    afTeam(g, la, P.a.name, L[0]); afTeam(g, lb, P.b.name, L[1]);
    if (lost) afScore(g, ...sc, { x: 56, y: 1414, w: 560, h: 200, al: 0, shadow: 'rgba(6,8,14,.95)' });
  }
  g.textAlign = won ? 'center' : 'left'; g.textBaseline = 'alphabetic'; const tx = won ? 540 : 56, ty = won ? 1682 : 1690;
  g.fillStyle = won ? '#0b0d12' : '#fff'; afFit(g, main, F, won ? 54 : 60, tx, ty, 968, 30);
  g.fillStyle = won ? '#3c4049' : '#c9cdd6'; afFit(g, sub, F, 40, tx, ty + 56, 968, 24);
  g.save(); g.globalAlpha = .12; g.globalCompositeOperation = 'overlay'; g.drawImage(AF.grain, 0, 0); g.restore();
  return miss;
}

/* ---------- données ---------- */
const AF_KEY = 'prizm.affiche.v1';
const afStage = (event, stage, bo, lang) => [event, [stage, bo ? (lang === 'fr' ? 'en ' : '') + 'BO' + bo : ''].filter(Boolean).join(' ')].filter(Boolean).join(', ');
/* résultat de la série : maps gagnées, puis le score de chaque map ; un BO1 donne directement le score de la map.
   L'équipe 1 est celle dont on parle : gagnante pour VICTORY, perdante pour DEFEAT */
function afResult(S, kind) {
  const f = num(S.series.format) || 3, done = S.maps.slice(0, f).filter(mapDone), r = seriesScore(S), one = f === 1 && done[0], x = one ? { a: num(one.a), b: num(one.b) } : r;
  const flip = kind === 'victory' ? x.a < x.b : kind === 'defeat' ? x.a > x.b : false, p = (a, b) => flip ? `${num(b)}-${num(a)}` : `${num(a)}-${num(b)}`;
  return { flip, sa: flip ? x.b : x.a, sb: flip ? x.a : x.b, maps: done.map(m => one ? m.name : `${m.name} ${p(m.a, m.b)}`).join(', ') };
}
/* données de la régie : le match suivant, ou le match en cours avec son résultat */
function afFromCast(S, which, lang, kind) {
  if (which === 'next') return { a: { name: S.next.a, logo: S.next.logoA }, b: { name: S.next.b, logo: S.next.logoB }, date: S.next.date, time: S.next.time, info: afStage(S.brand.event, S.next.stage, 0, lang) };
  const { flip, ...res } = afResult(S, kind), t = k => ({ name: S['team' + k].tag || S['team' + k].name, logo: S['team' + k].logo });
  return { ...res, a: t(flip ? 'B' : 'A'), b: t(flip ? 'A' : 'B'), info: afStage(S.brand.event, S.brand.stage, S.series.format, lang) };
}
function afClean(o) {
  o = o && typeof o === 'object' ? o : {};
  const team = t => ({ name: String((t && t.name) || '').slice(0, 30), logo: safeLogo(t && t.logo) }), frames = {}, cl = (v, a) => Math.max(-a, Math.min(a, num(v)));
  Object.keys(o.frames || {}).forEach(k => { const f = o.frames[k]; if (AGENT_NAMES.some(n => normName(n) === k) && f) frames[k] = { dx: cl(f.dx, 500), dy: cl(f.dy, 500), z: Math.max(60, Math.min(160, num(f.z) || 100)), flip: !!f.flip }; });
  return {
    a: team(o.a), b: team(o.b), date: /^\d{4}-\d{2}-\d{2}$/.test(o.date || '') ? o.date : '', time: String(o.time || '').slice(0, 12), info: String(o.info || '').slice(0, 80),
    kind: AF_KINDS[o.kind] ? o.kind : 'match', sa: Math.max(0, Math.min(99, num(o.sa))), sb: Math.max(0, Math.min(99, num(o.sb))), maps: String(o.maps || '').slice(0, 120),
    agent: AGENT_NAMES.includes(o.agent) ? o.agent : 'Waylay', color: safeHex(o.color, AF_BLUE), style: o.style === 'cristal' ? 'cristal' : 'papier', lang: o.lang === 'en' ? 'en' : 'fr', frames
  };
}
/* « match-day-vitality-g2.png » */
function afFile(P) {
  const s = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return [s(AF_KINDS[P.kind]), s(P.a.name), s(P.b.name), P.kind === 'match' ? P.date : ''].filter(Boolean).join('-') + '.png';
}

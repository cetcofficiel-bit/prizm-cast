/* PRIZM Cast : dessin des affiches de match (1080×1350)
   Trois calques fixes dans assets/affiche/ (papier et MATCH, peinture, papier noir et DAY).
   Ici on ajoute ce qui change : couleur de la peinture, agent, logos, date et textes. */
'use strict';
const AF_W = 1080, AF_H = 1350;
const AF_BLUE = '#2f5dff';
const AF_COLORS = [['Bleu PRIZM', AF_BLUE], ['Rouge', '#ee2f3c'], ['Orange', '#ff5a1f'], ['Violet', '#7a3cff'], ['Rose', '#f0287f'], ['Vert', '#0c9c62']];

/* visage de chaque agent dans son image (2048×1860), et où le poser sur l'affiche si le réglage courant ne va pas : [x, y, X, Y, taille] */
const AF_FACE = {
  astra: [1005, 360], breach: [1025, 310], brimstone: [1025, 310], chamber: [1015, 310], clove: [1035, 340], cypher: [1040, 340], deadlock: [905, 340], fade: [990, 370],
  gekko: [930, 340], harbor: [1075, 310], hush: [1145, 345], iso: [1030, 340], jett: [1065, 330], kayo: [1025, 290], killjoy: [1060, 370], miks: [995, 330], neon: [1030, 360],
  omen: [1010, 330, 520, 430, 1.1], phoenix: [1025, 282], raze: [1040, 360, 430, 468, 1.1], reyna: [1045, 370, 500, 505, 1], sage: [1020, 370], skye: [1005, 385], sova: [1019, 310],
  tejo: [1000, 335], veto: [1060, 225], viper: [1035, 350], vyse: [950, 305], waylay: [975, 460, 500, 450, 1.02], yoru: [1050, 330]
};
const AF_POS = [480, 440, 1.08];

const afCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const afCtx = c => c.getContext('2d', { willReadFrequently: true });
function afImg(src, cors) {
  return new Promise((ok, ko) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ko(new Error('Image introuvable')); i.src = src; });
}
const afLum = hex => { const [r, g, b] = hexRgb(hex); return (.2126 * r + .7152 * g + .0722 * b) / 255; };

/* ---------- calques ---------- */
const AF = { ready: null, fond: null, haut: null, relief: null, paint: {}, agents: {}, logos: {}, grain: null };
function afLoad() {
  if (!AF.ready) AF.ready = (async () => {
    const [fond, carte, haut] = await Promise.all(['fond', 'peinture', 'haut'].map(n => afImg(`assets/affiche/${n}.webp`)));
    AF.fond = fond; AF.haut = haut;
    // relief | reflet | masse, côte à côte en gris
    const c = afCv(AF_W * 3, AF_H), g = afCtx(c); g.drawImage(carte, 0, 0); AF.relief = g.getImageData(0, 0, AF_W * 3, AF_H).data;
    const n = afCv(AF_W, AF_H), ng = afCtx(n), d = ng.createImageData(AF_W, AF_H), p = d.data; let s = 7;
    for (let i = 0; i < p.length; i += 4) { s = (Math.imul(s, 1664525) + 1013904223) | 0; p[i] = p[i + 1] = p[i + 2] = s >>> 24; p[i + 3] = 255; }
    ng.putImageData(d, 0, 0); AF.grain = n;
    await Promise.all(["400 90px Anton", "700 42px 'Saira Semi Condensed'"].map(f => document.fonts.load(f))).catch(() => {});
  })().catch(e => { AF.ready = null; throw e; });
  return AF.ready;
}

/* peinture à la couleur voulue, avec son ombre */
function afPaint(hex) {
  if (AF.paint.hex === hex) return AF.paint.c;
  const C = hexRgb(hex), src = AF.relief, c = afCv(AF_W, AF_H), g = afCtx(c), d = g.createImageData(AF_W, AF_H), p = d.data;
  for (let y = 0, i = 0; y < AF_H; y++) for (let x = 0; x < AF_W; x++, i += 4) {
    const j = (y * AF_W * 3 + x) * 4, m = src[j + AF_W * 8]; if (m < 6) continue;
    const k = src[j] / 170, sp = Math.max(0, src[j + AF_W * 4] - 4) / 251 * .85;
    for (let q = 0; q < 3; q++) { const z = C[q] * k; p[i + q] = z + (255 - z) * sp; }
    p[i + 3] = m > 249 ? 255 : m;
  }
  g.putImageData(d, 0, 0); AF.paint = { hex, c }; return c;
}

/* image de l'agent, un peu plus contrastée ; on garde les trois dernières */
async function afAgent(name) {
  const k = normName(name); if (AF.agents[k]) return AF.agents[k];
  const a = agentInfo(name); if (!a) return null;
  const im = await afImg(a.portrait, true), c = afCv(im.width, im.height), g = afCtx(c);
  g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) if (p[i + 3]) for (let q = 0; q < 3; q++) p[i + q] = p[i + q] * 1.18 - 20.4;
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
  const f = AF_FACE[normName(P.agent)] || [1024, 340], u = (P.frames && P.frames[normName(P.agent)]) || {};
  return { hx: f[0], hy: f[1], x: (f[2] || AF_POS[0]) + num(u.dx), y: (f[3] || AF_POS[1]) + num(u.dy), k: (f[4] || AF_POS[2]) * (num(u.z) || 100) / 100, flip: !!u.flip };
}

/* dessine l'affiche dans un canvas ; renvoie ce qui n'a pas pu être chargé */
async function afDraw(canvas, P, alive) {
  await afLoad();
  const miss = [], grab = (pr, what) => pr.catch(() => { miss.push(what); return null; });
  const [agent, la, lb] = await Promise.all([grab(afAgent(P.agent), 'agent'), grab(afLogo(P.a.logo), 'logo 1'), grab(afLogo(P.b.logo), 'logo 2')]);
  if (!agent && !miss.includes('agent')) miss.push('agent');
  if (alive && !alive()) return null;
  canvas.width = AF_W; canvas.height = AF_H;
  const g = canvas.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(AF.fond, 0, 0);
  g.save(); g.shadowColor = 'rgba(8,12,30,.38)'; g.shadowBlur = 20; g.shadowOffsetY = 11; g.drawImage(afPaint(P.color), 0, 0); g.restore();
  if (agent) {
    const f = afFrame(P);
    g.save(); g.shadowColor = 'rgba(6,10,30,.55)'; g.shadowBlur = 32; g.shadowOffsetX = 6; g.shadowOffsetY = 16;
    g.translate(f.x, f.y); g.scale(f.flip ? -f.k : f.k, f.k); g.drawImage(agent, -f.hx, -f.hy); g.restore();
  }
  g.drawImage(AF.haut, 0, 0);
  [[la, P.a.name, 132, 1192, -6, 116, 132], [lb, P.b.name, 398, 1196, 4, 124, 140]].forEach(([im, name, x, y, a, w, h]) => {
    g.save(); g.translate(x, y); g.rotate(a * Math.PI / 180);
    if (im) { const k = Math.min(w / im.width, h / im.height); g.drawImage(im, -im.width * k / 2, -im.height * k / 2, im.width * k, im.height * k); }
    else afName(g, String(name || '?').trim().toUpperCase() || '?');
    g.restore();
  });
  const F = "700 $px 'Saira Semi Condensed'"; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#fff'; afFit(g, afDate(P), F, 42, 508, 1288, 520, 24);
  g.fillStyle = '#c9cdd6'; afFit(g, String(P.info || ''), F, 29, 508, 1326, 520, 20);
  g.save(); g.globalAlpha = .12; g.globalCompositeOperation = 'overlay'; g.drawImage(AF.grain, 0, 0); g.restore();
  return miss;
}

/* ---------- données ---------- */
const AF_KEY = 'prizm.affiche.v1';
const afStage = (event, stage, bo, lang) => [event, [stage, bo ? (lang === 'fr' ? 'en ' : '') + 'BO' + bo : ''].filter(Boolean).join(' ')].filter(Boolean).join(', ');
function afFromCast(S, which, lang) {
  return which === 'next'
    ? { a: { name: S.next.a, logo: S.next.logoA }, b: { name: S.next.b, logo: S.next.logoB }, date: S.next.date, time: S.next.time, info: afStage(S.brand.event, S.next.stage, 0, lang) }
    : { a: { name: S.teamA.tag || S.teamA.name, logo: S.teamA.logo }, b: { name: S.teamB.tag || S.teamB.name, logo: S.teamB.logo }, info: afStage(S.brand.event, S.brand.stage, S.series.format, lang) };
}
function afClean(o) {
  o = o && typeof o === 'object' ? o : {};
  const team = t => ({ name: String((t && t.name) || '').slice(0, 30), logo: safeLogo(t && t.logo) }), frames = {}, cl = (v, a) => Math.max(-a, Math.min(a, num(v)));
  Object.keys(o.frames || {}).forEach(k => { const f = o.frames[k]; if (AGENT_NAMES.some(n => normName(n) === k) && f) frames[k] = { dx: cl(f.dx, 500), dy: cl(f.dy, 500), z: Math.max(60, Math.min(160, num(f.z) || 100)), flip: !!f.flip }; });
  return {
    a: team(o.a), b: team(o.b), date: /^\d{4}-\d{2}-\d{2}$/.test(o.date || '') ? o.date : '', time: String(o.time || '').slice(0, 12), info: String(o.info || '').slice(0, 80),
    agent: AGENT_NAMES.includes(o.agent) ? o.agent : 'Waylay', color: safeHex(o.color, AF_BLUE), lang: o.lang === 'en' ? 'en' : 'fr', frames
  };
}
/* « affiche-vitality-g2-2026-12-26.png » */
function afFile(P) {
  const s = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return ['affiche', s(P.a.name), s(P.b.name), P.date].filter(Boolean).join('-') + '.png';
}

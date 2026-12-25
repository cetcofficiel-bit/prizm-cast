/* PRIZM Cast : dessin des affiches, en quatre formats
   Les calques fixes sont dans assets/affiche/ (papier et grand mot, peinture, papier déchiré), un jeu par affiche et par format.
   Ici on ajoute ce qui change : couleur de la peinture, agents, logos, score, date et textes. */
'use strict';
const AF_BLUE = '#2f5dff';
const AF_COLORS = [['Bleu PRIZM', AF_BLUE], ['Rouge', '#ee2f3c'], ['Orange', '#ff5a1f'], ['Violet', '#7a3cff'], ['Rose', '#f0287f'], ['Vert', '#0c9c62']];
const AF_KINDS = { match: 'Match day', victory: 'Victory', defeat: 'Defeat', mvp: 'MVP', lineup: 'Line-up', schedule: 'Schedule' };
/* format : nom, largeur, hauteur, fin du nom des calques */
const AF_FORMATS = { story: ['Story', 1080, 1920, ''], p45: ['4:5', 1080, 1350, '-45'], carre: ['Carré', 1080, 1080, '-11'], large: ['16:9', 1920, 1080, '-169'] };
const AF_MAX = 6;   // matchs au plus sur le programme

/* ---------- mise en page de chaque affiche dans chaque format ; sert aussi à fabriquer les calques (outils/affiche/modele.js) ----------
   hero : visage de l'agent (x, y) et agrandissement. signe : logo PRIZM (x, y, largeur). mot, mot2 : grand mot (x, y, largeur).
   peint : masse de peinture ; spl : éclaboussures. bas : papier déchiré du bas. logos : x, y, angle, largeur et hauteur du logo, taille du nom ; q : taille des bouts de papier.
   txt : x, y, corps des deux lignes, écart entre elles, largeur */
const AF_PLAN = {
  match: {
    story: { hero: [480, 625, 1.404], signe: [48, 196, 220], mot: [48, 292, 984], tache: [300, 450, 250, 34, 15], peint: { cx: 560, cy: 1070, rx: 760, ry: 430, a: -.62, seed: 12 }, spl: [[900, 700, 460, 64, 7, -.9], [170, 1330, 420, 56, 9, 2.4]], bas: [[-80, 1500], [430, 1486], [1160, 1270], [1160, 2000], [-80, 2000]], mot2: [452, 1118, 580], q: 1, logos: [[140, 1498, -6, 130, 148], [432, 1504, 4, 138, 156]], vs: [286, 1576], txt: [56, 1690, 60, 40, 56, 968] },
    p45: { hero: [470, 440, 1.12], signe: [48, 44, 200], mot: [48, 118, 984], tache: [300, 270, 250, 34, 15], peint: { cx: 560, cy: 790, rx: 710, ry: 290, a: -.55, seed: 12 }, spl: [[900, 450, 400, 50, 7, -.9], [150, 960, 360, 44, 9, 2.4]], bas: [[-80, 1044], [430, 1032], [1160, 860], [1160, 1430], [-80, 1430]], mot2: [552, 796, 480], q: .86, logos: [[130, 1046, -6, 112, 127], [378, 1052, 4, 119, 134]], vs: [254, 1112], txt: [56, 1222, 56, 38, 52, 968] },
    carre: { hero: [470, 385, .96], signe: [48, 34, 180], mot: [48, 96, 984], tache: [300, 240, 230, 30, 15], peint: { cx: 560, cy: 690, rx: 700, ry: 210, a: -.42, seed: 12 }, spl: [[930, 480, 320, 40, 7, -.9], [140, 780, 320, 40, 9, 2.4]], bas: [[-80, 846], [430, 834], [1160, 696], [1160, 1160], [-80, 1160]], mot2: [636, 616, 396], q: .74, logos: [[118, 836, -6, 96, 110], [330, 841, 4, 102, 115]], vs: [224, 892], txt: [56, 980, 50, 34, 46, 968] },
    large: { hero: [1460, 400, 1.28], signe: [72, 50, 210], mot: [72, 126, 1150], tache: [420, 300, 270, 36, 15], peint: { cx: 1080, cy: 700, rx: 1250, ry: 290, a: -.32, seed: 12 }, spl: [[1560, 330, 460, 60, 7, -.9], [230, 760, 380, 50, 9, 2.4]], bas: [[-80, 836], [700, 822], [2000, 690], [2000, 1160], [-80, 1160]], mot2: [600, 494, 600], q: .92, logos: [[176, 820, -6, 120, 136], [440, 826, 4, 127, 143]], vs: [309, 892], txt: [72, 988, 54, 36, 50, 1300] }
  },
  victory: {
    story: { hero: [540, 575, 1.62864], signe: [48, 196, 220], peint: { cx: 640, cy: 1290, rx: 1500, ry: 830, a: -.95, seed: 31, rough: 1.15 }, spl: [[760, 600, 520, 60, 21, -1.2], [250, 700, 300, 34, 25, -2.2]], bas: [[-80, 1430], [1160, 1256], [1160, 2000], [-80, 2000]], mot: { w: 1000, x: 540, y: 1128, a: -8, ky: 1.42 }, logos: [[176, 1510, 0, 200, 190, 1.45], [916, 1500, 0, 156, 148, 1.1]], score: [316, 1396, 470, 204], txt: [540, 1682, 54, 40, 56, 968] },
    p45: { hero: [550, 385, 1.3], signe: [48, 44, 200], peint: { cx: 640, cy: 900, rx: 1300, ry: 640, a: -.9, seed: 31, rough: 1.15 }, spl: [[760, 380, 460, 50, 21, -1.2], [230, 470, 280, 30, 25, -2.2]], bas: [[-80, 1016], [1160, 886], [1160, 1430], [-80, 1430]], mot: { w: 1000, x: 540, y: 806, a: -7, ky: 1.12 }, logos: [[164, 1088, 0, 164, 156, 1.2], [926, 1078, 0, 128, 122, .95]], score: [336, 996, 420, 166], txt: [540, 1238, 50, 36, 50, 968] },
    carre: { hero: [550, 305, 1.08], signe: [48, 34, 180], peint: { cx: 760, cy: 720, rx: 1200, ry: 470, a: -.72, seed: 31, rough: 1.15 }, spl: [[760, 300, 420, 44, 21, -1.2], [220, 380, 260, 28, 25, -2.2]], bas: [[-80, 836], [1160, 736], [1160, 1160], [-80, 1160]], mot: { w: 990, x: 540, y: 654, a: -6, ky: .9 }, logos: [[146, 890, 0, 132, 124, 1], [938, 882, 0, 106, 100, .8]], score: [364, 816, 352, 136], txt: [540, 1006, 44, 32, 42, 968] },
    large: { hero: [1430, 370, 1.4], signe: [72, 50, 210], peint: { cx: 1240, cy: 660, rx: 1500, ry: 560, a: -.5, seed: 31, rough: 1.15 }, spl: [[1100, 260, 520, 56, 21, -1.2], [420, 420, 380, 40, 25, -2.2]], bas: [[-80, 822], [2000, 690], [2000, 1160], [-80, 1160]], mot: { w: 1240, x: 700, y: 500, a: -6, ky: 1.14 }, logos: [[182, 914, 0, 172, 164, 1.25], [800, 902, 0, 142, 134, 1]], score: [300, 826, 390, 164], txt: [960, 914, 54, 38, 56, 890] }
  },
  defeat: {
    story: { hero: [520, 595, 1.46016], signe: [48, 196, 220], c: 1130, a: 7, hd: 1, ombre: [1400, 1690], peint: { cx: 590, cy: 1130, rx: 860, ry: 250, a: .5, seed: 17, rough: 1.05 }, spl: [[820, 1240, 420, 40, 33, .5], [300, 1000, 380, 36, 35, 3.5]], mot: { w: 990, ky: .82 }, q: 1, logos: [[762, 1540, -5, 118, 134, 1], [956, 1546, 5, 118, 134, 1]], score: [56, 1414, 560, 200], txt: [56, 1690, 60, 40, 56, 968] },
    p45: { hero: [520, 400, 1.18], signe: [48, 44, 200], c: 790, a: 7, hd: .84, ombre: [950, 1190], peint: { cx: 590, cy: 790, rx: 820, ry: 205, a: .5, seed: 17, rough: 1.05 }, spl: [[820, 880, 380, 36, 33, .5], [280, 690, 340, 32, 35, 3.5]], mot: { w: 990, ky: .68 }, q: .84, logos: [[800, 1098, -5, 99, 112, .85], [964, 1102, 5, 99, 112, .85]], score: [56, 1008, 440, 156], txt: [56, 1240, 54, 36, 50, 968] },
    carre: { hero: [520, 300, .96], signe: [48, 34, 180], c: 610, a: 6, hd: .7, ombre: [740, 940], peint: { cx: 590, cy: 610, rx: 800, ry: 165, a: .4, seed: 17, rough: 1.05 }, spl: [[820, 690, 340, 32, 33, .5], [260, 520, 300, 28, 35, 3.5]], mot: { w: 940, ky: .56 }, q: .72, logos: [[836, 862, -5, 85, 96, .72], [976, 866, 5, 85, 96, .72]], score: [56, 788, 360, 128], txt: [56, 990, 48, 32, 44, 968] },
    large: { hero: [1130, 270, 1.14], signe: [72, 50, 210], c: 590, a: 4, hd: .86, ombre: [730, 960], peint: { cx: 1160, cy: 640, rx: 1150, ry: 210, a: .2, seed: 17, rough: 1.05 }, spl: [[1500, 700, 420, 40, 33, .5], [560, 470, 420, 36, 35, 3.5]], mot: { w: 1500, ky: .5 }, q: .9, logos: [[450, 906, -5, 106, 121, .9], [622, 910, 5, 106, 121, .9]], score: [72, 822, 280, 160], txt: [770, 900, 54, 38, 54, 1080] }
  },
  mvp: {
    story: { hero: [715, 600, 1.48], signe: [48, 196, 220], lettres: [48, 300, 384, 22, 0], peint: { cx: 700, cy: 1010, rx: 640, ry: 420, a: -.8, seed: 44, rough: 1.1 }, spl: [[700, 560, 460, 60, 41, -1.1], [330, 1240, 360, 44, 43, 2.6]], bas: [[-80, 1500], [560, 1448], [1160, 1330], [1160, 2000], [-80, 2000]], q: 1, logos: [[930, 1468, 5, 130, 148]], nom: [56, 1510, 740, 166], stats: [56, 1746, 52], txt: [56, 1806, 0, 38, 0, 968] },
    p45: { hero: [690, 400, 1.2], signe: [48, 44, 200], lettres: [48, 124, 282, 16, 0], peint: { cx: 700, cy: 700, rx: 600, ry: 320, a: -.72, seed: 44, rough: 1.1 }, spl: [[720, 380, 400, 50, 41, -1.1], [300, 860, 320, 40, 43, 2.6]], bas: [[-80, 1040], [560, 1000], [1160, 900], [1160, 1430], [-80, 1430]], q: .88, logos: [[944, 1022, 5, 114, 130]], nom: [56, 1050, 760, 134], stats: [56, 1244, 46], txt: [56, 1296, 0, 34, 0, 968] },
    carre: { hero: [700, 330, 1.02], signe: [48, 34, 180], lettres: [48, 100, 226, 13, 0], peint: { cx: 710, cy: 560, rx: 580, ry: 260, a: -.62, seed: 44, rough: 1.1 }, spl: [[740, 300, 360, 44, 41, -1.1], [280, 680, 290, 36, 43, 2.6]], bas: [[-80, 822], [560, 790], [1160, 710], [1160, 1160], [-80, 1160]], q: .78, logos: [[954, 816, 5, 101, 115]], nom: [56, 838, 760, 96], stats: [56, 990, 42], txt: [56, 1038, 0, 30, 0, 968] },
    large: { hero: [1390, 390, 1.36], signe: [72, 50, 210], lettres: [72, 130, 640, 26, 1], peint: { cx: 1300, cy: 600, rx: 820, ry: 400, a: -.45, seed: 44, rough: 1.1 }, spl: [[1420, 300, 460, 60, 41, -1.1], [700, 720, 420, 46, 43, 2.6]], bas: [[-80, 822], [900, 790], [2000, 700], [2000, 1160], [-80, 1160]], q: .92, logos: [[1790, 810, 5, 120, 136]], nom: [72, 836, 1100, 100], stats: [72, 992, 40], txt: [72, 1038, 0, 32, 0, 1100] }
  },
  lineup: {
    story: { signe: [48, 196, 220], mot: [48, 288, 984], bandes: { sens: 'h', y: 610, h: 210, pente: -.05 }, face: [760, 1.04], logos: [[956, 188, 5, 104, 118]], q: .78, txt: [56, 1764, 0, 42, 0, 968] },
    p45: { signe: [48, 44, 200], mot: [48, 118, 790], bandes: { sens: 'h', y: 400, h: 171, pente: -.045 }, face: [760, .86], logos: [[950, 214, 5, 118, 134]], q: .9, txt: [56, 1314, 0, 34, 0, 968] },
    carre: { signe: [48, 34, 180], mot: [48, 92, 740], bandes: { sens: 'v', y: 330, h: 670, pente: -.1 }, face: [205, .66], logos: [[940, 160, 5, 118, 134]], q: .9, txt: [56, 1052, 0, 32, 0, 968] },
    large: { signe: [72, 40, 200], mot: [72, 106, 800], bandes: { sens: 'v', y: 370, h: 730, pente: -.1 }, face: [235, 1], logos: [[1770, 178, 5, 130, 148]], q: 1, txt: [920, 326, 0, 38, 0, 720] }
  },
  schedule: {
    story: { hero: [640, 460, 1.14], signe: [48, 196, 220], mot: [48, 690, 984], peint: { cx: 640, cy: 610, rx: 760, ry: 300, a: -.5, seed: 61 }, spl: [[800, 400, 420, 50, 63, -1], [200, 760, 360, 40, 65, 2.8]], ombre: [560, 980], liste: [48, 984, 984, 620, 168], txt: [56, 1700, 56, 40, 54, 968] },
    p45: { hero: [660, 300, .9], signe: [48, 44, 200], mot: [48, 430, 984], peint: { cx: 660, cy: 400, rx: 720, ry: 230, a: -.45, seed: 61 }, spl: [[820, 240, 380, 44, 63, -1], [200, 520, 320, 36, 65, 2.8]], ombre: [340, 660], liste: [48, 712, 984, 480, 150], txt: [56, 1258, 48, 34, 46, 968] },
    carre: { hero: [730, 205, .8], signe: [48, 34, 180], mot: [48, 338, 800], peint: { cx: 690, cy: 280, rx: 680, ry: 170, a: -.4, seed: 61 }, spl: [[820, 160, 330, 38, 63, -1], [180, 380, 280, 30, 65, 2.8]], ombre: [250, 520], liste: [48, 556, 984, 400, 126], txt: [56, 1004, 42, 30, 40, 968] },
    large: { hero: [500, 380, 1.16], signe: [72, 50, 210], mot: [72, 690, 820], peint: { cx: 480, cy: 520, rx: 720, ry: 300, a: -.5, seed: 61 }, spl: [[660, 300, 420, 48, 63, -1], [150, 700, 320, 36, 65, 2.8]], ombre: [560, 860], liste: [964, 90, 890, 900, 168], txt: [72, 978, 48, 34, 46, 820] }
  }
};
const afPlan = P => AF_PLAN[P.kind][P.fmt], afSize = P => AF_FORMATS[P.fmt].slice(1, 3);
/* ligne de la déchirure de DEFEAT : elle descend vers la droite et coupe l'agent en deux */
const afCut = (L, W, x) => L.c + (x - W / 2) * Math.tan(L.a * Math.PI / 180);
/* contour de la bande i (0 à 4) du line-up */
function afBande(B, W, i) {
  if (B.sens === 'h') { const y = (k, x) => B.y + k * B.h + (x - W / 2) * B.pente; return [[-60, y(i, -60)], [W + 60, y(i, W + 60)], [W + 60, y(i + 1, W + 60)], [-60, y(i + 1, -60)]]; }
  const t = B.y, b = B.y + B.h, m = B.y + B.h / 2, x = (k, y) => (k === 0 ? -200 : k === 5 ? W + 200 : W * k / 5) + (y - m) * B.pente; return [[x(i, t), t], [x(i + 1, t), t], [x(i + 1, b), b], [x(i, b), b]];
}

const afCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const afCtx = c => c.getContext('2d', { willReadFrequently: true });
function afImg(src, cors) {
  return new Promise((ok, ko) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ko(new Error('Image introuvable')); i.src = src; });
}
const afLum = hex => { const [r, g, b] = hexRgb(hex); return (.2126 * r + .7152 * g + .0722 * b) / 255; };

/* ---------- calques ---------- */
const AF = { ready: null, img: {}, relief: {}, wear: null, paint: {}, agents: {}, logos: {}, grain: null, billets: null };
/* on garde les calques des trois dernières affiches montrées */
const afLayer = n => { const im = AF.img[n] || afImg(`assets/affiche/${n}.webp`).catch(e => { delete AF.img[n]; throw e; }); delete AF.img[n]; AF.img[n] = im; const ks = Object.keys(AF.img); if (ks.length > 11) delete AF.img[ks[0]]; return im; };
function afLoad() {
  if (!AF.ready) AF.ready = (async () => {
    const usure = await afLayer('usure');
    // usure de l'encre : le gris devient de la transparence
    const u = afCv(usure.width, usure.height), ug = afCtx(u); ug.drawImage(usure, 0, 0); const ud = ug.getImageData(0, 0, u.width, u.height);
    for (let i = 0; i < ud.data.length; i += 4) ud.data[i + 3] = ud.data[i] > 235 ? 255 : ud.data[i] < 20 ? 0 : ud.data[i];
    ug.putImageData(ud, 0, 0); AF.wear = u;
    const n = afCv(1080, 1920), ng = afCtx(n), d = ng.createImageData(1080, 1920), p = d.data; let s = 7;
    for (let i = 0; i < p.length; i += 4) { s = (Math.imul(s, 1664525) + 1013904223) | 0; p[i] = p[i + 1] = p[i + 2] = s >>> 24; p[i + 3] = 255; }
    ng.putImageData(d, 0, 0); AF.grain = n;
    await Promise.all(["400 90px Anton", "700 42px 'Saira Semi Condensed'"].map(f => document.fonts.load(f))).catch(() => {});
  })().catch(e => { AF.ready = null; throw e; });
  return AF.ready;
}

/* peinture à la couleur voulue ; la carte contient relief | reflet | masse, côte à côte en gris (une seule gardée : 25 Mo) */
function afPaint(hex, nom, carte, W, H) {
  if (AF.paint.hex === hex && AF.paint.nom === nom) return AF.paint.c;
  if (AF.relief.nom !== nom) { const c = afCv(W * 3, H), g = afCtx(c); g.drawImage(carte, 0, 0); AF.relief = { nom, d: g.getImageData(0, 0, W * 3, H).data }; }
  const C = hexRgb(hex), src = AF.relief.d, c = afCv(W, H), g = afCtx(c), d = g.createImageData(W, H), p = d.data;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const j = (y * W * 3 + x) * 4, m = src[j + W * 8]; if (m < 6) continue;
    const k = src[j] / 170, sp = Math.max(0, src[j + W * 4] - 4) / 251 * .85;
    for (let q = 0; q < 3; q++) { const z = C[q] * k; p[i + q] = z + (255 - z) * sp; }
    p[i + 3] = m > 249 ? 255 : m;
  }
  g.putImageData(d, 0, 0); AF.paint = { hex, nom, c }; return c;
}

/* image de l'agent, un peu plus contrastée (en noir et blanc pour une défaite, deux fois plus petite pour le line-up) ; on garde les dernières */
async function afAgent(name, gray, demi) {
  const k = normName(name) + (gray ? '-g' : demi ? '-d' : ''); if (AF.agents[k]) return AF.agents[k];
  const u = portraitOf(name); if (!u) return null;
  const im = await afImg(u, true).catch(e => { const o = origine(u); if (o) return afImg(o, true); throw e; }), z = demi ? .5 : 1, c = afCv(im.width * z, im.height * z), g = afCtx(c);
  g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) if (p[i + 3]) {
    if (gray) p[i] = p[i + 1] = p[i + 2] = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11;
    for (let q = 0; q < 3; q++) p[i + q] = p[i + q] * 1.18 - 20.4;
  }
  g.putImageData(d, 0, 0);
  const ks = Object.keys(AF.agents).filter(x => /-d$/.test(x) === !!demi); if (ks.length > (demi ? 5 : 2)) delete AF.agents[ks[0]];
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
  if (Object.keys(AF.logos).length > 23) AF.logos = {};
  return AF.logos[id] = o;
}

/* ---------- textes ---------- */
function afDate(P) { const d = fmtDate(P.date, P.lang), t = P.kind === 'schedule' ? '' : String(P.time || '').trim(); return [d, t].filter(Boolean).join(', '); }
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
/* cadrage d'un agent : place dans ce format, écart propre à l'agent (AF_FACE), puis ce que l'utilisateur a changé (dx, dy en pixels d'une story, z en %) */
function afFrame(P) {
  const f = AF_FACE[normName(P.agent)] || [1024, 340], u = (P.frames && P.frames[normName(P.agent)]) || {}, [x, y, k] = afPlan(P).hero, e = P.fmt === 'story' ? 1 : k / 1.404;
  return { hx: f[0], hy: f[1], x: x + ((f[2] || 480) - 480 + num(u.dx)) * e, y: y + ((f[3] || 440) - 440 + num(u.dy)) * e, k: k * (f[4] || 1.08) / 1.08 * (num(u.z) || 100) / 100, flip: !!u.flip, e };
}

/* mot en grand, encre usée comme les lettres imprimées, posé dans un cadre (al = 0 à gauche, .5 au centre) */
function afInk(g, text, { x, y, w, h, al = 0, col = '#fff', seed = 0 }) {
  w = Math.round(w); h = Math.round(h); const c = afCv(w, h), q = afCtx(c); q.font = '400 100px Anton'; const m = q.measureText(text), tw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, up = q.measureText('H').actualBoundingBoxAscent, s = Math.min(w / tw, h / up) * .985;
  q.setTransform(s, 0, 0, s, 0, h - 1); q.fillStyle = col; q.fillText(text, m.actualBoundingBoxLeft + (w / s - tw) * al, 0);
  // l'usure suit la taille du texte ; on essaie plusieurs positions et on garde celle qui abîme le moins la lettre la plus touchée, pour que le nom reste lisible
  const u = AF.wear, lw = Math.min(w, tw * s), k = Math.max(h / u.height * 1.05, Math.min(lw / u.width, h / u.height * 1.6)), pas = u.width * k, x0 = (w - lw) * al, D = q.getImageData(0, 0, w, h).data, bords = [...text].map((_, i) => x0 + q.measureText(text.slice(0, i + 1)).width * s);
  let best = null;
  for (let n = 0; n < 15; n++) {
    const v = afCv(w, h), vg = afCtx(v), y0 = (h - u.height * k) * (n % 3) / 2; for (let i = 0, a = x0 - pas * Math.floor(n / 3) / 5; a < w; i++, a += pas) { const m = (i + seed) % 2; vg.setTransform(m ? -k : k, 0, 0, k, m ? a + pas : a, y0); vg.drawImage(u, 0, 0); }
    const V = vg.getImageData(0, 0, w, h).data, all = bords.map(() => 0), out = bords.map(() => 0);
    for (let X = 0, l = 0; X < w; X += 2) { while (l < bords.length - 1 && X > bords[l]) l++; for (let Y = 0; Y < h; Y += 2) { const o = (Y * w + X) * 4 + 3; if (D[o] > 128) { all[l]++; if (V[o] < 128) out[l]++; } } }
    const pire = Math.max(...out.map((x, i) => all[i] ? x / all[i] : 0)); if (!best || pire < best.pire) best = { pire, v };
  }
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-in'; q.drawImage(best.v, 0, 0); g.drawImage(c, x, y);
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
/* papier du programme : trois tickets l'un sous l'autre dans une image */
const AF_BILLET = [1040, 200];
/* un match du programme : heure, logo et nom de chaque équipe */
function afBillet(g, m, logos, [x, y, w, h], i, billets) {
  const [bw, bh] = AF_BILLET, e = w / 984, z = h / 150; g.save(); g.translate(x + w / 2, y + h / 2); g.rotate([-.5, .35, -.25][i % 3] * Math.PI / 180);
  g.drawImage(billets, 0, (i % 3) * bh, bw, bh, -bw / 2 * e, -bh / 2 * z, bw * e, bh * z);
  const c = h / 2, l = Math.min(104 * z, 104), t = String(m.time || '').trim(), g0 = t ? 200 * e : 26 * e; g.translate(-w / 2, -c); g.textBaseline = 'middle'; g.fillStyle = '#0b0d12';
  if (t) { g.textAlign = 'center'; afFit(g, t, '400 $px Anton', Math.min(66, h * .5), 104 * e, c + 4 * z, 156 * e, 22); g.strokeStyle = 'rgba(11,13,18,.4)'; g.lineWidth = 3; g.setLineDash([9, 9]); g.beginPath(); g.moveTo(g0, h * .14); g.lineTo(g0, h * .86); g.stroke(); }
  const x0 = g0 + 20 * e, x1 = w - 26 * e, mid = (x0 + x1) / 2, s = Math.min(50, h * .42);
  g.textAlign = 'center'; g.font = `400 ${Math.max(20, s * .5)}px Anton`; g.fillStyle = '#6a6e78'; g.fillText('VS', mid, c + 2 * z); g.fillStyle = '#0b0d12';
  for (const [k, d] of [['a', 1], ['b', -1]]) {
    const im = logos[k], bord = d > 0 ? x0 : x1; let q = bord;
    if (im) { const r = Math.min(l / im.width, l / im.height); g.drawImage(im, bord + (d > 0 ? (l - im.width * r) / 2 : -(l + im.width * r) / 2), c - im.height * r / 2, im.width * r, im.height * r); q = bord + d * (l + 16 * e); }
    g.textAlign = d > 0 ? 'left' : 'right'; afFit(g, String(m[k].name || '?').trim().toUpperCase() || '?', '400 $px Anton', s, q, c + 3 * z, Math.max(40, Math.abs(mid - q) - 26 * e), 18);
  }
  g.restore();
}

/* dessine l'affiche dans un canvas ; renvoie ce qui n'a pas pu être chargé */
async function afDraw(canvas, P, alive) {
  const { kind, fmt } = P, [W, H] = afSize(P), L = afPlan(P), nom = kind + AF_FORMATS[fmt][3], lost = kind === 'defeat', won = kind === 'victory', five = kind === 'lineup', prog = kind === 'schedule' && P.prog.filter(m => m.time || m.a.name || m.b.name || m.a.logo || m.b.logo), mvp = kind === 'mvp';
  await afLoad(); const [fond, haut, carte, billets] = await Promise.all([...['fond-', 'haut-', 'peinture-'].map(n => afLayer(n + nom)), prog ? afLayer('billets') : null]);
  const miss = [], grab = (pr, what) => pr.catch(() => { miss.push(what); return null; });
  const agents = five ? await Promise.all(P.five.map(p => grab(afAgent(p.agent, false, true), 'agent'))) : [await grab(afAgent(P.agent, lost), 'agent')], agent = agents[0];
  const [la, lb] = await Promise.all([grab(afLogo(prog ? '' : P.a.logo), 'logo 1'), grab(afLogo(prog || mvp || five ? '' : P.b.logo), 'logo 2')]);
  const lp = prog ? await Promise.all(prog.map(async m => ({ a: await grab(afLogo(m.a.logo), 'logo ' + m.a.name), b: await grab(afLogo(m.b.logo), 'logo ' + m.b.name) }))) : [];
  if (agents.some(a => !a) && !miss.includes('agent')) miss.push('agent');
  if (alive && !alive()) return null;
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d'), F = "700 $px 'Saira Semi Condensed'"; g.imageSmoothingQuality = 'high';
  const paint = () => { g.save(); if (!mvp) { g.shadowColor = 'rgba(8,12,30,.38)'; g.shadowBlur = 22; g.shadowOffsetY = 12; } g.drawImage(afPaint(P.color, nom, carte, W, H), 0, 0); g.restore(); };
  if (mvp) { paint(); g.drawImage(fond, 0, 0); } else { g.drawImage(fond, 0, 0); paint(); }
  if (five) afCinq(g, P, L, W, agents);
  else {
    const f = afFrame(P);
    const hero = (dx = 0, dy = 0) => { if (!agent) return; g.save(); g.shadowColor = 'rgba(6,10,30,.55)'; g.shadowBlur = 36; g.shadowOffsetX = 7; g.shadowOffsetY = 18; g.translate(f.x + dx, f.y + dy); g.scale(f.flip ? -f.k : f.k, f.k); g.drawImage(agent, -f.hx, -f.hy); g.restore(); };
    const half = (y, dx, dy) => { g.save(); g.beginPath(); g.moveTo(0, afCut(L, W, 0)); g.lineTo(W, afCut(L, W, W)); g.lineTo(W, y); g.lineTo(0, y); g.closePath(); g.clip(); hero(dx, dy); g.restore(); };
    if (lost) { half(0, 0, 0); half(H, 130 * L.hd, 60 * L.hd); } else hero();
  }
  g.drawImage(haut, 0, 0); if (five) { if (L.bandes.sens === 'h') afCinq(g, P, L, W, agents, true); afPseudos(g, P, L, W); }

  const info = String(P.info || ''), sc = [num(P.sa), num(P.sb)], [tx, ty, s1, s2, gap, tw] = L.txt; let main = kind === 'match' || prog ? afDate(P) : won || lost ? String(P.maps || '') : '', y = ty;
  const encre = won || five ? '#0b0d12' : '#fff', gris = won || five ? '#3c4049' : '#c9cdd6';
  if (!prog) { afTeam(g, la, P.a.name, L.logos[0]); if (L.logos[1]) afTeam(g, lb, P.b.name, L.logos[1]); }
  if (won) afScore(g, ...sc, { x: L.score[0], y: L.score[1], w: L.score[2], h: L.score[3], al: .5, col: '#0b0d12' });
  if (lost) afScore(g, ...sc, { x: L.score[0], y: L.score[1], w: L.score[2], h: L.score[3], al: 0, shadow: 'rgba(6,8,14,.95)' });
  if (prog) { const [x, y0, w, h, max] = L.liste, n = prog.length, pas = Math.min(max, h / Math.max(1, n)); prog.forEach((m, i) => afBillet(g, m, lp[i], [x, y0 + (h - n * pas) / 2 + i * pas + pas * .05, w, pas * .9], i, billets)); }
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  if (mvp) {
    const [x, y0, w, h] = L.nom; afInk(g, String(P.mvp.name || P.agent).trim().toUpperCase(), { x, y: y0, w, h, seed: 1 });
    const [sx, sy, s] = L.stats; let q = sx; for (const [t, v] of [['ACS', P.mvp.acs || ''], ['K/D/A', P.mvp.k + P.mvp.d + P.mvp.a ? `${P.mvp.k}/${P.mvp.d}/${P.mvp.a}` : '']]) if (v !== '') {
      g.font = F.replace('$', s * 1.2); g.fillStyle = '#fff'; g.fillText(v, q, sy); q += g.measureText(v).width + s * .26; g.font = F.replace('$', s * .72); g.fillStyle = gris; g.fillText(t, q, sy); q += g.measureText(t).width + s; }
  }
  g.textAlign = won && fmt !== 'large' ? 'center' : 'left';
  if (s1) { g.fillStyle = encre; afFit(g, main, F, s1, tx, y, tw, 26); if (main) y += gap; }
  g.fillStyle = gris; afFit(g, info, F, s2, tx, y, tw, 22);
  g.save(); g.globalAlpha = .12; g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(AF.grain, 'repeat'); g.fillRect(0, 0, W, H); g.restore();
  return miss;
}
/* agents avec une arme ou une main levée : seule la tête sort de la bande (rien du tout pour Hush, la main est au-dessus de la tête) */
const AF_ETROIT = ['astra', 'brimstone', 'clove', 'reyna', 'phoenix', 'raze'];
/* line-up : un agent par bande, coupé aux bords ; sortie : seulement la tête, qui dépasse au-dessus de sa bande et passe devant la déchirure */
function afCinq(g, P, L, W, agents, sortie) {
  const B = L.bandes, [pos, k] = L.face, h = B.sens === 'h';
  P.five.forEach((p, i) => {
    const b = afBande(B, W, i), f = AF_FACE[normName(p.agent)] || [1024, 340], z = k * (f[4] || 1.08) / 1.08;
    const x = h ? pos + (i % 2 ? 70 : -40) : W * (i + .5) / 5 + (B.y + pos - B.y - B.h / 2) * B.pente, y = h ? B.y + (i + .5) * B.h + (x - W / 2) * B.pente - B.h * .12 : B.y + pos;
    if (sortie && normName(p.agent) === 'hush') return;
    const r = AF_ETROIT.includes(normName(p.agent)) ? B.h * .42 : W, g0 = Math.max(480, x - r), g1 = Math.min(W, x + r), haut = q => B.y + i * B.h + (q - W / 2) * B.pente, poly = sortie ? [[g0, haut(g0) - B.h * .42], [g1, haut(g1) - B.h * .42], [g1, haut(g1) + 14], [g0, haut(g0) + 14]] : b;
    g.save(); g.beginPath(); poly.forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.clip();
    if (agents[i]) { if (!sortie) { g.shadowColor = 'rgba(6,10,30,.5)'; g.shadowBlur = 24; g.shadowOffsetX = -6; g.shadowOffsetY = 8; } g.translate(x, y); g.scale(z * 2, z * 2); g.drawImage(agents[i], -f[0] / 2, -f[1] / 2); }
    g.restore();
  });
}
/* les pseudos passent par-dessus les bords déchirés */
function afPseudos(g, P, L, W) {
  const B = L.bandes, h = B.sens === 'h';
  P.five.forEach((p, i) => {
    const t = String(p.name || p.agent).trim().toUpperCase(), a = Math.atan(B.pente); g.save();
    if (h) { const s = B.h * .44; g.translate(56, B.y + (i + .5) * B.h + (56 - W / 2) * B.pente + s * .5); g.rotate(a); afInk(g, t, { x: 0, y: -s, w: 470, h: s, col: i === 2 ? '#0b0d12' : '#fff', seed: i }); }
    else { const w = W / 5, s = w * .2, y = B.y + B.h - s * 1.9, d = (y - B.y - B.h / 2) * B.pente, x0 = Math.max(0, i ? w * i + d : 0) + w * .08, x1 = (i < 4 ? w * (i + 1) + d : W) - w * .08; afInk(g, t, { x: x0, y, w: x1 - x0, h: s, al: .5, col: '#fff', seed: i }); }
    g.restore();
  });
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
/* MVP de la régie (celui de l'écran MVP), avec son équipe et ses stats */
function afMvp(S, lang) {
  const P = statSet(S), r = mvpRef(S, P), p = P[r.k][r.i], t = S['team' + r.k];
  return { mvp: { name: p.name, acs: Math.round(num(p.acs)), k: p.k, d: p.d, a: p.a }, agent: p.agent, a: { name: t.tag || t.name, logo: t.logo }, info: afStage(S.brand.event, S.brand.stage, S.series.format, lang) };
}
/* les cinq joueurs d'une équipe : { name, tag, logo, players } */
const afFive = t => ({ a: { name: t.tag || t.name, logo: t.logo }, five: t.players.slice(0, 5).map(p => ({ name: p.name, agent: p.agent })) });
function afClean(o) {
  o = o && typeof o === 'object' ? o : {};
  const team = t => ({ name: String((t && t.name) || '').slice(0, 30), logo: safeLogo(t && t.logo) }), frames = {}, cl = (v, a) => Math.max(-a, Math.min(a, num(v))), n99 = (v, m = 99) => Math.max(0, Math.min(m, num(v))), ag = (v, d) => AGENT_NAMES.includes(v) ? v : d, m = o.mvp || {};
  Object.keys(o.frames || {}).forEach(k => { const f = o.frames[k]; if (AGENT_NAMES.some(n => normName(n) === k) && f) frames[k] = { dx: cl(f.dx, 500), dy: cl(f.dy, 500), z: Math.max(60, Math.min(160, num(f.z) || 100)), flip: !!f.flip }; });
  return {
    a: team(o.a), b: team(o.b), date: /^\d{4}-\d{2}-\d{2}$/.test(o.date || '') ? o.date : '', time: String(o.time || '').slice(0, 12), info: String(o.info || '').slice(0, 80),
    kind: Object.hasOwn(AF_KINDS, o.kind) ? o.kind : 'match', fmt: Object.hasOwn(AF_FORMATS, o.fmt) ? o.fmt : 'story', sa: n99(o.sa), sb: n99(o.sb), maps: String(o.maps || '').slice(0, 120),
    mvp: { name: String(m.name || '').slice(0, 24), acs: n99(m.acs, 999), k: n99(m.k, 199), d: n99(m.d, 199), a: n99(m.a, 199) },
    five: ['Jett', 'Omen', 'Sova', 'Raze', 'Killjoy'].map((d, i) => { const p = (Array.isArray(o.five) && o.five[i]) || {}; return { name: String(p.name || '').slice(0, 24), agent: ag(p.agent, d) }; }),
    prog: (Array.isArray(o.prog) ? o.prog : []).slice(0, AF_MAX).map(x => ({ time: String((x && x.time) || '').slice(0, 12), a: team(x && x.a), b: team(x && x.b) })),
    agent: ag(o.agent, 'Waylay'), color: safeHex(o.color, AF_BLUE), lang: o.lang === 'en' ? 'en' : 'fr', frames
  };
}
/* « match-day-vitality-g2.png », et le format à la fin quand ce n'est pas une story */
function afFile(P) {
  const s = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), k = P.kind;
  return [s(AF_KINDS[k]), ...(k === 'mvp' ? [s(P.mvp.name || P.agent)] : k === 'lineup' ? [s(P.a.name)] : k === 'schedule' ? [P.date] : [s(P.a.name), s(P.b.name), k === 'match' ? P.date : '']), { p45: '4x5', carre: 'carre', large: '16x9' }[P.fmt]].filter(Boolean).join('-') + '.png';
}

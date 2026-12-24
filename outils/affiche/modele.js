/* Les trois affiches en 1080×1920 : même matière, construction différente.
   Pour chacune : fond-* (derrière l'agent), peinture-* (relief | reflet | masse côte à côte, en gris), haut-* (devant l'agent).
   usure = ce qui manque à l'encre du score */
(async () => {
  const F = '$px Anton', INK = '#0b0d12';
  await document.fonts.load('100px Anton'); await vapiLoad();
  const loadX = src => new Promise((r, j) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => j(new Error(src)); i.src = src; });
  const map = await loadX(mapInfo('Ascent').splash);
  const logo = col => svgImg(prizmLogo('', false).replace(/currentColor/g, col).replace('<svg', '<svg width="1559" height="441"'));
  const layer = () => { const c = cv(); return [c, c.getContext('2d')]; };
  const papier = print({ col: '#eceae4', ink: '#c3c3c4', img: map, iw: 3420, ix: -1060, iy: 0, seed: 51, dot: 8, amt: .7, cr: 26, wear: .1 });
  const nuit = print({ col: '#22252c', ink: '#14161b', img: map, iw: 3420, ix: -1060, iy: 0, seed: 63, dot: 8, amt: .8, cr: 28, wear: .28 });
  const out = {};

  const logoImg = { noir: await logo('#0a0c10'), blanc: await logo('#ffffff') };
  const save = (nom, c, q = .88) => { out[nom] = c.toDataURL('image/webp', q); };
  const signe = (g, k) => g.drawImage(logoImg[k], 48, 196, 220, 220 * 441 / 1559);
  /* mot plus haut que large : la lettre est étirée en hauteur (ky), penché de a degrés autour de son centre */
  const mot = (g, t, { w, x, y, a = 0, ky = 1, col, seed, wear, ombre }) => { const i = inkText(t, { font: F, w, seed, wear, col }); g.save(); if (ombre) { g.shadowColor = ombre; g.shadowBlur = 30; g.shadowOffsetY = 12; } g.translate(x, y); g.rotate(a * Math.PI / 180); g.drawImage(i, -i.width / 2, -i.height * ky / 2, i.width, i.height * ky); g.restore(); };
  /* peinture → relief | reflet | masse, côte à côte en gris */
  const carte = (nom, c) => {
    const src = c.getContext('2d').getImageData(0, 0, W, H).data;
    save(nom, px(cv(W * 3, H), (d, i, x, y) => { const k = Math.floor(x / W), j = (y * W + x % W) * 4, v = src[j + 3] ? src[j + [0, 1, 3][k]] : (k === 0 ? 170 : 0); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }));
  };
  const flat = 'rgb(170,0,0)';

  /* ---------- MATCH DAY : papier clair, mot en haut, agent au centre, papier noir en bas ---------- */
  {
    const [c, f] = layer(); f.drawImage(papier, 0, 0);
    f.drawImage(inkText('MATCH', { font: F, w: 984, seed: 53, wear: .1, col: INK }), 48, 292); splat(f, 300, 450, 250, 34, INK, 15); signe(f, 'noir'); save('fond-match', c, .84);
    const [d, p] = layer(); splat(p, 900, 700, 460, 64, flat, 7, -.9); splat(p, 170, 1330, 420, 56, flat, 9, 2.4);
    p.drawImage(paint({ cx: 560, cy: 1070, rx: 760, ry: 430, a: -.62, seed: 12 }), 0, 0); carte('peinture-match', d);
    const [e, g] = layer(), noir = print({ col: '#14161c', ink: '#050608', seed: 4, cr: 18, wear: .12 });
    sheet(g, [[-80, 1500], [430, 1486], [1160, 1270], [1160, 2000], [-80, 2000]], noir, { seed: 77, rim: 22 });
    g.save(); g.shadowColor = 'rgba(6,8,20,.7)'; g.shadowBlur = 28; g.shadowOffsetY = 9; g.drawImage(inkText('DAY', { font: F, w: 580, seed: 57, wear: .12, col: '#fff' }), 452, 1118); g.restore();
    scrap(g, 140, 1498, 190, 202, -6, papier, 81, () => {}); scrap(g, 432, 1504, 190, 202, 4, papier, 83, () => {});
    marker(g, [[262, 1560], [273, 1598], [285, 1554]], { w: 8, seed: 9 }); marker(g, [[311, 1561], [295, 1564], [301, 1579], [310, 1587], [290, 1598]], { w: 8, seed: 10 });
    save('haut-match', e, .9);
  }

  /* ---------- VICTORY : la peinture envahit tout, le mot monte en travers devant l'agent, papier clair en bas ---------- */
  {
    const [c, f] = layer(); f.drawImage(papier, 0, 0); signe(f, 'noir'); save('fond-victory', c, .84);
    const [d, p] = layer(); splat(p, 760, 600, 520, 60, flat, 21, -1.2); splat(p, 250, 700, 300, 34, flat, 25, -2.2);
    p.drawImage(paint({ cx: 640, cy: 1290, rx: 1500, ry: 830, a: -.95, seed: 31, rough: 1.15 }), 0, 0); carte('peinture-victory', d);
    const [e, g] = layer();
    sheet(g, [[-80, 1430], [1160, 1256], [1160, 2000], [-80, 2000]], papier, { seed: 91, rim: 22 });
    mot(g, 'VICTORY', { w: 1000, x: 540, y: 1128, a: -8, ky: 1.42, col: '#fff', seed: 58, wear: .06, ombre: 'rgba(6,8,20,.75)' });
    save('haut-victory', e, .9);
  }

  /* ---------- DEFEAT : papier noir déchiré en travers, le mot est écrit dessous, la peinture en coule ---------- */
  {
    const [c, f] = layer(); f.drawImage(nuit, 0, 0); signe(f, 'blanc'); save('fond-defeat', c, .84);
    const base = x => 1130 + (x - 540) * Math.tan(7 * Math.PI / 180);
    const [d, p] = layer(); splat(p, 820, 1240, 420, 40, flat, 33, .5); splat(p, 300, 1000, 380, 36, flat, 35, 3.5);
    p.drawImage(paint({ cx: 590, cy: 1130, rx: 860, ry: 250, a: .5, seed: 17, rough: 1.05 }), 0, 0); carte('peinture-defeat', d);
    const [e, g] = layer();
    let o = g.createLinearGradient(0, 1400, 0, 1690); o.addColorStop(0, 'rgba(10,11,14,0)'); o.addColorStop(1, 'rgba(10,11,14,.93)'); g.fillStyle = o; g.fillRect(0, 1400, W, H);
    sheet(cv().getContext('2d'), [[0, 0], [9, 0], [9, 9]], papier); // prépare les fibres
    hole(g, [[-90, base(-90) - 172], [1170, base(1170) - 150], [1170, base(1170) + 160], [-90, base(-90) + 178]], papier, { seed: 71, amp: 1.05, rim: 30 });
    mot(g, 'DEFEAT', { w: 990, x: 540, y: 1134, a: 7, ky: .82, col: INK, seed: 53, wear: .08 });
    scrap(g, 762, 1540, 170, 182, -5, papier, 81, () => {}); scrap(g, 956, 1546, 170, 182, 5, papier, 83, () => {});
    save('haut-defeat', e, .9);
  }
  const u = cv(700, 420), ug = u.getContext('2d'); ug.fillStyle = '#fff'; ug.fillRect(0, 0, 700, 420); wearOff(u, 57, .05);
  save('usure', px(u, (d, i) => { const v = d[i + 3]; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }), .8);
  window.LAYERS = out;
})().catch(e => { window.ERR = String(e); });

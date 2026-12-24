/* Modèle « Match day » : trois calques.
   fond = papier, trame de la map, MATCH · peinture = relief | reflet | masse côte à côte, en gris · haut = papier noir, DAY, bouts de papier, VS, logo */
(async () => {
  const F = '$px Anton', INK = '#0b0d12';
  await document.fonts.load('100px Anton'); await vapiLoad();
  const loadX = src => new Promise((r, j) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => j(new Error(src)); i.src = src; });
  const map = await loadX(mapInfo('Ascent').splash);
  const logo = await svgImg(prizmLogo('', false).replace(/currentColor/g, '#0a0c10').replace('<svg', '<svg width="1559" height="441"'));
  const layer = () => { const c = cv(); return [c, c.getContext('2d')]; };

  const papier = print({ col: '#eceae4', ink: '#c3c3c4', img: map, iw: 2500, ix: -760, iy: 0, seed: 51, dot: 8, amt: .7, cr: 20, wear: .1 });
  const [fond, f] = layer();
  f.drawImage(papier, 0, 0);
  f.drawImage(inkText('MATCH', { font: F, w: 984, seed: 53, wear: .1, col: INK }), 48, 138);
  splat(f, 300, 290, 250, 34, INK, 15);

  /* gouttes (relief neutre) puis masse de peinture */
  const [pe, p] = layer(), flat = 'rgb(170,0,0)';
  splat(p, 900, 500, 420, 64, flat, 7, -.8); splat(p, 170, 1000, 380, 56, flat, 9, 2.5);
  p.drawImage(paint({ cx: 560, cy: 800, rx: 640, ry: 340, a: -.42, seed: 12 }), 0, 0);
  const src = p.getImageData(0, 0, W, H).data, carte = cv(W * 3, H);
  px(carte, (d, i, x, y) => { const k = Math.floor(x / W), j = (y * W + x % W) * 4, v = src[j + 3] ? src[j + [0, 1, 3][k]] : (k === 0 ? 170 : 0); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; });

  const [haut, g] = layer();
  sheet(g, [[-80, 1206], [430, 1196], [1160, 1010], [1160, 1430], [-80, 1430]], print({ col: '#14161c', ink: '#050608', seed: 4, cr: 14, wear: .12 }), { seed: 77, rim: 20 });
  g.save(); g.shadowColor = 'rgba(6,8,20,.7)'; g.shadowBlur = 26; g.shadowOffsetY = 8;
  g.drawImage(inkText('DAY', { font: F, w: 540, seed: 57, wear: .12, col: '#fff' }), 492, 846); g.restore();
  scrap(g, 132, 1192, 170, 182, -6, papier, 81, () => {}); scrap(g, 398, 1196, 170, 182, 4, papier, 83, () => {});
  marker(g, [[239, 1245], [249, 1279], [260, 1240]], { w: 7, seed: 9 });
  marker(g, [[283, 1246], [269, 1249], [274, 1262], [282, 1269], [264, 1279]], { w: 7, seed: 10 });
  g.drawImage(logo, 48, 50, 200, 200 * 441 / 1559);
  window.LAYERS = { fond: fond.toDataURL('image/webp', .86), peinture: carte.toDataURL('image/webp', .9), haut: haut.toDataURL('image/webp', .9) };
})().catch(e => { window.ERR = String(e); });

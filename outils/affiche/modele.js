/* Les affiches en 1080×1920, en calques.
   fond-* = papier, trame de la map, grand mot · peinture = relief | reflet | masse côte à côte, en gris
   haut-* = papier noir, bouts de papier, VS (et DAY pour le jour de match) · usure = ce qui manque à l'encre du score */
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

  const fond = async (nom, mot, pap, ink, log) => {
    const [c, f] = layer(); f.drawImage(pap, 0, 0);
    const t = inkText(mot, { font: F, w: 984, seed: 53, wear: .1, col: ink }); f.drawImage(t, 48, 292);
    splat(f, 300, 450, 250, 34, ink, 15); f.drawImage(await logo(log), 48, 196, 220, 220 * 441 / 1559);
    out['fond-' + nom] = c.toDataURL('image/webp', .84);
  };
  await fond('match', 'MATCH', papier, INK, '#0a0c10');
  await fond('victory', 'VICTORY', papier, INK, '#0a0c10');
  await fond('defeat', 'DEFEAT', nuit, '#e9e7e1', '#ffffff');

  /* gouttes (relief neutre) puis masse de peinture */
  const [pe, p] = layer(), flat = 'rgb(170,0,0)';
  splat(p, 900, 700, 460, 64, flat, 7, -.9); splat(p, 170, 1330, 420, 56, flat, 9, 2.4);
  p.drawImage(paint({ cx: 560, cy: 1070, rx: 760, ry: 430, a: -.62, seed: 12 }), 0, 0);
  const src = p.getImageData(0, 0, W, H).data, carte = cv(W * 3, H);
  px(carte, (d, i, x, y) => { const k = Math.floor(x / W), j = (y * W + x % W) * 4, v = src[j + 3] ? src[j + [0, 1, 3][k]] : (k === 0 ? 170 : 0); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; });
  out.peinture = carte.toDataURL('image/webp', .88);

  const noir = print({ col: '#14161c', ink: '#050608', seed: 4, cr: 18, wear: .12 });
  for (const nom of ['match', 'score']) {
    const [c, g] = layer();
    sheet(g, [[-80, 1500], [430, 1486], [1160, 1270], [1160, 2000], [-80, 2000]], noir, { seed: 77, rim: 22 });
    if (nom === 'match') { g.save(); g.shadowColor = 'rgba(6,8,20,.7)'; g.shadowBlur = 28; g.shadowOffsetY = 9; g.drawImage(inkText('DAY', { font: F, w: 580, seed: 57, wear: .12, col: '#fff' }), 452, 1118); g.restore(); }
    scrap(g, 140, 1498, 190, 202, -6, papier, 81, () => {}); scrap(g, 432, 1504, 190, 202, 4, papier, 83, () => {});
    marker(g, [[262, 1560], [273, 1598], [285, 1554]], { w: 8, seed: 9 }); marker(g, [[311, 1561], [295, 1564], [301, 1579], [310, 1587], [290, 1598]], { w: 8, seed: 10 });
    out['haut-' + nom] = c.toDataURL('image/webp', .9);
  }
  const u = cv(700, 420), ug = u.getContext('2d'); ug.fillStyle = '#fff'; ug.fillRect(0, 0, 700, 420); wearOff(u, 57, .05);
  px(u, (d, i) => { const v = d[i + 3]; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }); out.usure = u.toDataURL('image/webp', .8);
  window.LAYERS = out;
})().catch(e => { window.ERR = String(e); });

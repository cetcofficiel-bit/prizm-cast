/* Les affiches dans leurs quatre formats : même matière, construction différente ; les positions viennent de AF_PLAN (affiche.js).
   Pour chacune : fond-* (derrière l'agent), peinture-* (relief | reflet | masse côte à côte, en gris), haut-* (devant l'agent).
   usure = ce qui manque à l'encre du score ; billets = les tickets du programme.
   ?quoi=match-story,usure : seulement ceux-là */
(async () => {
  const F = '$px Anton', INK = '#0b0d12', veut = (new URLSearchParams(location.search).get('quoi') || '').split(',').filter(Boolean), oui = n => !veut.length || veut.includes(n);
  await document.fonts.load('100px Anton'); await vapiLoad();
  const loadX = src => new Promise((r, j) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => j(new Error(src)); i.src = src; });
  const map = await loadX(mapInfo('Ascent').splash);
  const logo = col => svgImg(prizmLogo('', false).replace(/currentColor/g, col).replace('<svg', '<svg width="1559" height="441"'));
  const logoImg = { noir: await logo('#0a0c10'), blanc: await logo('#ffffff') };
  const layer = () => { const c = cv(); return [c, c.getContext('2d')]; };
  const out = {}, save = (nom, c, q = .88) => { out[nom] = c.toDataURL('image/webp', q); };
  const flat = 'rgb(170,0,0)', noir = () => print({ col: '#14161c', ink: '#050608', seed: 4, cr: 18, wear: .12 });

  for (const kind of Object.keys(AF_PLAN)) for (const fmt of Object.keys(AF_FORMATS)) {
    if (!oui(kind + '-' + fmt)) continue;
    const [, w0, h0, fin] = AF_FORMATS[fmt], L = AF_PLAN[kind][fmt], nom = kind + fin; format(w0, h0);
    const tr = { img: map, iw: H * 3420 / 1920, ix: W === 1080 ? -1060 * H / 1920 : 0, iy: 0, dot: 8 }; if (W > H) tr.iw = W;
    const papier = print({ col: '#eceae4', ink: '#c3c3c4', ...tr, seed: 51, amt: .7, cr: 26, wear: .1 });
    const nuit = () => print({ col: '#22252c', ink: '#14161b', ...tr, seed: 63, amt: .8, cr: 28, wear: .28 });
    const signe = (g, k) => g.drawImage(logoImg[k], ...L.signe, L.signe[2] * 441 / 1559);
    /* mot plus haut que large : la lettre est étirée en hauteur (ky), penché de a degrés autour de son centre */
    const mot = (g, t, { w, x, y, a = 0, ky = 1, col, seed, wear, ombre }) => { const i = inkText(t, { font: F, w, seed, wear, col }); g.save(); if (ombre) { g.shadowColor = ombre; g.shadowBlur = 30; g.shadowOffsetY = 12; } g.translate(x, y); g.rotate(a * Math.PI / 180); g.drawImage(i, -i.width / 2, -i.height * ky / 2, i.width, i.height * ky); g.restore(); };
    /* peinture → relief | reflet | masse, côte à côte en gris */
    const carte = c => { const src = c.getContext('2d').getImageData(0, 0, W, H).data; save('peinture-' + nom, px(cv(W * 3, H), (d, i, x, y) => { const k = Math.floor(x / W), j = (y * W + x % W) * 4, v = src[j + 3] ? src[j + [0, 1, 3][k]] : (k === 0 ? 170 : 0); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; })); };
    const scraps = g => L.logos.forEach(([x, y, a], i) => { const [w, h] = kind === 'defeat' ? [170, 182] : [190, 202]; scrap(g, x, y, w * L.q, h * L.q, a, papier, 81 + i * 2, () => {}); });
    const voile = (g, [y0, y1], a = .93) => { const o = g.createLinearGradient(0, y0, 0, y1); o.addColorStop(0, 'rgba(10,11,14,0)'); o.addColorStop(1, `rgba(10,11,14,${a})`); g.fillStyle = o; g.fillRect(0, y0, W, H); };
    const [c, f] = layer(), [d, p] = layer(), [e, g] = layer(), masse = () => { L.spl.forEach(([x, y, R, n, s, dir]) => splat(p, x, y, R, n, flat, s, dir)); p.drawImage(paint(L.peint), 0, 0); };

    /* papier teinté à la couleur de l'affiche : la carte de peinture le porte, sans reflet */
    const teinte = () => px(print({ col: '#aaaaaa', ink: '#868686', ...tr, seed: 57, amt: .75, cr: 30, wear: 0 }), (q, i) => { q[i + 1] = 0; });

    /* MATCH DAY : papier clair, mot en haut, agent au centre, papier noir en bas */
    if (kind === 'match') {
      f.drawImage(papier, 0, 0); f.drawImage(inkText('MATCH', { font: F, w: L.mot[2], seed: 53, wear: .1, col: INK }), L.mot[0], L.mot[1]); const [tx, ty, R, n, s] = L.tache; splat(f, tx, ty, R, n, INK, s); signe(f, 'noir');
      masse();
      sheet(g, L.bas, noir(), { seed: 77, rim: 22 });
      g.save(); g.shadowColor = 'rgba(6,8,20,.7)'; g.shadowBlur = 28; g.shadowOffsetY = 9; g.drawImage(inkText('DAY', { font: F, w: L.mot2[2], seed: 57, wear: .12, col: '#fff' }), L.mot2[0], L.mot2[1]); g.restore();
      scraps(g); const V = P => P.map(([x, y]) => [L.vs[0] + (x - 286) * L.q, L.vs[1] + (y - 1576) * L.q]);
      marker(g, V([[262, 1560], [273, 1598], [285, 1554]]), { w: 8 * L.q, seed: 9 }); marker(g, V([[311, 1561], [295, 1564], [301, 1579], [310, 1587], [290, 1598]]), { w: 8 * L.q, seed: 10 });
    }
    /* VICTORY : la peinture envahit tout, le mot monte en travers devant l'agent, papier clair en bas */
    if (kind === 'victory') {
      f.drawImage(papier, 0, 0); signe(f, 'noir'); masse();
      sheet(g, L.bas, papier, { seed: 91, rim: 22 }); mot(g, 'VICTORY', { ...L.mot, col: '#fff', seed: 58, wear: .06, ombre: 'rgba(6,8,20,.75)' });
    }
    /* DEFEAT : papier noir déchiré en travers, le mot est écrit dessous, la peinture en coule */
    if (kind === 'defeat') {
      f.drawImage(nuit(), 0, 0); signe(f, 'blanc'); masse(); voile(g, L.ombre);
      sheet(cv().getContext('2d'), [[0, 0], [9, 0], [9, 9]], papier); // prépare les fibres
      const b = x => afCut(L, W, x), r = W + 90, k = L.hd; hole(g, [[-90, b(-90) - 172 * k], [r, b(r) - 150 * k], [r, b(r) + 160 * k], [-90, b(-90) + 178 * k]], papier, { seed: 71, amp: 1.05, rim: 30 * k });
      mot(g, 'DEFEAT', { ...L.mot, x: W / 2, y: L.c + 4 * k, a: L.a, col: INK, seed: 53, wear: .08 }); scraps(g);
    }
    /* MVP : papier teinté à la couleur de l'affiche (la carte de peinture le porte), éclat de peinture noire, lettres empilées, papier noir en bas */
    if (kind === 'mvp') {
      p.drawImage(teinte(), 0, 0);
      const [n, z] = layer(); L.spl.forEach(([x, y, R, q, s, dir]) => splat(z, x, y, R, q, flat, s, dir)); z.drawImage(paint(L.peint), 0, 0);
      px(n, (q, i) => { if (!q[i + 3]) return; const k = q[i] / 170, s = q[i + 1] / 255 * .5; [15, 17, 23].forEach((v, j) => { q[i + j] = v * k + (200 - v * k) * s; }); });
      f.save(); f.shadowColor = 'rgba(8,10,20,.4)'; f.shadowBlur = 20; f.shadowOffsetY = 10; f.drawImage(n, 0, 0); f.restore(); signe(g, 'blanc');
      const [x, y, h, pas, ligne] = L.lettres; let q = x; f.save(); f.shadowColor = 'rgba(6,8,20,.4)'; f.shadowBlur = 16; f.shadowOffsetY = 6;
      [...'MVP'].forEach((l, i) => { const u = inkText(l, { font: F, w: 400, seed: 53 + i, wear: .1 }), w = u.width * h / u.height; f.drawImage(u, q, ligne ? y : y + i * (h + pas), w, h); if (ligne) q += w + pas; }); f.restore();
      sheet(g, L.bas, noir(), { seed: 97, rim: 22 }); scraps(g);
    }
    /* LINE-UP : cinq bandes de papier déchirées, noir et peinture en alternance, papier clair au milieu */
    if (kind === 'lineup') {
      f.drawImage(papier, 0, 0); f.drawImage(inkText('LINE-UP', { font: F, w: L.mot[2], seed: 59, wear: .1, col: INK }), L.mot[0], L.mot[1]); signe(f, 'noir');
      const tracer = (g, P) => { g.beginPath(); P.forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); }, B = L.bandes, h = B.sens === 'h', sombre = nuit(), coul = teinte();
      for (let i = 0; i < 5; i++) { const P = afBande(B, W, i), [g1, im] = i % 2 ? [p, coul] : [f, i === 2 ? papier : sombre]; g1.save(); tracer(g1, P); g1.clip(); g1.drawImage(im, 0, 0); if (i === 2) { g1.fillStyle = 'rgba(11,13,18,.05)'; g1.fillRect(0, 0, W, H); } g1.restore(); }
      if (!h) for (let i = 0; i < 5; i++) { g.save(); tracer(g, afBande(B, W, i)); g.clip(); voile(g, [B.y + B.h * .6, B.y + B.h], .92); g.restore(); }
      // bords déchirés : une fine lanière de papier blanc sur chaque limite
      const fibre = print({ col: '#f1efea', ink: '#dddddd', seed: 88, cr: 4, wear: 0 }), lan = (a, b, s) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * 5, ny = (b[0] - a[0]) / l * 5; sheet(g, [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], fibre, { seed: s, amp: .32, rim: 5, sh: .5 }); };
      for (let i = 0; i <= 5; i++) { const P = afBande(B, W, Math.min(i, 4)); if (h) i < 5 ? lan(P[0], P[1], 101 + i) : lan(P[3], P[2], 106); else if (i && i < 5) lan(P[0], P[3], 101 + i); }
      if (!h) { lan([-60, B.y], [W + 60, B.y - 6], 111); if (B.y + B.h < H) sheet(g, [[-80, B.y + B.h], [W + 80, B.y + B.h - 6], [W + 80, H + 80], [-80, H + 80]], papier, { seed: 113, rim: 14, amp: .5 }); }
      scraps(g);
    }
    /* SCHEDULE : papier noir, agent et peinture en haut, le mot devant ; les tickets sont posés par le site */
    if (kind === 'schedule') {
      f.drawImage(nuit(), 0, 0); masse(); voile(g, L.ombre, .96); signe(g, 'blanc');
      g.save(); g.shadowColor = 'rgba(6,8,20,.7)'; g.shadowBlur = 28; g.shadowOffsetY = 9; g.drawImage(inkText('SCHEDULE', { font: F, w: L.mot[2], seed: 57, wear: .1, col: '#fff' }), L.mot[0], L.mot[1]); g.restore();
    }
    save('fond-' + nom, c, .84); carte(d); save('haut-' + nom, e, .9);
  }
  if (oui('usure')) {
    const u = cv(700, 420), ug = u.getContext('2d'); ug.fillStyle = '#fff'; ug.fillRect(0, 0, 700, 420); wearOff(u, 57, .05);
    save('usure', px(u, (d, i) => { const v = d[i + 3]; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }), .8);
  }
  if (oui('billets')) {
    const [w, h] = AF_BILLET; format(1080, 1920); const pap = print({ col: '#eceae4', ink: '#cfcfd0', seed: 51, cr: 40, wear: .1 }), [c, g] = [cv(w, h * 3)].map(c => [c, c.getContext('2d')])[0];
    for (let i = 0; i < 3; i++) { const x = (w - 984) / 2, y = i * h + (h - 150) / 2; g.save(); g.beginPath(); g.rect(0, i * h, w, h); g.clip(); sheet(g, [[x, y + 3], [x + 984, y - 2], [x + 981, y + 150], [x + 4, y + 147]], pap, { seed: 121 + i * 7, amp: .3, rim: 9, sh: .6 }); g.restore(); }
    save('billets', c, .88);
  }
  window.LAYERS = out;
})().catch(e => { window.ERR = String(e.stack || e); });

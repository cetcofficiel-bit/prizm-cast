/* Tests du fichier OBS et du changement de scène, dans Chromium (Playwright).
   Lancer depuis la racine du dépôt : python3 -m http.server 8765 & node tests/obs.js */
'use strict';
const { chromium } = require('playwright'), fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8765/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1400, height: 900 } }), errs = [];
  await c.route(/supabase\.co/, r => r.abort());
  // 1. le fichier : depuis l'accueil, téléchargé puis relu
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html'); await p.click('text=Installer dans OBS');
  await p.waitForSelector('#obsFile', { state: 'visible' }); ok(!/ouvrir/.test(p.url()), 'l\'accueil ouvre la régie au bon endroit');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#obsFile')]);
  if (process.env.OUT) await d.saveAs(process.env.OUT);
  const J = JSON.parse(fs.readFileSync(await d.path(), 'utf8')), S = n => J.sources.find(s => s.name === n), room = await p.evaluate(() => ROOM);
  const ov = J.sources.find(s => s.id === 'browser_source').settings;
  ok(J.name && J.current_scene === 'Jeu' && S('Jeu') && S('Écrans'), 'deux scènes : Jeu et Écrans');
  ok(ov.url === BASE + 'overlay.html?room=' + room && ov.width === 1920 && ov.height === 1080, 'overlay en 1920×1080, lié à la salle');
  ok(ov.webpage_control_level === 4 && ov.shutdown === false, 'accès avancé, source gardée ouverte entre les scènes');
  const names = J.sources.map(s => s.name); ok(new Set(names).size === names.length && ['Jeu', 'Écrans'].every(n => S(n).settings.items.every(i => names.includes(i.name))), 'noms uniques, aucune source manquante');
  const it = S('Écrans').settings.items; ok(it[2].name === 'Overlay PRIZM' && it.slice(0, 2).map(i => [i.pos.x, i.pos.y, i.bounds.x, i.bounds.y].join()).join(' ') === '120,332,800,450 1000,332,800,450', 'webcams sous l\'overlay, à leur place');
  ok(await p.evaluate(() => window.S === undefined && prizmLoad().obs.on && prizmLoad().obs.game === 'Jeu' && prizmLoad().obs.screens === 'Écrans'), 'la régie retient les noms des scènes');

  // 2. les cadres du fichier tombent sur les trous de l'écran Casters
  const q = await c.newPage(); q.on('pageerror', e => errs.push(e.message)); await q.setViewportSize({ width: 1920, height: 1080 });
  await q.addInitScript(() => { window.__sc = []; window.obsstudio = { getControlLevel: f => f(4), getScenes: f => f(['Jeu', 'Écrans']), getStatus: f => f({ streaming: true }), setCurrentScene: n => __sc.push([n, performance.now(), ![...document.querySelectorAll('.scr .bgx')].some(e => e.style.clipPath && !e.classList.contains('tz-hide')), !!ENGINE.stgTl && ENGINE.stgTl.time() >= STG.COVER - .06]) }; });
  await q.goto(BASE + 'overlay.html?room=' + room); await wait(1500);

  // 3. moment du changement : une fois l'image couverte à l'aller, tout de suite au retour
  const go = s => p.evaluate(s => window.go(s), s), n0 = await q.evaluate(() => __sc.length = 0);
  await go('casters'); await wait(400); ok(await q.evaluate(() => __sc.length) === n0, 'pas de changement de scène avant que l\'écran couvre l\'image');
  await wait(2600); ok(await q.evaluate(() => __sc.map(x => x[0]).join()) === 'Écrans', 'puis passage sur la scène des écrans');
  const al = await q.screenshot({ omitBackground: true, path: process.env.OUT ? process.env.OUT + '.png' : undefined });
  const holes = await q.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const k = document.createElement('canvas'); k.width = 1920; k.height = 1080; const g = k.getContext('2d'); g.drawImage(i, 0, 0); return [[520, 557], [1400, 557], [130, 342], [1790, 772], [100, 557], [960, 557]].map(([x, y]) => g.getImageData(x, y, 1, 1).data[3]); }, 'data:image/png;base64,' + al.toString('base64'));
  ok(holes[0] === 0 && holes[1] === 0 && holes[4] > 200 && holes[5] > 200, 'les trous des webcams sont aux mêmes endroits que dans le fichier ' + holes);
  // webcams seulement sur Casters. couvert : aucun trou de webcam ouvert, ou volet qui cache tout
  const sc = () => q.evaluate(() => __sc.map(x => x[0]).join()), clear = () => q.evaluate(() => { __sc.length = 0; });
  await clear(); await go('veto'); await wait(500); ok(await sc() === '', 'Casters → Veto : les webcams restent tant que leurs trous sont ouverts');
  await wait(1500); ok(await sc() === 'Jeu' && await q.evaluate(() => __sc[0][2]), 'puis elles sont masquées, trous refermés');
  await clear(); await go('soon'); await wait(2500); ok(await sc() === '', 'entre deux autres écrans, rien ne change');
  await go('casters'); await wait(2500); ok(await sc() === 'Écrans' && await q.evaluate(() => __sc[0][2]), 'Attente → Casters : webcams montrées avant l\'ouverture des trous');
  await clear(); await go('pause'); await wait(3500); ok(await sc() === 'Jeu' && await q.evaluate(() => __sc[0][3]), 'Casters → Pause : masquées sous le volet');
  await clear(); await go('casters'); await wait(3500); ok(await sc() === 'Écrans' && await q.evaluate(() => __sc[0][3]), 'Pause → Casters : montrées sous le volet');
  await clear(); await go('none'); await wait(250); ok(await sc() === 'Jeu', 'retour au jeu : masquées tout de suite');
  await wait(1500); await clear(); await go('scoreboard'); await wait(2500); ok(await sc() === '', 'jeu → Scoreboard : les webcams restent masquées');
  await go('none'); await wait(1500); await go('casters'); await wait(300); await go('none'); await wait(1300); ok(!/Écrans/.test(await sc()), 'Casters annulé aussitôt : webcams jamais montrées');

  ok(!errs.length, 'pas d\'erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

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
  ok(J.name && J.current_scene === 'Jeu' && J.scene_order.map(x => x.name).join() === 'Jeu,Attente,Présentation,Casters,Résultats' && J.scene_order.every(x => S(x.name)), 'une scène par moment');
  ok(ov.url === BASE + 'overlay.html?room=' + room && ov.width === 1920 && ov.height === 1080, 'overlay en 1920×1080, lié à la salle');
  ok(ov.webpage_control_level === 4 && ov.shutdown === false, 'accès avancé, source gardée ouverte entre les scènes');
  const names = J.sources.map(s => s.name); ok(new Set(names).size === names.length && J.scene_order.every(({ name: n }) => S(n).settings.items.every(i => names.includes(i.name))), 'noms uniques, aucune source manquante');
  const it = S('Casters').settings.items; ok(it[2].name === 'Overlay PRIZM' && it.slice(0, 2).map(i => [i.pos.x, i.pos.y, i.bounds.x, i.bounds.y].join()).join(' ') === '120,332,800,450 1000,332,800,450', 'webcams sous l\'overlay, à leur place');
  ok(J.scene_order.every(({ name: n }) => { const l = S(n).settings.items.map(i => i.name); return l[l.length - 1] === 'Overlay PRIZM' && l.includes('Valorant') === (n === 'Jeu') && l.includes('Webcam caster 1') === (n === 'Casters'); }), 'Valorant seulement dans Jeu, webcams seulement dans Casters');
  ok(await p.evaluate(() => window.S === undefined && prizmLoad().obs.on && prizmLoad().obs.game === 'Jeu' && prizmLoad().obs.screens === 'Casters'), 'la régie retient les noms des scènes');
  // noms choisis : case vide, deux fois le même, nom déjà pris par une source
  const K = await p.evaluate(() => { const j = obsCollection({ url: 'x', scenes: { game: 'Valorant', wait: 'Plateau', show: 'Plateau', screens: 'Cams', results: '' } }); return { o: j.scene_order.map(x => x.name).join(), n: j.sources.map(s => s.name), g: j.sources.find(s => s.name === 'Valorant' && s.id === 'scene').settings.items[0].name }; });
  ok(K.o === 'Valorant,Plateau,Cams' && new Set(K.n).size === K.n.length && K.g === 'Valorant (source)', 'noms personnalisés : case vide, doublon et nom déjà pris');
  const W = await p.evaluate(() => [1, 3].map(n => { const j = obsCollection({ url: 'x', scenes: { game: 'Jeu', wait: '', show: '', screens: 'Casters', results: '' }, cams: CAMS_DE[n] }); return j.sources.find(s => s.name === 'Casters').settings.items.slice(0, -1).map(i => [i.name.slice(-1), i.pos.x, i.pos.y, i.bounds.x].join()).join(' '); }));
  ok(W.join(' / ') === '1,480,312,960 / 1,80,372,560 2,680,372,560 3,1280,372,560', 'une ou trois webcams : une source par caster, à sa place ' + W.join(' / '));
  // installation d'avant (deux scènes) : inchangée jusqu'au nouveau fichier, puis complétée
  const L = await p.evaluate(() => { const m = o => prizmMerge(Object.assign(structuredClone(DEFAULT_STATE), { obs: o })), a = m({ on: true, game: 'Jeu', screens: 'Écrans' }), b = prizmMerge(JSON.parse(JSON.stringify(a)));
    return [['casters', 'veto', 'soon', 'winner', 'none'].map(x => obsSceneOf(b, x)).join(), b.obs.old, m({ on: false, game: '', screens: '' }).obs.wait]; });
  ok(L[0] === 'Écrans,Jeu,Jeu,Jeu,Jeu' && L[1] === true && L[2] === 'Attente', 'ancienne installation à deux scènes : continue comme avant ' + L);

  // 2. les cadres du fichier tombent sur les trous de l'écran Casters
  const q = await c.newPage(); q.on('pageerror', e => errs.push(e.message)); await q.setViewportSize({ width: 1920, height: 1080 });
  await q.addInitScript(() => { window.__sc = []; window.obsstudio = { getControlLevel: f => f(4), getScenes: f => f(['Jeu', 'Casters', 'Attente', 'Présentation']), getStatus: f => f({ streaming: true }), setCurrentScene: n => __sc.push([n, performance.now(), ![...document.querySelectorAll('.scr .bgx')].some(e => e.style.clipPath && !e.classList.contains('tz-hide')), !!ENGINE.stgTl && ENGINE.stgTl.time() >= STG.COVER - .06]) }; });
  await q.goto(BASE + 'overlay.html?room=' + room); await wait(1500);

  // 3. moment du changement : une fois l'image couverte à l'aller, tout de suite au retour
  const go = s => p.evaluate(s => window.go(s), s), n0 = await q.evaluate(() => __sc.length = 0);
  const sc = () => q.evaluate(() => __sc.map(x => x[0]).join()), clear = () => q.evaluate(() => { __sc.length = 0; });
  // sur une machine lente les animations durent plus longtemps : on attend la scène, puis la fin des animations, plutôt qu'un temps fixe
  const until = async (f, ms = 20000) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await wait(100); } };
  const pose = () => until(() => q.evaluate(() => [ENGINE.tl, ENGINE.stgTl].every(t => !t || t.progress() === 1))).then(() => wait(200));
  const arrive = async n => { await until(async () => await sc() !== ''); await pose(); return await sc() === n; };
  await go('casters'); await wait(400); ok(await q.evaluate(() => __sc.length) === n0, 'pas de changement de scène avant que l\'écran couvre l\'image');
  ok(await arrive('Casters'), 'puis passage sur la scène des casters');
  const al = await q.screenshot({ omitBackground: true, path: process.env.OUT ? process.env.OUT + '.png' : undefined });
  const holes = await q.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const k = document.createElement('canvas'); k.width = 1920; k.height = 1080; const g = k.getContext('2d'); g.drawImage(i, 0, 0); return [[520, 557], [1400, 557], [130, 342], [1790, 772], [100, 557], [960, 557]].map(([x, y]) => g.getImageData(x, y, 1, 1).data[3]); }, 'data:image/png;base64,' + al.toString('base64'));
  ok(holes[0] === 0 && holes[1] === 0 && holes[4] > 200 && holes[5] > 200, 'les trous des webcams sont aux mêmes endroits que dans le fichier ' + holes);
  // webcams seulement sur Casters. couvert : aucun trou de webcam ouvert, ou volet qui cache tout
  await clear(); await go('veto'); await wait(500); ok(await sc() === '', 'Casters → Veto : les webcams restent tant que leurs trous sont ouverts');
  ok(await arrive('Présentation') && await q.evaluate(() => __sc[0][2]), 'puis scène Présentation, trous refermés');
  await clear(); await go('rosters'); await wait(1500); await pose(); ok(await sc() === '', 'Veto → Compositions : même scène, rien ne change');
  await go('soon'); ok(await arrive('Attente'), 'Compositions → Attente : scène Attente');
  await clear(); await go('casters'); ok(await arrive('Casters') && await q.evaluate(() => __sc[0][2]), 'Attente → Casters : webcams montrées avant l\'ouverture des trous');
  await clear(); await go('pause'); ok(await arrive('Attente') && await q.evaluate(() => __sc[0][3]), 'Casters → Pause : masquées sous le volet');
  await clear(); await go('casters'); ok(await arrive('Casters') && await q.evaluate(() => __sc[0][3]), 'Pause → Casters : montrées sous le volet');
  await clear(); await go('none'); ok(await until(async () => await sc() === 'Jeu', 1000), 'retour au jeu : scène Jeu tout de suite');
  await wait(1500); await clear(); await go('scoreboard'); await wait(400); const s0 = await sc(); ok(s0 === '' && await arrive('Résultats'), 'jeu → Scoreboard : scène Résultats une fois l\'image couverte');
  await go('none'); await wait(1500); await clear(); await q.evaluate(() => new Promise(f => {   // annulé dès les premières images de la vague, quelle que soit la vitesse de la machine
    const to = s => { const n = JSON.parse(JSON.stringify(PRIZM.S)); n.screen = s; n.ts = Date.now() + Math.random(); PRIZM.apply(n); }; to('casters');
    const t = () => ENGINE.stgTl && ENGINE.stgTl.time() > 0 ? (to('none'), f()) : requestAnimationFrame(t); t(); }));
  await wait(1300); ok(!/Casters/.test(await sc()), 'Casters annulé aussitôt : webcams jamais montrées');

  ok(!errs.length, 'pas d\'erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

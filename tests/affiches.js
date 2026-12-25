/* Tests de la page Affiches dans Chromium (Playwright).
   Lancer depuis la racine du dépôt : python3 -m http.server 8765 & node tests/affiches.js */
'use strict';
const { chromium } = require('playwright'), fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8765/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const drawn = p => p.waitForFunction(() => document.body.dataset.drawn, null, { timeout: 30000 });
/* attend que l'affiche ait été redessinée après une action */
async function redraw(p, act) { const n = await p.evaluate(() => +document.body.dataset.drawn); await act(); await p.waitForFunction(n => +document.body.dataset.drawn > n, n, { timeout: 15000 }); await wait(150); }
const px = (p, x, y) => p.evaluate(([x, y]) => [...document.getElementById('cv').getContext('2d').getImageData(x, y, 1, 1).data], [x, y]);
const sum = p => p.evaluate(() => { const d = document.getElementById('cv').getContext('2d').getImageData(0, 0, document.getElementById('cv').width, document.getElementById('cv').height).data; let h = 0; for (let i = 0; i < d.length; i += 404) h = (Math.imul(h, 31) + d[i]) | 0; return h; });

(async () => {
  const b = await chromium.launch(), all = [];
  const page = async (o, seed, url) => {
    const c = await b.newContext(o || { viewport: { width: 1440, height: 900 } }); if (seed) await c.addInitScript(s => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; Object.keys(s).forEach(k => localStorage.setItem(k, JSON.stringify(s[k]))); } }, seed);
    const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); all.push(p); await p.goto(BASE + (url || 'affiches.html')); return p;
  };

  // deux logos inventés : un en couleur, un tout blanc
  const atelier = await b.newPage(), logo = c => atelier.evaluate(c => { const k = document.createElement('canvas'), x = k.getContext('2d'); k.width = k.height = 200; x.fillStyle = c; x.beginPath(); x.moveTo(100, 10); x.lineTo(190, 190); x.lineTo(10, 190); x.fill(); return k.toDataURL('image/png'); }, c);

  // 1. première visite : le match suivant de la régie, avec ses logos
  const cast = { teamA: { name: 'A' }, teamB: { name: 'B' }, next: { a: 'Vitality', b: 'ZETA', stage: 'Finale', date: '2026-12-26', time: '21:00', logoA: await logo('#ffd200'), logoB: await logo('#ffffff') }, brand: { event: 'PRIZM Cup' } };
  const p = await page(null, { 'prizm.post.v1': cast }); await drawn(p);
  ok(await p.evaluate(() => A.a.name === 'Vitality' && !!A.a.logo && A.info === 'PRIZM Cup, Finale' && afDate(A) === 'Samedi 26 décembre, 21:00'), 'le match suivant de la régie est repris');
  ok(await p.evaluate(async () => { const c = await afLogo(A.b.logo), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let m = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) m = Math.max(m, d[i]); return m < 40; }), 'un logo tout blanc passe en noir');
  ok(!(await p.evaluate(async () => { const c = await afLogo(A.a.logo), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let m = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) m = Math.max(m, d[i]); return m < 40; })), 'un logo en couleur ne change pas');
  ok(!(await p.isVisible('#share')), 'pas de bouton Partager sur ordinateur');

  // 2. couleur, agent, cadrage
  const c0 = await px(p, 60, 1050); await redraw(p, () => p.click('[data-c="#ee2f3c"]')); const c1 = await px(p, 60, 1050);
  ok(c0[2] > c0[0] + 60 && c1[0] > c1[2] + 60, `la peinture change de couleur (${c0} → ${c1})`);
  let h = await sum(p); await redraw(p, () => p.click('[data-a="Omen"]')); ok(h !== await sum(p), 'l\'agent change');
  h = await sum(p); const box = await p.locator('#cv').boundingBox();
  await redraw(p, async () => { await p.mouse.move(box.x + 200, box.y + 300); await p.mouse.down(); await p.mouse.move(box.x + 260, box.y + 330, { steps: 4 }); await p.mouse.up(); });
  ok(h !== await sum(p) && await p.evaluate(() => A.frames.omen.dx > 60), 'l\'agent se déplace à la souris');
  await p.reload(); await drawn(p);
  ok(await p.evaluate(() => A.agent === 'Omen' && A.color === '#ee2f3c' && A.frames.omen.dx > 60), 'tout est retrouvé après rechargement');
  await redraw(p, () => p.click('#reset')); ok(await p.evaluate(() => A.frames.omen.dx === 0), 'retour au cadrage d\'origine');

  // 3. export
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#dl')]), f = fs.readFileSync(await d.path());
  ok(d.suggestedFilename() === 'match-day-vitality-zeta-2026-12-26.png' && f.readUInt32BE(16) === 1080 && f.readUInt32BE(20) === 1920, `PNG 1080×1920 : ${d.suggestedFilename()}`);

  // 3 bis. victoire et défaite, avec le résultat de la régie vu du bon côté
  const fini = Object.assign({}, cast, { teamA: { name: 'Alpha', tag: 'ALP' }, teamB: { name: 'Bravo', tag: 'BRV' }, series: { format: 3 }, maps: [{ name: 'Haven', a: 13, b: 9 }, { name: 'Lotus', a: 11, b: 13 }, { name: 'Bind', a: 13, b: 7 }] });
  const v = await page(null, { 'prizm.post.v1': fini }, 'affiches.html?de=resultat'); await drawn(v);
  ok(await v.evaluate(() => A.kind === 'victory' && A.a.name === 'ALP' && A.sa === 2 && A.sb === 1 && A.maps === 'Haven 13-9, Lotus 11-13, Bind 13-7'), 'victoire : score et maps repris de la régie');
  ok(await v.isVisible('[data-n="sa"]') && !(await v.isVisible('[data-k="date"]')), 'victoire : le score remplace la date');
  h = await sum(v); await redraw(v, () => v.click('[data-kind="defeat"]')); ok(h !== await sum(v), 'l\'affiche de défaite est différente');
  await redraw(v, () => v.click('[data-from="cur"]'));
  ok(await v.evaluate(() => A.a.name === 'BRV' && A.sa === 1 && A.sb === 2 && A.maps === 'Haven 9-13, Lotus 13-11, Bind 7-13'), 'défaite : vue du perdant');
  h = await sum(v); await redraw(v, () => v.fill('[data-n="sa"]', '0')); ok(h !== await sum(v), 'le score se modifie à la main');
  const [dv] = await Promise.all([v.waitForEvent('download'), v.click('#dl')]); ok(dv.suggestedFilename() === 'defeat-brv-alp.png', 'nom du fichier : ' + dv.suggestedFilename());
  await redraw(v, () => v.click('[data-kind="match"]')); ok(await v.isVisible('[data-k="date"]') && !(await v.isVisible('[data-n="sa"]')), 'retour au jour de match');

  // 3 ter. MVP, line-up, programme du jour, et les quatre formats
  const J = (n, x) => n.map((name, i) => ({ name, agent: x[i], k: 20 - i, d: 12, a: 5, acs: 290 - i * 20 }));
  const jeu = Object.assign({}, fini, { players: { A: J(['Kyzen', 'Vaporeon', 'Mira', 'Tolk', 'Ash'], ['Neon', 'Omen', 'Sova', 'Raze', 'Killjoy']), B: J(['b1', 'b2', 'b3', 'b4', 'b5'], ['Jett', 'Sage', 'Viper', 'Fade', 'Breach']) } });
  const connue = [{ name: 'Gamma', tag: 'GAM', logo: cast.next.logoA, color: '#ffffff', at: 1, players: J(['g1', 'g2', 'g3', 'g4', 'g5'], ['Cypher', 'Iso', 'Skye', 'Yoru', 'Vyse']) }];
  const w = await page(null, { 'prizm.post.v1': jeu, 'prizm.equipes.v1': connue }, 'affiches.html?de=mvp'); await drawn(w);
  ok(await w.evaluate(() => A.kind === 'mvp' && A.mvp.name === 'Kyzen' && A.mvp.acs === 290 && A.mvp.k === 20 && A.agent === 'Neon' && A.a.name === 'ALP') && !(await w.isVisible('[data-t="b"]')), 'MVP repris de la régie, une seule équipe demandée');
  h = await sum(w); await redraw(w, () => w.fill('[data-m="acs"]', '301')); ok(h !== await sum(w), 'les stats du MVP se modifient');
  for (const [k, l, H, fin] of [['p45', 1080, 1350, '-4x5'], ['carre', 1080, 1080, '-carre'], ['large', 1920, 1080, '-16x9']]) {
    await redraw(w, () => w.click(`[data-fmt="${k}"]`)); const [x] = await Promise.all([w.waitForEvent('download'), w.click('#dl')]), g = fs.readFileSync(await x.path());
    ok(x.suggestedFilename() === `mvp-kyzen${fin}.png` && g.readUInt32BE(16) === l && g.readUInt32BE(20) === H, `format ${l}×${H} : ${x.suggestedFilename()}`);
  }
  ok(await w.evaluate(() => { const r = document.getElementById('fr').getBoundingClientRect(); return Math.abs(r.width / r.height - 16 / 9) < .02; }), 'l\'aperçu prend la forme du format');
  const cadre = await w.locator('#cv').boundingBox(), dx = await w.evaluate(() => afFrame(A).x);
  await redraw(w, async () => { await w.mouse.move(cadre.x + 300, cadre.y + 100); await w.mouse.down(); await w.mouse.move(cadre.x + 340, cadre.y + 100, { steps: 4 }); await w.mouse.up(); });
  ok(Math.abs((await w.evaluate(() => afFrame(A).x) - dx) * cadre.width / 1920 - 40) < 2, 'l\'agent suit la souris aussi en 16:9'); await redraw(w, () => w.click('#reset'));
  await redraw(w, () => w.click('[data-kind="lineup"]')); ok(!(await w.isVisible('#agents')), 'line-up : pas d\'agent principal à choisir');
  await redraw(w, () => w.selectOption('#eq', { label: 'Gamma' })); ok(await w.evaluate(() => A.a.name === 'GAM' && !!A.a.logo && A.five.map(p => p.agent).join() === 'Cypher,Iso,Skye,Yoru,Vyse'), 'line-up : une équipe enregistrée est reprise');
  h = await sum(w); await redraw(w, () => w.selectOption('[data-g="2"]', 'Sage')); ok(h !== await sum(w) && await w.evaluate(() => A.five[2].agent === 'Sage'), 'line-up : l\'agent d\'un joueur change');
  await redraw(w, () => w.click('[data-kind="schedule"]')); ok(await w.evaluate(() => A.prog.length === 1 && A.prog[0].a.name === 'Vitality' && !!A.prog[0].a.logo && A.date === '2026-12-26' && A.info === 'PRIZM Cup'), 'programme : commence par le match suivant de la régie');
  h = await sum(w); await redraw(w, () => w.click('#add')); await redraw(w, () => w.fill('[data-w="1a"]', 'gamma')); ok(h !== await sum(w) && await w.evaluate(() => !!A.prog[1].a.logo), 'programme : une équipe connue apporte son logo');
  for (let i = 0; i < 4; i++) await redraw(w, () => w.click('#add')); ok(await w.isDisabled('#add') && await w.isDisabled('#addNext'), 'programme : six matchs au plus');
  await redraw(w, () => w.click('[data-rm="5"]')); ok(await w.evaluate(() => A.prog.length === 5) && await w.isEnabled('#add'), 'programme : un match se retire');
  await w.reload(); await drawn(w); ok(await w.evaluate(() => A.kind === 'schedule' && A.fmt === 'large' && A.prog.length === 5 && A.five[2].agent === 'Sage'), 'tout est retrouvé après rechargement');
  await w.goto(BASE + 'affiches.html?de=equipeB'); await drawn(w); ok(await w.evaluate(() => A.kind === 'lineup' && A.a.name === 'BRV' && A.five[0].name === 'b1'), 'lien « Faire l\'affiche de l\'équipe »');

  // 4. lien depuis la régie, données douteuses
  const q = await page(null, { 'prizm.post.v1': cast, 'prizm.affiche.v1': { a: { name: '<img src=x onerror=alert(1)>', logo: 'javascript:alert(1)' }, agent: 'Inconnu', color: 'red', frames: { jett: { z: 9999 } }, kind: 'constructor', fmt: 'toString', prog: [null, { a: { name: '<b>x', logo: 'javascript:1' } }], five: [{ agent: 'Zzz' }], mvp: 4 } });
  await drawn(q); ok(await q.evaluate(() => A.a.logo === '' && A.agent === 'Waylay' && A.color === AF_BLUE && A.frames.jett.z === 160 && A.kind === 'match' && A.fmt === 'story' && A.prog[1].a.logo === '' && A.five[0].agent === 'Jett' && A.mvp.name === '' && !document.querySelector('#teams img[src="x"]')), 'une sauvegarde abîmée est nettoyée');
  await q.goto(BASE + 'affiches.html?de=suivant'); await drawn(q); ok(await q.evaluate(() => A.a.name === 'Vitality' && !location.search), 'lien « Faire l\'affiche de ce match »');

  // 5. image de l'agent injoignable : message clair, l'affiche reste téléchargeable
  const c5 = await b.newContext(), r = await c5.newPage(); r.errs = []; r.on('pageerror', e => r.errs.push(e.message)); all.push(r);
  await r.route('**/media.valorant-api.com/**', x => x.abort()); await r.route('**/assets/agents/*', x => x.abort()); await r.goto(BASE + 'affiches.html'); await drawn(r);
  ok(/agent n'a pas pu être chargée/.test(await r.textContent('#st')) && await r.isEnabled('#dl'), 'agent injoignable : message clair');

  // 6. téléphone
  const m = await page({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }); await drawn(m);
  ok(await m.evaluate(() => document.documentElement.scrollWidth <= 360), 'pas de débordement sur téléphone');
  await m.evaluate(() => document.querySelector('#fy').scrollIntoView({ block: 'end' })); await wait(200);
  ok(await m.evaluate(() => { const r = document.getElementById('cv').getBoundingClientRect(); return r.top >= 0 && r.bottom < innerHeight * .65; }), 'l\'affiche reste visible pendant les réglages');

  for (const k of ['lineup', 'schedule', 'mvp']) { await redraw(m, () => m.click(`[data-kind="${k}"]`)); ok(await m.evaluate(() => document.documentElement.scrollWidth <= 360), `téléphone, ${k} : pas de débordement`); }

  all.forEach(x => ok(!x.errs.length, 'pas d\'erreur JS' + (x.errs.length ? ' : ' + x.errs.join(' | ') : '')));
  await b.close(); console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

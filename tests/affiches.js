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
const sum = p => p.evaluate(() => { const d = document.getElementById('cv').getContext('2d').getImageData(0, 0, 1080, 1920).data; let h = 0; for (let i = 0; i < d.length; i += 404) h = (Math.imul(h, 31) + d[i]) | 0; return h; });
const png = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');

(async () => {
  const b = await chromium.launch(), all = [];
  const page = async (o, seed, url) => {
    const c = await b.newContext(o || { viewport: { width: 1440, height: 900 } }); if (seed) await c.addInitScript(s => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; Object.keys(s).forEach(k => localStorage.setItem(k, JSON.stringify(s[k]))); } }, seed);
    const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); all.push(p); await p.goto(BASE + (url || 'affiches.html')); return p;
  };

  // 1. première visite : le match suivant de la régie, avec ses logos
  const cast = { teamA: { name: 'A' }, teamB: { name: 'B' }, next: { a: 'Vitality', b: 'ZETA', stage: 'Finale', date: '2026-12-26', time: '21:00', logoA: png('assets/teams/vit.png'), logoB: png('assets/teams/zeta.png') }, brand: { event: 'PRIZM Cup' } };
  const p = await page(null, { 'prizm.post.v1': cast }); await drawn(p);
  ok(await p.evaluate(() => A.a.name === 'Vitality' && !!A.a.logo && A.info === 'PRIZM Cup, Finale' && afDate(A) === 'Samedi 26 décembre, 21:00'), 'le match suivant de la régie est repris');
  ok(await p.evaluate(async () => { const c = await afLogo(A.b.logo), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let m = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) m = Math.max(m, d[i]); return m < 40; }), 'un logo tout blanc passe en noir');
  ok(!(await p.evaluate(async () => { const c = await afLogo(A.a.logo), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let m = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) m = Math.max(m, d[i]); return m < 40; })), 'un logo en couleur ne change pas');
  ok(!(await p.isVisible('#share')), 'pas de bouton Partager sur ordinateur');

  // 1 bis. style : papier par défaut, cristal au choix, gardé après rechargement
  { const h = await sum(p); ok(await p.evaluate(() => A.style === 'papier'), 'style Papier par défaut');
    await redraw(p, () => p.click('[data-st="cristal"]')); const k = await sum(p); ok(h !== k, 'le style Cristal change l\'affiche');
    await p.reload(); await drawn(p); ok(await p.evaluate(() => A.style === 'cristal' && document.querySelector('[data-st=cristal]').classList.contains('on')), 'le style est gardé après rechargement');
    await redraw(p, () => p.click('[data-st="papier"]')); ok(h === await sum(p), 'retour au papier : la même affiche'); }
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

  // 4. lien depuis la régie, données douteuses
  const q = await page(null, { 'prizm.post.v1': cast, 'prizm.affiche.v1': { a: { name: '<img src=x onerror=alert(1)>', logo: 'javascript:alert(1)' }, agent: 'Inconnu', color: 'red', frames: { jett: { z: 9999 } } } });
  await drawn(q); ok(await q.evaluate(() => A.a.logo === '' && A.agent === 'Waylay' && A.color === AF_BLUE && A.frames.jett.z === 160 && !document.querySelector('#teams img[src="x"]')), 'une sauvegarde abîmée est nettoyée');
  await q.goto(BASE + 'affiches.html?de=suivant'); await drawn(q); ok(await q.evaluate(() => A.a.name === 'Vitality' && !location.search), 'lien « Faire l\'affiche de ce match »');

  // 5. image de l'agent injoignable : message clair, l'affiche reste téléchargeable
  const c5 = await b.newContext(), r = await c5.newPage(); r.errs = []; r.on('pageerror', e => r.errs.push(e.message)); all.push(r);
  await r.route('**/media.valorant-api.com/**', x => x.abort()); await r.goto(BASE + 'affiches.html'); await drawn(r);
  ok(/agent n'a pas pu être chargée/.test(await r.textContent('#st')) && await r.isEnabled('#dl'), 'agent injoignable : message clair');

  // 6. téléphone
  const m = await page({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }); await drawn(m);
  ok(await m.evaluate(() => document.documentElement.scrollWidth <= 360), 'pas de débordement sur téléphone');
  await m.evaluate(() => document.querySelector('#fy').scrollIntoView({ block: 'end' })); await wait(200);
  ok(await m.evaluate(() => { const r = document.getElementById('cv').getBoundingClientRect(); return r.top >= 0 && r.bottom < innerHeight * .65; }), 'l\'affiche reste visible pendant les réglages');

  all.forEach(x => ok(!x.errs.length, 'pas d\'erreur JS' + (x.errs.length ? ' : ' + x.errs.join(' | ') : '')));
  await b.close(); console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

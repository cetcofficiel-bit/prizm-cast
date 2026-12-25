/* Page Aperçu : une vidéo de match y est lue comme dans OBS, par la même boucle. Seule la source d'image change.
   La preuve : la même vidéo passe par le faux OBS, puis par l'Aperçu ; on compare tout ce que l'overlay montre et tous les sons, dans l'ordre, avec l'instant de la vidéo où l'image a été prise.
   node tests/lecture-apercu.js [nom d'un cas…] */
'use strict';
const { joue } = require('./faux-obs.js');
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1], sec = x => x.toFixed(2).replace('.', ',') + ' s';
/* un match réglé dans la régie : les mêmes données pour les deux */
const REGIE = { ts: 1000, screen: 'none', brand: { event: 'COUPE', stage: 'FINALE', lang: 'fr', sound: true, soundJeu: true }, series: { format: 3 }, map: { num: 1 }, jeu: { on: true },
  teamA: { name: 'ALPHA', tag: 'ALP', color: '#22cc88' }, teamB: { name: 'BRAVO', tag: 'BRV', color: '#ff8800' },
  maps: ['Lotus', 'Bind', 'Haven', '', ''].map(n => ({ name: n, a: 0, b: 0, pick: '', h1a: '', h1b: '', atk: '', pa: '', pb: '' })),
  players: { A: [['Ana', 'Jett'], ['Bob', 'Omen'], ['Cid', 'Sova'], ['Dan', 'Cypher'], ['Eve', 'Raze']].map(([name, agent]) => ({ name, agent })), B: [['Vic', 'Neon'], ['Wes', 'Viper'], ['Xan', 'Fade'], ['Yan', 'Sage'], ['Zoe', 'Yoru']].map(([name, agent]) => ({ name, agent })) } };

/* le match filmé : fin du round 12 (blessé, spike posé, éliminations), 12-0, changement de côté, balle de map, la barre qui disparaît 2,5 s, le spike qui passe d'un joueur à l'autre, un joueur seul contre cinq qui le pose, round perdu.
   Tout se passe au milieu d'une seconde du chrono, comme n'importe quand dans un vrai match */
const MORTS = { 1: [[5.5, 7], [11.5, 5], [12.5, 6], [13.5, 8], [14.5, 9]], 2: [[33.5, 1], [35.5, 2], [35.5, 3], [37.5, 4], [40.5, 0]] };
const match = T => t => {
  const un = t < 19, ch = Math.floor(t), morts = un ? MORTS[1] : MORTS[2], hp = un && t > 7.5 && t < 19 ? .4 : 1, spike = un ? t > 9.5 : t > 39.5;
  return { atk: un ? 'r' : 'l', score: un ? [t < 15.5 ? 11 : 12, 0] : [12, t < 41.5 ? 0 : 1], time: un ? 60 - ch : t < 26 ? 45 - ch : 126 - ch, spike, on: un ? (t < 4.5 ? 0 : 2) : 0, vide: t > 28.5 && t < 31,
    p: T.joueurs(i => ({ dead: morts.some(([a, k]) => k === i && t > a), hp: i === 1 && un ? hp : 1, spike: !spike && i === (un ? 9 : t < 34.5 ? 4 : 0) })) };
};

/* ce que l'overlay fait, image par image : chaque changement affiché, avec ou sans animation, et chaque son */
const TEMOIN = () => {
  window.journal = []; window.poses = []; let avant = null;
  const note = x => journal.push({ k: recus.length, w: performance.now(), x }), cib = window.createImageBitmap;
  window.heures = []; window.createImageBitmap = async (e, ...a) => { const t = performance.now(), b = await cib.call(window, e, ...a); if (e instanceof HTMLVideoElement) { poses.push(numero(b)); heures.push(t); } return b; };   // numéro et heure de chaque image prise par l'Aperçu
  addEventListener('DOMContentLoaded', () => {
    const set = HUD.set, show = HUD.show, bruit = window.sfx;
    HUD.show = (on, ...a) => { note(on ? 'overlay affiché' : 'overlay retiré'); return show(on, ...a); };
    window.sfx = (k, o) => { if (son(o && o.jeu)) note('son ' + k); return bruit(k, o); };
    HUD.set = (d, still) => {
      const p = avant, s = still ? ' (sans animation)' : '', nom = q => q.name || q.agent, dit = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) note(b + s); }; avant = JSON.parse(JSON.stringify(d)); set(d, still);
      const txt = q => (document.querySelector('.jx-mid ' + q) || {}).textContent; dit(p && p.txt, avant.txt = txt('.rd'));
      const vu = (n, f) => { const b = f(d); if (!p || JSON.stringify(f(p)) !== JSON.stringify(b)) note(`${n} ${JSON.stringify(b)}${s}`); };
      vu('score', d => d.score); vu('attaque', d => d.atk); vu('côté', d => d.cote); vu('achats', d => d.achat); vu('spike posé', d => d.spike); vu('événement', d => d.event);
      for (const k of ['A', 'B']) for (let i = 0; i < 5; i++) { const n = nom(d.players[k][i]); vu(n + ' mort', d => d.players[k][i].dead); vu(n + ' vie', d => Math.round(d.players[k][i].hp * 20) / 20); vu(n + ' spike', d => d.players[k][i].spike); vu(n + ' observé', d => d.players[k][i].on); vu(n + ' agent', d => d.players[k][i].agent); }
    };
  });
};
const LANCE = N => `${N} localStorage.setItem('prizm.paired.BANC01', '1'); if (!localStorage.getItem('prizm.post.v1')) localStorage.setItem('prizm.post.v1', ${JSON.stringify(JSON.stringify(REGIE))}); (${TEMOIN})()`;
/* le journal, chaque ligne avec l'instant de la vidéo de l'image qui l'a causée : la k-ième lecture vient de la k-ième image donnée */
const journal = async (p, poses) => (await p.evaluate(() => journal)).filter(l => l.k > 0).map(l => ({ t: poses[l.k - 1] / 30, k: l.k, x: l.x }));

/* 1. le faux OBS joue la vidéo dans sa source « Valorant » ; chaque capture demandée prend l'image du moment, en 1280×720, JPEG 92 */
async function parOBS(T, delai, duree) {
  const src = await T.page('vide.html', { width: 1280, height: 720 }), poses = [], heures = [];
  await src.addScriptTag({ content: T.NUMERO }); await src.evaluate(async () => {
    const v = window.v = document.createElement('video'), c = document.createElement('canvas'), z = c.getContext('2d'); c.width = 1280; c.height = 720; v.muted = true; v.src = URL.createObjectURL(await (await fetch('film.webm')).blob()); document.body.append(v);
    await new Promise(r => { v.onloadeddata = r; }); window.prise = () => { z.drawImage(v, 0, 0, 1280, 720); return [c.toDataURL('image/jpeg', .92), numero(c)]; };
  });
  let part = false; T.obs.delai = delai; T.obs.image = async () => { if (!part) return ''; const h = T.now(), [im, t] = await src.evaluate(() => prise()).catch(() => ['', 0]); if (im) { poses.push(t); heures.push(h); } return im; };
  const p = await T.page(`overlay.html?room=BANC01#obs=essai&port=${T.port}`, { width: 1920, height: 1080 }, LANCE(T.NUMERO)); await p.waitForFunction(() => window.ready); await T.attend(() => T.obs.prises.length > 1);
  part = true; await src.evaluate(() => v.play()); await src.waitForFunction(d => v.currentTime > d, duree, { timeout: (duree + 15) * 1000 }); await T.wait(300);
  const n = await p.evaluate(() => recus.length), j = await journal(p, poses), fin = await photo(p); await p.close(); await src.close(); return { j, n, poses, heures, fin };
}
/* 2. la page Aperçu ouvre la même vidéo */
const apercu = async (T, regie = true) => { const p = await T.page('overlay.html?preview=1&screen=none', { width: 1920, height: 1300 }, regie ? LANCE(T.NUMERO) : `${T.NUMERO} (${TEMOIN})()`); await p.waitForFunction(() => window.ready); return p; };
const ouvre = (T, p) => p.setInputFiles('#ctlFile', { name: 'match.webm', mimeType: 'video/webm', buffer: T.film });
const jusque = (p, t, plus = 20) => p.waitForFunction(t => { const v = document.querySelector('#fond video'); return v && !v.seeking && v.currentTime >= t; }, t, { timeout: (t + plus) * 1000, polling: 30 });
async function parApercu(T, delai, duree) {
  const p = await apercu(T); await ouvre(T, p); if (delai !== 60 && await p.$("#ctlRep")) await p.click(`#ctl [data-d="${delai}"]`); await jusque(p, duree); await T.wait(300);
  const { n, poses, heures } = await p.evaluate(() => ({ n: recus.length, poses, heures })), j = await journal(p, poses), fin = await photo(p); await p.close(); return { j, n, poses, heures, fin };
}
/* l'overlay seul, sans la vidéo ni le chrono, à l'arrêt : textes, et image au pixel près */
async function photo(p) {
  const texte = await p.evaluate(() => { document.head.insertAdjacentHTML('beforeend', '<style>#ctl,#stage::after{display:none!important}#fond,.jx-mid .tm,#pair{visibility:hidden!important}body,#stage{background:#456!important;transform:none!important}</style>'); return document.getElementById('jeu').textContent.replace(/\d:\d\d/g, '').replace(/\s+/g, ' '); });
  await p.waitForTimeout(700); return { texte, image: await p.screenshot({ clip: { x: 0, y: 0, width: 1920, height: 1080 } }) };
}
const pareilles = (T, p, a, b) => p.evaluate(async L => {
  const [x, y] = await Promise.all(L.map(async u => { const b = await createImageBitmap(await (await fetch('data:image/png;base64,' + u)).blob()), c = new OffscreenCanvas(b.width, b.height), z = c.getContext('2d'); z.drawImage(b, 0, 0); return z.getImageData(0, 0, b.width, b.height); }));
  if (x.width !== y.width || x.height !== y.height) return -1; let n = 0; for (let i = 0; i < x.data.length; i += 4) if (Math.abs(x.data[i] - y.data[i]) + Math.abs(x.data[i + 1] - y.data[i + 1]) + Math.abs(x.data[i + 2] - y.data[i + 2]) > 24) n++; return n;
}, [a, b].map(x => x.toString('base64')));

async function compare(T, delai, duree) {
  await T.video(duree + 4, match(T)); const a = await parOBS(T, delai, duree), b = await parApercu(T, delai, duree), DEBUT = 5, net = L => L.filter(l => l.t > DEBUT), A = net(a.j), B = net(b.j);
  const lignes = L => L.map(l => l.x), i = lignes(A).findIndex((x, n) => x !== (B[n] || {}).x), pareil = i < 0 && A.length === B.length;
  T.ok(pareil && A.length > 20, `${A.length} changements et sons, les mêmes dans le même ordre` + (pareil ? '' : ` : OBS « ${(A[i < 0 ? B.length : i] || {}).x} », Aperçu « ${(B[i < 0 ? A.length : i] || {}).x} » (${sec((A[i] || B[i] || { t: 0 }).t)})`));
  /* ce qui part d'un minuteur (le son de la balle de map, 6 s après le changement de côté ; l'affiche qui s'en va) : on compare le temps passé depuis l'affiche. Tout le reste : l'instant de la vidéo */
  const cause = (L, n) => /^(son balle-de-match|événement null)/.test(L[n].x) ? (L.slice(0, n).filter(l => /^événement \{/.test(l.x)).pop() || { t: 0 }).t : 0;
  // période : le plus long écart entre deux images lues à la suite, juste avant ce changement, d'un côté ou de l'autre. Les numéros d'images donnent des temps à 33 ms près
  const pas = (P, k) => Math.max(...[1, 2, 3, 4, 5, 6, 7, 8].map(j => P[k - j] - P[k - j - 1]).filter(x => x >= 0)), E = pareil ? A.map((l, n) => ({ x: l.x, t: l.t, e: Math.abs(Math.round((l.t - cause(A, n) - B[n].t + cause(B, n)) * 30)), p: Math.max(pas(a.poses, l.k), pas(b.poses, B[n].k)) })) : [], trop = E.filter(x => x.e > x.p);
  if (process.env.DETAIL) for (const x of E) console.log(sec(x.t), x.x, Math.round(x.e / .03), 'sur', Math.round(x.p / .03));
  const per = P => med(P.heures.slice(60).map((x, i) => x - P.heures[59 + i]));
  T.ok(E.length && !trop.length, `écart entre les deux : ${Math.round(med(E.map(x => x.e)) / .03)} ms au milieu, ${Math.round(Math.max(...E.map(x => x.e)) / .03)} ms au plus ; période de lecture : ${Math.round(per(a))} ms par OBS, ${Math.round(per(b))} ms dans l'Aperçu` + (trop.length ? ` ; trop loin : ${trop.map(x => `${x.x} (${sec(x.t)}, ${Math.round(x.e / .03)} ms pour ${Math.round(x.p / .03)})`).join(', ')}` : ''));
  // la même boucle : même rythme, même relecture immédiate après une image qui change (la plus rapide : un PC chargé ralentit, il n'accélère jamais), même nombre d'images avant d'y croire
  const M = [...MORTS[1], ...MORTS[2]].map(x => x[0]).filter((x, i, L) => x < duree - 1 && L.indexOf(x) === i), vues = P => M.map(t => { const k = P.poses.findIndex(n => n > t * 30 + .01), l = P.j.find(l => / mort true/.test(l.x) && l.t > t && l.t < t + 1); return { relu: Math.round(P.heures[k + 1] - P.heures[k]), images: l ? l.k - k : 0 }; }), va = vues(a), vb = vues(b), ra = Math.min(...va.map(x => x.relu)), rb = Math.min(...vb.map(x => x.relu)), n1 = va.map(x => x.images).join(), n2 = vb.map(x => x.images).join();
  T.ok(Math.abs(per(a) / per(b) - 1) < .15, `même rythme (${(1000 / per(a)).toFixed(1)} et ${(1000 / per(b)).toFixed(1)} lectures par seconde)`); T.ok(Math.abs(ra - rb) < 40 && (delai > 100 || rb < per(b) - 10), `même relecture immédiate quand un joueur meurt : après ${ra} et ${rb} ms`); T.ok(n1 === n2 && !/0/.test(n1), `même nombre d'images pour confirmer chaque élimination : ${n1} et ${n2}`);
  T.ok(a.fin.texte === b.fin.texte && a.fin.texte.includes('Ana'), 'mêmes textes à la fin' + (a.fin.texte === b.fin.texte ? '' : ` : « ${a.fin.texte} » et « ${b.fin.texte} »`));
  const q = await T.page('vide.html', { width: 100, height: 100 }), n = await pareilles(T, q, a.fin.image, b.fin.image); if (process.env.PHOTO) for (const [k, x] of [['obs', a], ['apercu', b]]) require('fs').writeFileSync(`${process.env.PHOTO}_${delai}_${k}.png`, x.fin.image); T.ok(n === 0, `même image de l'overlay à la fin, au pixel près : équipes, joueurs, couleurs (${n} pixels différents)`);
}
/* ce que le journal a noté depuis la ligne n ; un « faux événement » : une affiche, un son autre que l'entrée de l'overlay, ou un changement animé (le camp, simple mot sous le nom de l'équipe, met une demi-seconde à se confirmer : ce n'en est pas un) */
const depuis = (p, n) => p.evaluate(n => journal.slice(n).map(l => l.x), n), ligne = p => p.evaluate(() => journal.length), faux = L => L.filter(x => /^événement \{/.test(x) || /^son /.test(x) && x !== 'son jeu-entree' || !/^(son|overlay|événement|attaque)/.test(x) && !/sans animation/.test(x));
const texte = (p, q) => p.evaluate(q => (document.querySelector(q) || {}).textContent, q), affiche = p => p.waitForFunction(() => Auto.shown, null, { timeout: 15000 }).then(() => true, () => false);
const score = p => p.evaluate(() => [...document.querySelectorAll('.jx-sc')].map(e => e.textContent.trim()).join('-')), saute = (p, t) => p.evaluate(t => { document.querySelector('#fond video').currentTime = t; }, t);
/* saute à la seconde t, attend que l'overlay soit revenu et ait fini de s'installer */
const arrive = async (T, p, t) => { const n = await ligne(p); await saute(p, t); await p.waitForFunction(n => journal.slice(n).some(l => l.x === 'overlay affiché'), n, { timeout: 15000 }).catch(() => {}); await T.wait(1000); return depuis(p, n); };

joue({
  // chaque comparaison finit quand plus aucune affiche ne bouge : l'image finale peut être comparée au pixel près
  async ms60(T) { await compare(T, 60, 49); },
  async ms25(T) { await compare(T, 25, 32.5); },
  async ms130(T) { await compare(T, 130, 32.5); },
  async pause(T) {
    await T.video(46, match(T)); const p = await apercu(T); await ouvre(T, p); T.ok(await affiche(p) && await score(p) === '11-0', 'vidéo ouverte : overlay affiché, 11-0');
    await jusque(p, 8.3); await p.click('#ctlPlay'); await T.wait(400); let n = await ligne(p); const c = await texte(p, '.jx-mid .tm'); await T.wait(5000);
    T.ok(!(await depuis(p, n)).length && await p.evaluate(() => Auto.shown) && await texte(p, '.jx-mid .tm') === c, `pause de 5 s : rien ne bouge, le chrono reste à ${c}`);
    await p.click('#ctlPlay'); await T.wait(700); const e = await p.evaluate(() => { const [m, s] = document.querySelector('.jx-mid .tm').textContent.split(':'); return +m * 60 + +s - (60 - Math.floor(document.querySelector('#fond video').currentTime)); }); T.ok(!faux(await depuis(p, n)).length && Math.abs(e) <= 1, 'reprise : pas de faux événement, le chrono suit la vidéo');
    T.ok(await p.waitForFunction(n => journal.slice(n).some(l => l.x === 'événement {"kind":"spike"}'), n, { timeout: 8000 }).then(() => true, () => false), 'la vidéo reprend : le spike posé est annoncé');
    let L = await arrive(T, p, 20); T.ok(!faux(L).length && L.includes('overlay retiré') && L.includes('overlay affiché') && await score(p) === '12-0', 'avance de 10 s, par-dessus un round gagné et un changement de côté : le nouvel état, sans faux événement' + (faux(L).length ? ' : ' + faux(L).join(', ') : ''));
    L = await arrive(T, p, 9.7); T.ok(!faux(L).length && await score(p) === '11-0' && await p.evaluate(() => Auto.suivi.T.planted), 'retour en arrière, spike déjà posé : pas de « spike posé », pas de score qui tombe' + (faux(L).length ? ' : ' + faux(L).join(', ') : ''));
    await arrive(T, p, 13.6); L = await arrive(T, p, 16.6); T.ok(!faux(L).length && await score(p) === '12-0', 'petit saut de 2 s par-dessus la fin du round : pas de « round gagné »' + (faux(L).length ? ' : ' + faux(L).join(', ') : ''));
    await p.evaluate(() => document.querySelector('#fond video').pause()); L = await arrive(T, p, 39); T.ok(!faux(L).length && await score(p) === '12-0' && await p.evaluate(() => Auto.suivi.T.slots.filter(s => !s.alive).length === 4), 'saut pendant la pause, vers un joueur seul contre cinq : l\'image est lue, sans affiche « 1 contre 5 »' + (faux(L).length ? ' : ' + faux(L).join(', ') : ''));
    n = await ligne(p); await T.wait(4500); T.ok(!(await depuis(p, n)).length && await p.evaluate(() => Auto.shown), 'toujours en pause : plus rien ne bouge');
    await saute(p, 44.5); await p.evaluate(() => document.querySelector('#fond video').play()); await T.wait(700); n = await ligne(p); await p.waitForFunction(() => document.querySelector('#fond video').currentTime < 5, null, { timeout: 9000 }); await affiche(p); await T.wait(1500); L = await depuis(p, n);
    T.ok(!faux(L).length && await score(p) === '11-0', 'la vidéo reboucle : elle repart à 11-0, sans faux événement' + (faux(L).length ? ' : ' + faux(L).join(', ') : ''));
  },
  async coupures(T) {
    await T.video(30, t => ({ time: 60 - Math.floor(t) })); const p = await apercu(T); await ouvre(T, p); await affiche(p); await T.wait(1500);
    const coupe = (f, ms) => p.evaluate(([f, ms]) => { const vrai = window.createImageBitmap, t = performance.now(); window.createImageBitmap = (e, ...a) => !(e instanceof HTMLVideoElement) || performance.now() - t > ms ? vrai(e, ...a) : f === 'refus' ? Promise.reject(Error('essai')) : new Promise(() => {}); return performance.timeOrigin + t; }, [f, ms]);
    const chrono = async () => { const [m, s] = (await texte(p, '.jx-mid .tm')).split(':'); return +m * 60 + +s; };
    let c = await chrono(), t = await coupe('refus', 5000); await T.wait(4000); const d = c - await chrono();
    T.ok(await p.evaluate(() => Auto.shown) && d >= 3 && d <= 5, `plus d'image pendant 4 s : l'overlay garde la dernière et son chrono continue (${d} s de moins)`); T.ok(/ne donne plus d'image/.test(await texte(p, '#ctlCad')) && await p.evaluate(() => autres.some(m => m.st === 'vide')), 'la page le dit, avec le même état que pour OBS');
    let v = await T.reprise(p, t + 5000, 6000); T.ok(v !== null && v < 2500, `l'image revient : lecture reprise toute seule en ${v} ms`);
    await T.wait(1500); t = await coupe('silence', 200); v = await T.reprise(p, t + 250, 6000); T.ok(v !== null && v < 2300, `une image perdue : redemandée, comme à OBS (${v} ms)`);
    await T.wait(1000); const n = await p.evaluate(() => { workers = 1; const m = leWorker.postMessage; leWorker.postMessage = () => {}; leWorker.terminate(); return recus.length; }); T.ok(await p.waitForFunction(n => workers === 2 && recus.length > n + 3, n, { timeout: 25000 }).then(() => true, () => false), 'lecture plantée : relancée toute seule');
  },
  async reglages(T) {
    // le JPEG que la boucle reçoit : on le renvoie à la page avant de le lire
    T.fichiers['lecture.js'] = s => { const a = 'b = await createImageBitmap(await (await fetch(r.imageData)).blob());'; if (!s.includes(a)) throw Error('lecture.js a changé'); return s.replace(a, `new BroadcastChannel('jpeg').postMessage(r.imageData); ${a}`); };
    await T.video(30, t => ({ time: 60 - Math.floor(t) })); const p = await apercu(T); await p.evaluate(() => { new BroadcastChannel('jpeg').onmessage = e => { window.jpeg = e.data; }; });
    T.ok(await p.isHidden('#ctlRep') && await p.isHidden('#ctlCad'), 'rien à régler tant qu\'aucune vidéo n\'est ouverte'); await ouvre(T, p); await affiche(p);
    const choix = () => p.$$eval('#ctl [data-d]', L => L.map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(', ')); T.ok(await p.isVisible('#ctlRep') && await choix() === '25 ms, 60 ms*, 130 ms', 'temps de réponse au choix, 60 ms au départ : ' + await choix());
    const lit = async () => { await T.wait(7000); const m = (await texte(p, '#ctlCad')).match(/^(\d+,\d) lectures\/s, image donnée en (\d+) ms en moyenne\. Frein : non simulé\.$/) || [], L = (await T.lues(p)).map(x => x.t).filter((x, _, a) => x > a[a.length - 1] - 5000); return { m, lps: +String(m[1]).replace(',', '.'), ms: +m[2], vrai: 1000 * (L.length - 1) / (L[L.length - 1] - L[0]) }; };
    for (const [d, bas, haut] of [[60, 7.5, 13], [130, 4, 6.5], [25, 7.5, 13]]) { if (d !== 60) await p.click(`#ctl [data-d="${d}"]`); const x = await lit(); T.ok(x.ms >= d && x.ms < d + 40 && x.lps > bas && x.lps < haut && Math.abs(x.lps - x.vrai) < 1, `${d} ms : « ${x.m[0]} » (compté ici : ${x.vrai.toFixed(1)} lectures/s)`); }
    const j = Buffer.from((await p.evaluate(() => jpeg)).split(',')[1], 'base64'); let i = 2, h = 0, l = 0; const Q = {}; while (i < j.length) { const m = j[i + 1], n = j.readUInt16BE(i + 2); if (m === 0xDB) for (let k = i + 4; k < i + 2 + n; k += 65) Q[j[k]] = [...j.subarray(k + 1, k + 65)]; if (m === 0xC0 || m === 0xC2) { h = j.readUInt16BE(i + 5); l = j.readUInt16BE(i + 7); } if (m === 0xDA) break; i += 2 + n; }
    /* table de quantification du JPEG (norme, annexe K) à la qualité 92 : le facteur est 200 - 2 × 92 = 16 % */
    const K = [16, 11, 12, 14, 12, 10, 16, 14, 13, 14, 18, 17, 16, 19, 24, 40].map(x => Math.floor((x * 16 + 50) / 100)); T.ok(l === 1280 && h === 720 && Q[0] && K.every((x, n) => Q[0][n] === x), `image lue : JPEG ${l}×${h}, qualité 92, comme celle demandée à OBS`);
  },
  async equipes(T) {
    await T.video(20, t => ({ time: 60 - Math.floor(t) })); let p = await apercu(T, false); const EX = /^Match d'exemple : équipes, joueurs et couleurs inventés/; T.ok(await p.isVisible('#ctlEq') && EX.test(await texte(p, '#ctlEq')), 'sans régie : « Match d\'exemple » écrit dans la page'); await ouvre(T, p); await affiche(p); T.ok(EX.test(await texte(p, '#ctlEq')), 'et toujours avec une vidéo ouverte'); await p.close();
    p = await apercu(T); await ouvre(T, p); await affiche(p); T.ok(await texte(p, '#ctlEq') === 'Équipes de la régie : ALPHA et BRAVO.' && await texte(p, '.jx-tm.l .nm') === 'ALPHA' && /Ana.*Bob.*Vic/.test(await texte(p, '#jeu')), 'avec la régie : ses équipes et ses joueurs');
    const R = await p.context().newPage(); await R.goto(p.url().replace(/overlay\.html.*/, 'control.html')); await R.waitForFunction(() => typeof commit === 'function'); await R.evaluate(() => { S.teamA.name = 'DELTA'; S.teamA.color = '#cc00cc'; S.players.A[0].name = 'Max'; S.screen = 'scoreboard'; commit(true); }); await p.bringToFront();
    T.ok(await p.waitForFunction(() => document.querySelector('.jx-tm.l .nm').textContent === 'DELTA' && /Max/.test(document.getElementById('jeu').textContent) && S.teamA.color === '#cc00cc', null, { timeout: 8000 }).then(() => true, () => false) && await p.evaluate(() => Auto.shown && !!document.querySelector('#fond video')) && /DELTA/.test(await texte(p, '#ctlEq')), 'la régie change une équipe : l\'overlay suit, la vidéo reste ouverte');
  },
}, ['reglages', 'ms60', 'ms25', 'ms130']);   // les mesures une par une, sur une machine au calme

/* Ligne de la régie : cadence réelle, temps de réponse d'OBS, frein en cours (raison, temps restant), nombre de freins et temps total depuis le lancement.
   node tests/lecture-etat.js [nom d'un cas…] */
'use strict';
const { joue } = require('./faux-obs.js');
const texte = async r => await r.evaluate(() => (document.querySelector('#jeuCad') || {}).textContent || ''), dit = (T, r, re, ms) => T.attend(async () => re.test(await texte(r)), ms);
const lit = async (r, re) => { const m = (await texte(r)).match(re); return m ? parseFloat(m[1].replace(',', '.')) : NaN; }, LPS = /([\d,]+) lectures\/s/, OBS = /OBS répond en (\d+) ms/, RESTE = /encore (\d+) s/, TOTAL = /, (\d+) s au total/;
/* prete : la régie a fini de démarrer (4 s) ; avant, elle ne reporte pas encore le score lu */
const depart = async (T, f, prete) => { const im = await T.dessine({}); T.obs.image = () => im; T.obs.stats && (T.obs.stats.encodeur = 0); if (f) f(T); const r = await T.regie(); if (prete) await r.waitForFunction(() => !syncing); const p = await T.overlay(); T.ok(await T.attend(() => p.evaluate(() => Auto.shown)), 'overlay affiché'); return { p, r, im }; };
/* images sautées en continu, jusqu'à ce que la condition soit vraie */
const saute = async (T, quoi, cond, ms) => { const h = setInterval(() => { T.obs.stats[quoi] += 1; }, 100), v = await T.attend(cond, ms); clearInterval(h); return v; };
/* 30 s de frein deviennent 3 s, 2 min deviennent 12 s : le test n'attend pas */
const court = s => s.replace(/\b30000\b/g, '3000').replace(/\b120000\b/g, '12000');

joue({
  async cadence(T) {
    const { r } = await depart(T); T.ok(await dit(T, r, LPS, 12000), 'la régie donne la cadence : ' + await texte(r)); T.ok(/Aucun frein depuis le lancement/.test(await texte(r)), 'et dit qu\'il n\'y a eu aucun frein');
    for (const d of [25, 130]) {
      T.obs.delai = d; await T.wait(11000); const L = T.obs.prises.filter(t => t > T.now() - 5000), vrai = 1000 * (L.length - 1) / (L[L.length - 1] - L[0]), a = await lit(r, LPS), b = await lit(r, OBS);
      T.ok(Math.abs(a - vrai) < vrai * .12, `OBS à ${d} ms : ${a} lectures/s affichées, ${vrai.toFixed(1)} captures/s comptées par le faux OBS`); T.ok(b >= d - 1 && b < d + 25, `temps de réponse affiché : ${b} ms`);
    }
    T.obs.sourd = true; T.ok(await T.attend(async () => !LPS.test(await texte(r)), 20000), 'OBS figé : plus de cadence affichée'); T.ok(/Aucun frein/.test(await texte(r)), 'le compte des freins reste');
  },
  async frein(T) {
    const { r } = await depart(T); await dit(T, r, /Aucun frein/, 12000);
    T.ok(await saute(T, 'sautees', async () => /Frein actif \(rendu\)/.test(await texte(r)), 9000), 'rendu en retard : ' + await texte(r)); T.ok(/1 frein depuis le lancement/.test(await texte(r)), 'un frein compté');
    await T.wait(2500); const a = await lit(r, RESTE), s = await lit(r, TOTAL), t = T.now(); await T.wait(6000); const b = await lit(r, RESTE), u = await lit(r, TOTAL), d = (T.now() - t) / 1000;
    T.ok(a <= 30 && Math.abs(a - b - d) < 2.5, `temps restant : ${a} s, puis ${b} s ${d.toFixed(0)} s plus tard`); T.ok(Math.abs(u - s - d) < 3, `temps total : ${s} s, puis ${u} s`);
    T.ok(await saute(T, 'encodeur', async () => /Frein actif \(encodage\)/.test(await texte(r)), 9000), 'puis l\'encodage : la raison change'); T.ok(/1 frein depuis le lancement/.test(await texte(r)), 'frein prolongé : toujours un seul compté'); T.ok(await lit(r, RESTE) > b, 'et le temps restant repart');
  },
  async lesDeux(T) {
    const { r } = await depart(T); await dit(T, r, /Aucun frein/, 12000); const h = setInterval(() => { T.obs.stats.sautees += 1; T.obs.stats.encodeur += 1; }, 100); T.ok(await dit(T, r, /Frein actif \(rendu et encodage\)/, 9000), 'les deux à la fois : les deux raisons'); clearInterval(h);
  },
  async compte(T) {
    T.fichiers['lecture.js'] = s => court(s) + "\n;self.addEventListener('message', e => { if (e.data.boucle) for (;;); });"; const { p, r } = await depart(T); await dit(T, r, /Aucun frein/, 12000);
    T.ok(await saute(T, 'sautees', async () => /Frein actif/.test(await texte(r)), 9000), 'premier frein'); T.ok(await T.attend(async () => /1 frein depuis/.test(await texte(r)) && !/Frein actif/.test(await texte(r)), 12000), 'terminé : plus de frein actif (' + await texte(r) + ')'); await T.wait(2500); const s = await lit(r, TOTAL);
    T.ok(s >= 3 && s <= 8, `temps total après le premier : ${s} s`); T.ok(await saute(T, 'sautees', async () => /2 freins depuis/.test(await texte(r)), 9000), 'deuxième frein compté'); await T.attend(async () => !/Frein actif/.test(await texte(r)), 15000); await T.wait(2500); const u = await lit(r, TOTAL); T.ok(u >= s + 5, `le temps s'ajoute : ${u} s`);
    await p.evaluate(() => leWorker.postMessage({ boucle: 1 })); T.ok(await T.attend(() => p.evaluate(() => workers > 1), 16000), 'programme de lecture figé, puis relancé'); T.ok(await dit(T, r, LPS, 12000), 'la cadence revient'); await T.wait(5500); T.ok(/2 freins depuis/.test(await texte(r)) && await lit(r, TOTAL) >= u, 'le compte continue, il ne repart pas de zéro (' + await texte(r) + ')');
  },
  /* chaque message « jeu » reporte le score lu dans la régie : celui de la cadence ne doit pas le faire, il effacerait une correction */
  async correction(T) {
    const { r } = await depart(T, null, true), score = () => r.evaluate(() => { const m = S.maps[S.map.num - 1]; return m.a + '-' + m.b; }); T.ok(await T.attend(async () => ['3-2', '2-3'].includes(await score()), 9000), 'score lu et reporté (' + await score() + ')'); await dit(T, r, LPS, 12000); await T.wait(1500);
    await r.evaluate(() => { S.maps[S.map.num - 1].a = 7; commit(true); render(); }); const c = await score(); await T.wait(13000); T.ok(LPS.test(await texte(r)) && c.startsWith('7-') && await score() === c, 'score corrigé à la main : la cadence, toujours affichée, ne l\'écrase pas (' + await score() + ')');
  },
  async ecran(T) {
    const { p, r } = await depart(T); await dit(T, r, LPS, 12000); await p.evaluate(() => { const n = structuredClone(S); n.screen = 'pause'; apply(n); });
    T.ok(await T.attend(async () => /En pause/.test(await r.textContent('#jeuInfo')) && !LPS.test(await texte(r)), 6000), 'pendant un écran : pas de cadence'); T.ok(/Aucun frein/.test(await texte(r)), 'le compte des freins reste');
  },
  async sansStats(T) {
    const { r } = await depart(T, T => { T.obs.stats = null; }); T.ok(await dit(T, r, LPS, 12000), 'OBS refuse GetStats : la cadence est affichée'); await T.wait(5000); T.ok(!/rein/.test(await texte(r)), 'mais rien sur le frein, qui ne peut pas marcher (' + await texte(r) + ')');
  },
});

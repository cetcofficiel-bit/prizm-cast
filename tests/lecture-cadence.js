/* Cadence de lecture : plus serrée, relecture immédiate quand quelque chose change, frein si OBS saute des images, retour à l'ancienne cadence.
   node tests/lecture-cadence.js [nom d'un cas…] */
'use strict';
const { joue } = require('./faux-obs.js');
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
/* temps entre deux captures demandées, pendant ms */
const rythme = async (T, ms) => { const n = T.obs.prises.length; await T.wait(ms); const L = T.obs.prises.slice(n); return L.slice(1).map((t, i) => t - L[i]); };
const depart = async (T, plus, f) => { const im = { vif: await T.dessine({}), mort: await T.dessine({ p: T.joueurs(i => ({ dead: i === 3 })) }), vide: await T.dessine({ vide: true }) }; T.obs.image = () => im.vif; T.obs.delai = 5; if (f) f(T); const p = await T.overlay(plus); T.ok(await T.attend(() => p.evaluate(() => Auto.shown)), 'overlay affiché'); await T.wait(1500); return { p, im }; };
/* un joueur meurt, quatre fois : temps entre l'image qui le montre et la capture suivante, puis la suivante encore. On garde la plus rapide des quatre : un PC de test chargé ralentit, il n'accélère jamais */
const relue = async (T, im) => { const R = []; for (let n = 0; n < 4; n++) { let k = -1; T.obs.image = () => { if (k < 0) k = T.obs.prises.length - 1; return im.mort; }; await T.wait(600); const L = T.obs.prises.slice(k); T.obs.image = () => im.vif; await T.wait(600); R.push([L[1] - L[0], L[2] - L[1]].map(Math.round)); } return [0, 1].map(i => Math.min(...R.map(r => r[i]))); };
/* 30 s de frein deviennent 3 s, 2 min deviennent 12 s : le test n'attend pas */
const court = T => { T.fichiers['lecture.js'] = s => s.replace(/\b30000\b/g, '3000').replace(/\b120000\b/g, '12000'); };

joue({
  async lent(T) {
    await depart(T, '', T => { T.obs.delai = 130; }); await T.wait(2500); const m = med(await rythme(T, 5000));
    T.ok(m < 260, `OBS met 130 ms à donner l'image : une lecture toutes les ${Math.round(m)} ms (moins de 260 attendu, 390 avant)`);
  },
  async relecture(T) {
    const { im } = await depart(T), m = med(await rythme(T, 2000)); T.ok(m > 90 && m < 125, `rien ne change : 10 lectures par seconde, comme avant (${Math.round(m)} ms)`);
    const [a, b] = await relue(T, im); T.ok(a < 85, `un joueur meurt : relu tout de suite (${a} ms)`); T.ok(b > 85, `puis rythme normal (${b} ms)`);
    let k = 0; T.obs.image = () => k++ & 1 ? im.mort : im.vif; const L = await rythme(T, 3000); T.ok(L.every((x, i) => !i || x > 85 || L[i - 1] > 85), `image qui change sans arrêt : jamais deux relectures de suite (${(1000 * L.length / L.reduce((s, x) => s + x, 0)).toFixed(1)} lectures par seconde)`);
    T.obs.image = () => im.vide; await T.wait(1500); const v = await rythme(T, 2500); T.ok(v.every(x => x > 85), 'barre absente : pas de relecture');
  },
  async frein(T) {
    const { im } = await depart(T, '', court); T.obs.stats.sautees = 1; await T.wait(2600); T.ok((await relue(T, im))[0] < 85, 'une seule image sautée : pas de frein');
    T.obs.delai = 130; await T.wait(3500); const saute = setInterval(() => { T.obs.stats.sautees += 1; }, 200); T.ok(await T.attend(async () => med(await rythme(T, 1300)) > 330, 9000), 'OBS saute des images : retour à l\'ancienne cadence');
    clearInterval(saute); const t = T.now(); T.ok(await T.attend(async () => med(await rythme(T, 1300)) < 260, 14000), `OBS va mieux : la cadence remonte seule (${((T.now() - t) / 1000).toFixed(1)} s, délais divisés par dix pour le test)`); T.ok(T.obs.demandes.GetStats > 3, 'GetStats demandé');
  },
  async encodeur(T) {
    await depart(T, '', T => { court(T); T.obs.delai = 130; T.obs.stats.encodeur = 0; }); const saute = setInterval(() => { T.obs.stats.encodeur += 1; }, 200); T.ok(await T.attend(async () => med(await rythme(T, 1300)) > 330, 9000), 'l\'encodeur saute des images : frein aussi'); clearInterval(saute);
  },
  async ancienne(T) {
    const { im } = await depart(T, '&cadence=ancienne'); const [a] = await relue(T, im); T.ok(a > 85, `&cadence=ancienne : pas de relecture (${a} ms)`); T.obs.delai = 130; await T.wait(3500); const m = med(await rythme(T, 4000)); T.ok(m > 330, `&cadence=ancienne, OBS lent : une lecture toutes les ${Math.round(m)} ms, comme avant`);
  },
  async sansStats(T) {
    const { p, im } = await depart(T, '', T => { T.obs.stats = null; }); await T.wait(2500); T.ok(await p.evaluate(() => Auto.shown) && (await relue(T, im))[0] < 85, 'OBS refuse GetStats : la lecture continue normalement');
  },
});

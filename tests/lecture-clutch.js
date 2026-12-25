/* Spike posé et peu de joueurs en vie : la barre ne doit pas être cherchée ailleurs (30 à 560 ms perdues à chaque fois, en plein clutch).
   node tests/lecture-clutch.js */
'use strict';
require('./faux-obs.js')().then(async T => {
  // on compte les recherches de la barre, sans rien changer d'autre au Worker
  T.fichiers['lecture.js'] = s => s + '\n;{ const c = Lecture.cherche; Lecture.cherche = px => { postMessage({ cherche: 1 }); return c(px); }; }';
  const duel = T.joueurs(i => ({ dead: i !== 2 && i !== 7 && i !== 8 })), im = {};
  im.duel = await T.dessine({ spike: true, p: duel, on: 2 }); im.debut = await T.dessine({}); im.vide = await T.dessine({ vide: true }); let vue = im.debut; T.obs.image = () => vue;
  const p = await T.overlay(), n = () => p.evaluate(() => autres.filter(m => m.cherche).length);
  T.ok(await T.attend(() => p.evaluate(() => Auto.shown)), 'overlay affiché'); T.ok(!(await n()), 'barre à sa place : pas de recherche');
  vue = im.duel; T.ok(await T.attend(() => p.evaluate(() => Auto.suivi.T.planted && Auto.suivi.T.slots.filter(s => s.alive).length === 3)), '1 contre 2, spike posé : lu'); await T.wait(4500);
  const c = await n(); T.ok(!c, 'spike posé, 3 en vie, pendant 4,5 s : aucune recherche de la barre (' + c + ')');
  vue = im.vide; T.ok(await T.attend(n, 6000), 'barre vraiment disparue : elle est cherchée');
  await T.fin();
}).catch(e => { console.error(e); process.exit(1); });

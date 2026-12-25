/* Pannes de la lecture : elle repart toujours seule, une zone en erreur ne bloque pas les autres, et la régie dit la vraie cause.
   node tests/lecture-pannes.js [nom d'un cas…] */
'use strict';
const { joue } = require('./faux-obs.js');
/* un interrupteur dans chaque zone du Worker, pour y provoquer une erreur pendant la partie : casse(p, 'low') */
const zones = s => { for (const f of ['timer', 'pose', 'slot', 'score', 'low', 'cherche']) { const re = new RegExp(`(\\n  function ${f}\\((?:[^()]|\\([^()]*\\))*\\) \\{)`); if (!re.test(s)) throw Error('lecture.js : fonction ' + f + ' introuvable'); s = s.replace(re, `$1 if (self.CASSE === '${f}'${f === 'slot' ? ' && k === 3' : ''}) throw Error('essai ${f}');`); }
  return s.replace("  function read(px) {", "  function read(px) { if (self.CASSE === 'tout') throw Error('essai tout');") + "\n;self.addEventListener('message', e => { if ('casse' in e.data) { self.CASSE = e.data.casse; e.stopImmediatePropagation(); } if (e.data.boucle) for (;;); });"; };
const casse = (p, z) => p.evaluate(z => leWorker.postMessage({ casse: z, start: { port: 0, icons: [], armes: [] } }), z);
const texte = r => r.textContent('#jeuInfo'), dit = (T, r, re, ms) => T.attend(async () => re.test(await texte(r)), ms);
const depart = async T => { const im = await T.dessine({}); T.obs.image = () => im; const r = await T.regie(), p = await T.overlay(); T.ok(await T.attend(() => p.evaluate(() => Auto.shown)), 'overlay affiché'); await dit(T, r, /Lu :/); return { p, r, im }; };

const CAS = {
  async perdue(T) {
    const { p } = await depart(T); let t = T.now(); T.obs.perd = 1; let d = await T.reprise(p, t + 400, 8000);
    T.ok(d !== null && d < 3000, `une réponse d'OBS perdue : la lecture reprend seule (${d === null ? 'jamais, en 8 s' : d + ' ms'})`);
    t = T.now(); T.obs.perd = 2; d = await T.reprise(p, t + 400, 9000); T.ok(d !== null && d < 6500, `deux réponses perdues de suite : pareil (${d === null ? 'jamais, en 9 s' : d + ' ms'})`);
  },
  async refusee(T) {
    const { p, r } = await depart(T), t = T.now(); T.obs.refuse = 1; const d = await T.reprise(p, t + 120, 5000);
    T.ok(d !== null && d < 700, `une image refusée : reprise tout de suite (${d} ms)`); T.ok(/Lu :/.test(await texte(r)), 'un seul refus : la régie ne s\'affole pas');
  },
  async muet(T) {
    const { p, r } = await depart(T); T.obs.sourd = true; T.ok(await dit(T, r, /OBS ne répond plus/, 9000), 'OBS figé : la régie le dit'); T.ok(/garde la dernière image/.test(await texte(r)), 'et l\'overlay garde la dernière image');
    await T.wait(5000); T.obs.sourd = false; const t = T.now(), d = await T.reprise(p, t, 14000); T.ok(d !== null, `OBS répond de nouveau : la lecture reprend seule (${d} ms)`); T.ok(await dit(T, r, /Lu :/, 5000), 'la régie aussi');
  },
  async zones(T) {
    T.fichiers['lecture.js'] = zones; const { p, r } = await depart(T);
    for (const [z, nom, vu] of [['low', /bas de l'écran/, m => m.g === 3 && m.h && m.viv === 10], ['score', /le score/, m => m.h && m.viv === 10], ['timer', /le chrono/, m => m.g === 3 && m.viv === 10], ['slot', /le joueur n°4/, m => m.g === 3 && m.h && m.viv === 10], ['pose', /le spike posé/, m => m.g === 3 && m.h && m.viv === 10]]) {
      await casse(p, z); await T.wait(500); const t = T.now(); await T.wait(1000); const L = (await T.lues(p)).filter(m => m.t > t);
      T.ok(L.length > 4 && L.every(vu), `erreur dans « ${z} » : tout le reste est lu (${L.length} lectures en 1 s)`); T.ok(await dit(T, r, nom, 4000), 'la régie nomme la zone : ' + (await texte(r)).slice(0, 120));
    }
    await casse(p, ''); T.ok(await T.attend(async () => !/Pas lu/.test(await texte(r)), 5000), 'zone réparée : la régie ne la nomme plus');
    await casse(p, 'tout'); T.ok(await dit(T, r, /La lecture a planté.*essai tout/, 5000), 'toute la lecture en erreur : la régie dit que la lecture a planté, pas qu\'il manque une capture'); await casse(p, ''); T.ok(await dit(T, r, /Lu :/, 5000), 'erreur passée : tout repart');
  },
  async zoneAuDepart(T) {
    T.fichiers['lecture.js'] = s => zones(s) + "\n;self.CASSE = 'low';"; const { p } = await depart(T); T.ok((await T.lues(p)).length > 5, 'bas de l\'écran en erreur dès le départ : la barre est lue quand même');
  },
  async image(T) {
    const { p, r, im } = await depart(T); T.obs.image = () => 'data:image/jpg;base64,AAAA'; T.ok(await dit(T, r, /image illisible/, 5000), 'image abîmée : la régie le dit'); T.obs.image = () => im; const d = await T.reprise(p, T.now(), 4000); T.ok(d !== null, 'bonne image : la lecture reprend');
  },
  async source(T) {
    const im = await T.dessine({}), r = await T.regie(), p = await T.overlay(); T.ok(await dit(T, r, /« Valorant ».*ne donne pas d.image/, 8000), 'jeu pas lancé : la régie parle de la source « Valorant », pas d\'une capture absente (' + await texte(r) + ')');
    T.obs.sources = []; T.ok(await dit(T, r, /Pas de capture du jeu/, 8000), 'source enlevée : « Pas de capture du jeu »'); T.obs.sources = [{ inputName: 'Jeu 2', inputKind: 'window_capture' }]; T.obs.image = () => im;
    T.ok(await T.attend(() => p.evaluate(() => Auto.shown), 9000), 'autre capture ajoutée : trouvée toute seule'); T.obs.sources = []; T.obs.image = () => ''; T.ok(await dit(T, r, /Pas de capture du jeu.*garde la dernière image/, 8000), 'capture supprimée en plein match : vraie cause, et l\'overlay garde la dernière image');
  },
  async icones(T) {
    T.icones = false; const im = await T.dessine({}); T.obs.image = () => im; const r = await T.regie(), p = await T.overlay(); T.ok(await T.attend(async () => (await T.lues(p)).some(m => m.g === 3), 9000), 'serveur de portraits muet : le score est lu quand même');
    T.ok(await dit(T, r, /portraits des agents/, 6000), 'la régie dit que les portraits manquent'); T.icones = true; T.ok(await dit(T, r, /Les 10 joueurs|agents absents/, 25000), 'portraits revenus : les 10 agents sont reconnus sans rien toucher (' + (await texte(r)).slice(0, 90) + ')');
  },
  async listeAgents(T) {
    T.agents = false; const im = await T.dessine({}); T.obs.image = () => im; const r = await T.regie(), p = await T.overlay(); T.ok(await T.attend(async () => (await T.lues(p)).some(m => m.g === 3), 12000), 'liste des agents muette : le score est lu quand même');
    T.agents = true; T.ok(await T.attend(() => p.evaluate(() => Auto.suivi.T.slots.filter(s => s.agent).length === 10), 25000), 'liste revenue : les 10 agents sont reconnus sans actualiser la source');
  },
  async plante(T) {
    T.fichiers['lecture.js'] = zones; const { p, r } = await depart(T); await p.evaluate(() => leWorker.postMessage({ boucle: 1 })); await T.wait(300); const t = T.now(); T.ok(await dit(T, r, /La lecture a planté/, 14000), 'programme de lecture figé : la régie le dit');
    const d = await T.reprise(p, t, 16000); T.ok(d !== null, `un programme neuf prend la suite (${d === null ? 'jamais' : (d / 1000).toFixed(1) + ' s'})`); T.ok(await dit(T, r, /Lu :/, 5000), 'la régie aussi');
  },
  async fichier(T) {
    T.fichiers['lecture.js'] = null; const im = await T.dessine({}); T.obs.image = () => im; const r = await T.regie(), p = await T.overlay(); T.ok(await dit(T, r, /La lecture a planté/, 9000), 'lecture.js pas chargé (internet coupé) : la régie le dit'); delete T.fichiers['lecture.js']; T.ok(await T.attend(() => p.evaluate(() => Auto.shown), 14000), 'puis chargé tout seul');
  },
  async suivi(T) {
    T.fichiers['auto.js'] = s => { const a = '  function suit(R, t, bas, tab, hist) {\n', b = '  function lu(R, t, bas, tab, hist) {\n', k = s.includes(a) ? a : b; return s.replace(k, k + "    if (window.CASSE) throw Error('essai suivi');\n"); };
    const { p, r } = await depart(T), errs = T.errs.splice(0); await p.evaluate(() => { window.CASSE = 1; }); T.ok(await dit(T, r, /La lecture a planté.*essai suivi/, 5000), 'erreur dans le suivi : la régie le dit'); await T.wait(3500); await p.evaluate(() => { window.CASSE = 0; });
    T.ok(await dit(T, r, /Lu :/, 6000) && await p.evaluate(() => Auto.shown), 'erreur passée : l\'overlay revient seul'); T.errs.splice(0, 99, ...errs);
  },
};

joue(CAS);

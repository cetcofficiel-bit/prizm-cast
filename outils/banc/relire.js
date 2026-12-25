/* Relit les zips d'« Améliorer la lecture » (page Aperçu) avec le lecture.js d'aujourd'hui, et compte les erreurs, information par information.
   node outils/banc/relire.js lecture-haven-8a425916-1sur2.zip… [dossier…] [--final] [--detail] [--json fichier]
     --final    seulement les matchs de matchs-finaux.txt, gardés pour le test final. Sans cette option, leurs résultats ne sont pas montrés
     --detail   liste chaque lecture fausse ou manquante : match, moment, lu, vrai
   Deux colonnes à ne pas mélanger : « au hasard » donne le taux d'erreur d'un match ; « cas difficiles » compte les images choisies parce qu'elles étaient douteuses, il est toujours plus haut.
   « avant → après » : ce qui a été lu pendant la vidéo, puis ce que le code lit maintenant sur la même image. Seules comptent les images vérifiées à la main ; « Illisible » n'est ni juste ni faux.
   RACINE=autre/copie : relit avec le lecture.js d'une autre copie du dépôt. Une image seule ne dit rien du suivi dans le temps (auto.js) : pour lui, c'est banc.js. */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), C = require('./commun.js');
const AM = (() => { const w = {}; new Function('window', fs.readFileSync(path.join(__dirname, '..', '..', 'ameliorer.js'), 'utf8'))(w); return w.AMELIORER; })();   // la traduction des lectures est celle de la page

/* ---------- zip : lu en mémoire, rien n'est écrit sur le disque ---------- */
function lisZip(b) {
  let f = b.length - 22; while (f >= 0 && b.readUInt32LE(f) !== 0x06054b50) f--; if (f < 0) throw Error('ce n\'est pas un zip'); const M = new Map(); let p = b.readUInt32LE(f + 16);
  for (let n = b.readUInt16LE(f + 10); n--;) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw Error('zip abîmé'); const mode = b.readUInt16LE(p + 10), t = b.readUInt32LE(p + 20), vrai = b.readUInt32LE(p + 24), l = b.readUInt16LE(p + 28), nom = b.toString('utf8', p + 46, p + 46 + l), o = b.readUInt32LE(p + 42);
    if (/^(lectures\.json|images\/[\w.-]+\.png)$/.test(nom)) { const d = o + 30 + b.readUInt16LE(o + 26) + b.readUInt16LE(o + 28), x = b.subarray(d, d + t), y = mode === 8 ? zlib.inflateRawSync(x, { maxOutputLength: 2e8 }) : x; if (y.length !== vrai) throw Error(`zip abîmé : ${nom}`); M.set(nom, y); }
    p += 46 + l + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return M;
}
/* tous les zips → [{ match, map, png, …image }]. Un même cas exporté deux fois compte une fois, avec sa réponse */
function charge(L) {
  const I = new Map(); for (const [nom, b] of L) {
    const z = lisZip(b); if (!z.has('lectures.json')) throw Error(`${nom} : lectures.json absent`); const J = JSON.parse(z.get('lectures.json')); if (J.format !== 1) throw Error(`${nom} : format ${J.format} inconnu`);
    for (const i of J.images) { const k = [J.match, i.moment, i.vue].join(' '), a = I.get(k), png = z.get(i.fichier); if (!png) throw Error(`${nom} : ${i.fichier} absent`); if (!a) { I.set(k, { ...i, match: J.match, map: J.map, png }); continue; } for (const c of i.cas) { const q = a.cas.findIndex(x => x.info === c.info && x.genre === c.genre && x.ligne === c.ligne); if (q < 0) a.cas.push(c); else if (c.reponse) a.cas[q] = c; } }
  }
  return [...I.values()];
}

/* ---------- jugement d'une lecture ---------- → [[information, 'juste' | 'faux' | 'pas lu', lu, vrai]…], rien pour ce qui ne peut pas être jugé */
const NOM = { ...AM.INFOS, 'bas vie': 'Bas : vie exacte', 'bas argent': 'Bas : argent', 'bas comp': 'Bas : compétences', 'bas ult': "Bas : points d'ultime", 'tab agent': 'Tab : agent', 'tab argent': 'Tab : argent', 'tab arme': 'Tab : arme', 'tab bouclier': 'Tab : bouclier', 'tab ult': 'Tab : ultime', 'tab kda': 'Tab : K/D/A' }; delete NOM.bas; delete NOM.tab;
function juge(c, lu) {
  const { info, reponse: rep, vrai: v } = c, R = [], S = x => JSON.stringify(x), dit = (k, l, x, ok = S(l) === S(x)) => R.push([k, l === null || l === undefined ? 'pas lu' : ok ? 'juste' : 'faux', l, x]); if (rep !== 'juste' && rep !== 'corrige') return R;
  if (info === 'score' || info === 'spike') dit(info, lu, v); else if (info === 'chrono') { if (v === null && rep === 'corrige') { if (lu !== null) dit(info, lu, v, false); } else if (v) dit(info, lu, v); }
  else if (info === 'porteur' || info === 'observe') dit(info, lu < 0 && v >= 0 ? null : lu, v);
  else if (info === 'morts') v.forEach((x, i) => dit(info, lu[i], x));
  else if (info === 'vie' || info === 'ultimes' || info === 'agents') v.forEach((x, i) => { if (x === null || x === 'mort' || lu[i] === 'mort') return; dit(info, lu[i], x, info === 'vie' ? Math.abs(lu[i] - x) <= 6 : lu[i] === x); });   // un mort mal lu est déjà compté dans « Morts » ; vie : la barre fait 27 pixels, à six points près c'est la même
  else {
    /* bas de l'écran et tableau, case par case. Case vide après « Corriger » : elle ne se voit pas sur l'image. Case vide après « Juste » : pas lue, et on ne sait pas ce qu'il y avait ; si rien n'a été lu du tout, il n'y avait rien */
    const l = lu || {}, rien = Object.values(v).every(x => x === null), un = (k, a, x) => { if (x === null || x === undefined) { if (rep === 'corrige') { if (a !== null && a !== undefined) dit(k, a, null, false); } else if (!rien && (a === null || a === undefined)) dit(k, null, null); } else dit(k, a, x); };
    if (info === 'bas') { un('bas vie', l.vie, v.vie); un('bas argent', l.argent, v.argent); un('bas ult', l.ult, v.ult); if (!v.comp || v.comp.every(x => x === null)) un('bas comp', l.comp, null); else v.comp.forEach((x, i) => un('bas comp', l.comp && l.comp[i], x)); }
    else { for (const k of ['agent', 'argent', 'arme', 'bouclier']) un('tab ' + k, l[k], v[k]); if (v.ult === 'prêt') { if (l.ult) dit('tab ult', l.ult, v.ult, false); else R.push(['tab ult', 'juste', 'prêt', 'prêt']); } else un('tab ult', l.ult, v.ult); un('tab kda', l.kda && !l.kda.includes(null) ? l.kda : null, v.kda && !v.kda.includes(null) ? v.kda : null); }
  }
  return R;
}
/* { information: { hasard: { avant, apres, overlay }, difficile: { avant, apres } } }, chacun { n, faux, non } */
function taux(I) {
  const T = {}, zero = () => ({ n: 0, faux: 0, non: 0 }), met = (k, g, q, L) => { for (const [i, e] of L) { const o = T[i] = T[i] || { hasard: { avant: zero(), apres: zero(), overlay: zero() }, difficile: { avant: zero(), apres: zero(), overlay: zero() } }, x = o[g][q]; x.n++; if (e === 'faux') x.faux++; if (e === 'pas lu') x.non++; } };
  for (const i of I) for (const c of i.cas) { const g = c.genre === 'hasard' ? 'hasard' : 'difficile'; met(c.info, g, 'avant', juge(c, c.lu)); if ('relu' in c) met(c.info, g, 'apres', juge(c, c.relu)); if (c.affiche !== null && c.affiche !== undefined && c.info !== 'bas') met(c.info, g, 'overlay', juge(c, c.affiche)); }
  return T;
}

/* ---------- relecture : le même chemin que dans l'Aperçu ---------- pleine résolution → 1280×720 → JPEG 92 → cadre redressé → lecture.js */
async function relis(I) {
  const { chromium } = require('playwright'), ag = await C.agents(), K = Math.max(1, Math.min(4, require('os').cpus().length - 1, I.length)); let k = 0;
  await Promise.all([...Array(K)].map(async () => {
    const { s, base } = await C.serveur(n => I[+n].png), b = await chromium.launch(), ouvre = async () => { const p = await C.lecteur(b, base, ag); await p.evaluate(() => {
      window.relit = async (url, t, c, coupes) => {
        const a = await createImageBitmap(await (await fetch(url)).blob()), o = new OffscreenCanvas(1280, 720), z = o.getContext('2d'); z.imageSmoothingQuality = 'medium'; z.drawImage(a, 0, 0, 1280, 720); a.close();
        const j = await createImageBitmap(await o.convertToBlob({ type: 'image/jpeg', quality: .92 })), q = new OffscreenCanvas(1280, 720), g = q.getContext('2d'); if (c) g.setTransform(1 / c.sx, 0, 0, 1 / c.sy, 640 - (640 + c.dx) / c.sx, -c.dy / c.sy); g.drawImage(j, 0, 0, 1280, 720);
        g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; const X = [310, 354, 398, 442, 486, 794, 838, 882, 926, 970]; for (const i of coupes || []) g.fillRect(X[i] - 19, 60, 38, 22);   // pas d'icône lue ici pendant la vidéo, et zone coupée à cause de la liste des kills : rien à relire
        const m = q.transferToImageBitmap(); return new Promise(ok => { w.onmessage = e => { if (!e.data.lu) return; const d = e.data; d.lu.slots.forEach(s => { delete s.pr; }); delete d.lu.time[2]; delete d.lu.l[2]; delete d.lu.r[2]; ok({ lu: d.lu, bas: d.bas, tab: d.tab, sx: d.sx, recadre: !!d.cadre || d.sx !== 1 }); }; w.postMessage({ image: m, t }, [m]); });
      }; }); return p; };
    let p = await ouvre(), t = 0;
    for (let n; (n = k++) < I.length;) { const i = I[n], lis = () => p.evaluate(a => relit(...a), ['/img/' + n, t += 5000, i.cadre, i.coupes]); let d = await lis(); if (d.recadre) { await p.close(); p = await ouvre(); t = 0; d = await lis(); }   // lecture.js a cherché la barre ailleurs, à cause des images d'avant : on repart d'un Worker neuf
      for (const c of i.cas) c.relu = AM.relu(c.info, d, c.ligne); }
    await b.close(); s.close();
  }));
  return I;
}
module.exports = { lisZip, charge, juge, taux, relis, NOM };

if (require.main === module) (async () => {
  const A = process.argv.slice(2), opt = n => A.includes('--' + n), json = opt('json') && A[A.indexOf('--json') + 1], F = A.filter((x, i) => !x.startsWith('--') && A[i - 1] !== '--json').flatMap(f => fs.statSync(f).isDirectory() ? fs.readdirSync(f).filter(x => x.endsWith('.zip')).sort().map(x => path.join(f, x)) : [f]);
  if (!F.length) { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].slice(3)); process.exit(1); }
  const finaux = new Set(fs.readFileSync(path.join(__dirname, 'matchs-finaux.txt'), 'utf8').split('\n').map(l => l.replace(/#.*/, '').trim().split(/\s+/)[0]).filter(Boolean)), tout = charge(F.map(f => [path.basename(f), fs.readFileSync(f)])), M = [...new Set(tout.map(i => i.match))], I = await relis(tout.filter(i => finaux.has(i.match) === opt('final')));
  for (const m of M) { const L = tout.filter(i => i.match === m), c = L.flatMap(i => i.cas), r = x => c.filter(y => y.reponse === x).length; console.log(`Match ${m} (${L[0].map}) : ${finaux.has(m) !== opt('final') ? finaux.has(m) ? 'gardé pour le test final, pas montré' : 'pas dans le test final, pas montré' : `${L.length} images, ${c.length} cas : ${r('juste')} justes, ${r('corrige')} corrigés, ${r('illisible')} illisibles, ${r(null)} pas vérifiés`}`); }
  if (!finaux.size) console.log('Aucun match n\'est gardé pour le test final : choisis-en au moins un dans outils/banc/matchs-finaux.txt avant de régler quoi que ce soit.');
  const T = taux(I), cas = I.flatMap(i => i.cas), P = x => x.n ? `${x.faux}/${x.n}` : '-', N = x => x.n ? `${x.non}/${x.n}` : '-', av = (o, f) => o.avant.n || o.apres.n ? `${f(o.avant)} → ${f(o.apres)}` : 'pas mesuré', c = (t, n) => String(t).padEnd(n);
  console.log(`\nMême lecture que pendant la vidéo : ${cas.filter(c => JSON.stringify(c.lu) === JSON.stringify(c.relu)).length} cas sur ${cas.length}\n\n${c('', 24)}${c('AU HASARD', 60)}CAS DIFFICILES\n${c('information', 24)}${c('faux', 20)}${c('pas lu', 20)}${c('overlay faux', 20)}${c('faux', 20)}pas lu`);
  for (const k in NOM) { const o = T[k]; console.log(c(NOM[k], 24) + (o ? c(av(o.hasard, P), 20) + c(av(o.hasard, N), 20) + c(o.hasard.overlay.n ? P(o.hasard.overlay) : '-', 20) + c(av(o.difficile, P), 20) + av(o.difficile, N) : 'pas mesuré')); }
  if (opt('detail')) for (const i of I) for (const c of i.cas) for (const [k, e, l, v] of juge(c, c.relu)) if (e !== 'juste') console.log(`${e.padEnd(7)} ${i.match} ${Math.floor(i.moment / 60)}:${(i.moment % 60).toFixed(1).padStart(4, '0')} ${NOM[k]} (${c.genre}) : lu ${JSON.stringify(l === undefined ? null : l)}, vrai ${JSON.stringify(v)}`);
  if (json) fs.writeFileSync(json, JSON.stringify({ code: fs.readFileSync(path.join(C.RACINE, 'auto.js'), 'utf8').match(/lecture\.js\?v=(\w+)/)[1], matchs: [...new Set(I.map(i => i.match))], taux: T }));
})();

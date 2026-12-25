/* Porteur du spike : il reste affiché pendant un flash ou une fumée claire, et disparaît aussi vite qu'avant quand il meurt, pose, lâche ou passe le spike.
   node tests/lecture-porteur.js   (sans navigateur : seul le suivi est testé) */
'use strict';
const fs = require('fs'), path = require('path'), code = fs.readFileSync(path.join(process.env.RACINE || path.join(__dirname, '..'), 'auto.js'), 'utf8');
const Suivi = new Function(code.slice(0, code.indexOf('/* ---------- 2. liaison')) + '\nreturn Suivi;')(); let rate = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) rate++; };
const NOMS = ['Jett', 'Omen', 'Sova', 'Cypher', 'Raze', 'Neon', 'Viper', 'Fade', 'Sage', 'Yoru'], PAS = 100;
/* une partie en cours, l'équipe de droite attaque, le n°7 (rang 6) porte le spike. lis(ms, f) : ms de partie ; f(i) : ce qui change pour le joueur i, ou pose: true pour toute la barre */
function partie() {
  const S = Suivi(); let t = 0, sec = 95;
  const lis = (ms, f = () => ({}), barre = {}) => { let duree = null; const t0 = t; for (; t < t0 + ms; t += PAS) { sec -= PAS / 1000; const s = Math.floor(sec);
    S.push({ l: [3, 1, []], r: [2, 1, []], time: barre.planted ? ['', 0, []] : [`${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`, 1, []], planted: false, atk: 'r', side: 60, tc: 60,
      slots: NOMS.map((a, i) => ({ agent: a, near: a, sim: .9, ok: true, alive: true, bar: 34, hp: 1, col: 'blanc', ult: false, on: false, onv: 0, onc: 60, spc: 60, spike: i === 6, spv: i === 6 ? .9 : 0, ...f(i) })), ...barre }, t);
    if (duree === null && qui(S) !== 6) duree = t - t0; } return duree; };
  const qui = S => S.T.slots.findIndex(s => s.spike); return { lis, qui: () => qui(S), S };
}
const depart = () => { const p = partie(); p.lis(4000); return p; };
/* flash : tout est blanc, l'icône se devine à peine (valeurs relevées sur la vidéo simulée) */
const FLASH = i => i === 6 ? { spike: false, spv: .22, spc: 151 } : { spc: 255 }, LACHE = c => i => i === 6 ? { spike: false, spv: 0, spc: c } : { spc: c };
{ const p = depart(); ok(p.qui() === 6, 'porteur reconnu'); }
{ const p = depart(), d = p.lis(3400, FLASH); ok(d === null, `flash de 3,4 s : le porteur reste (${d === null ? 'oui' : 'perdu après ' + d + ' ms'})`); p.lis(500); ok(p.qui() === 6, 'après le flash : toujours lui'); }
{ const p = depart(); let vu = true; for (let k = 0; k < 4; k++) { if (p.lis(900, FLASH) !== null) vu = false; p.lis(600); } ok(vu, 'quatre flashs de suite : il ne clignote pas'); }
{ const p = depart(), d = p.lis(2000, LACHE(60)); ok(d !== null && d <= 500, `spike lâché, décor sombre : enlevé en une demi-seconde (${d} ms)`); }
{ const p = depart(), d = p.lis(8000, LACHE(230)); ok(d !== null && d <= 5500, `spike lâché, décor blanc : enlevé quand même (${d} ms)`); }
{ const p = depart(); p.lis(1500, LACHE(255)); const d = p.lis(2000, LACHE(60)); ok(p.qui() < 0 && d !== null && d <= 500, `spike lâché pendant un flash : enlevé une demi-seconde après le flash (${d} ms)`); }
{ const p = depart(), d = p.lis(2000, i => i === 6 ? { alive: false, bar: 0, hp: null, spike: false, spv: 0, spc: 230 } : { spc: 230 }); ok(d !== null && d <= 500, `porteur tué, décor blanc : enlevé en une demi-seconde (${d} ms)`); }
{ const p = depart(), d = p.lis(1500, i => i === 8 ? { spike: true, spv: .9, spc: 230 } : i === 6 ? { spike: false, spv: 0, spc: 230 } : { spc: 230 }); ok(p.qui() === 8 && d <= 200, `spike donné à un autre, décor blanc : suivi tout de suite (${d} ms)`); }
{ const p = depart(), d = p.lis(1500, FLASH, { planted: true }); ok(p.S.T.planted && p.qui() < 0 && d <= 300, `spike posé pendant un flash : plus de porteur (${d} ms)`); }
{ const p = depart(), sans = i => ({ spc: undefined, ...(i === 6 ? { spike: false, spv: 0 } : {}) }), d = p.lis(2000, sans); ok(d !== null && d <= 500, `clarté du décor inconnue : comme avant (${d} ms)`); }
console.log(rate ? `\n${rate} test(s) en échec` : '\nTout est bon'); process.exit(rate ? 1 : 0);

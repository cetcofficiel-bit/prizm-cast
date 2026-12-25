/* Banc d'essai : rejoue une vidéo d'observateur dans le vrai lecture.js et le vrai Suivi(), et compare à une annotation.
   node outils/banc/banc.js match.mp4 [match.txt] [--de 0] [--a 600] [--pas 50] [--cadences 100,200,400] [--gigue 0] [--relecture 0] [--tirages 1] [--detail] [--json fichier]
     --pas       une image lue toutes les … ms de vidéo (les cadences testées en sont des multiples)
     --gigue     erreur de date ajoutée à chaque image, au hasard entre 0 et … ms (l'image est datée en retard, comme aujourd'hui)
     --relecture 0  sans la relecture immédiate de lecture.js (faite un --pas après une lecture qui a changé). Une version de lecture.js qui ne l'a pas est jouée sans
     --tirages 10  refait tout 10 fois avec un rythme de lecture légèrement irrégulier (au hasard, reproductible) : lisse les écarts dus à l'instant exact où tombe une lecture
     --detail    liste chaque événement raté, en retard ou inventé
   Sans annotation : affiche ce que le code croit voir, à corriger à la main pour faire l'annotation.
   Les lectures sont gardées dans le dossier temporaire : relancer avec d'autres réglages ne prend que quelques secondes. */
'use strict';
const { chromium } = require('playwright'), { spawn, execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), crypto = require('crypto'), C = require('./commun.js');
const opt = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, a2 = process.argv.slice(2).filter((x, i, a) => !x.startsWith('--') && !(i && a[i - 1].startsWith('--') && a[i - 1] !== '--detail'));
const Suivi = C.suivi();
const sec = s => { const p = String(s).split(':').map(Number); return p.reduce((a, x) => a * 60 + x, 0); }, tps = t => `${t / 60 | 0}:${(t % 60).toFixed(2).padStart(5, '0')}`, q = C.q;

/* ---------- 1. lecture : la vidéo est coupée en morceaux, un navigateur par morceau ---------- */
async function lectures(video, pas, de, a) {
  const st = fs.statSync(video), cle = crypto.createHash('md5').update([path.resolve(video), st.size, st.mtimeMs, pas, de, a, fs.readFileSync(path.join(C.RACINE, 'lecture.js'))].join()).digest('hex').slice(0, 12), f = path.join(C.CACHE, cle + '.jsonl');
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(JSON.parse);
  const K = Math.max(1, Math.min(8, require('os').cpus().length)), D = (a - de) / K, ag = await C.agents(), t0 = Date.now();
  const lots = await Promise.all([...Array(K)].map(async (_, k) => {
    const img = {}, { s, base } = await C.serveur(n => img[n]), b = await chromium.launch(), p = await C.lecteur(b, base, ag), out = [], deb = Math.ceil((de + k * D) * 1000 / pas) * pas, fin = de + (k + 1) * D;
    const ff = spawn('ffmpeg', ['-v', 'error', '-ss', deb / 1000, '-i', video, '-t', fin - deb / 1000, '-an', '-vf', `fps=${1000 / pas}:round=near,scale=1280:720:flags=bilinear`, '-c:v', 'mjpeg', '-q:v', '2', '-pix_fmt', 'yuvj420p', '-f', 'image2pipe', '-'], { stdio: ['ignore', 'pipe', 'inherit'] }); let buf = Buffer.alloc(0), n = 0;
    for await (const d of ff.stdout) { buf = Buffer.concat([buf, d]); for (;;) { const e = buf.indexOf(Buffer.from([0xff, 0xd9, 0xff, 0xd8])); if (e < 0) break; await une(buf.subarray(0, e + 2)); buf = buf.subarray(e + 2); } } if (buf.length > 100) await une(buf);
    async function une(j) { const t = deb + n * pas, i = 'i' + n++; img[i] = Buffer.from(j); const r = await p.evaluate(([u, t]) => lit(u, t), ['/img/' + i, t]); delete img[i]; r.t = t; out.push(r); }
    const err = await p.evaluate(() => erreurs); if (err.length) console.log('erreurs du Worker :', err.slice(0, 3)); await b.close(); s.close(); return out; }));
  const R = lots.flat(); fs.writeFileSync(f, R.map(x => JSON.stringify(x)).join('\n')); console.log(`${R.length} images lues en ${((Date.now() - t0) / 1000).toFixed(0)} s ; lecture dans le Worker : médiane ${q(R.map(r => r.ms), .5).toFixed(0)} ms, p95 ${q(R.map(r => r.ms), .95).toFixed(0)} ms, max ${Math.max(...R.map(r => r.ms)).toFixed(0)} ms`); return R;
}

/* ---------- 2. annotation → ce qui est vrai à chaque instant ---------- */
const PL = [...Array(10)].map((_, i) => (i < 5 ? 'g' : 'd') + (i % 5 + 1)), at = p => { const i = PL.indexOf(p); if (i < 0) throw Error('joueur inconnu : ' + p); return i; };
function verite(txt) {
  const V = {}, met = (k, t, v) => { const L = V[k] = V[k] || []; if (!L.length || L[L.length - 1].v !== v) L.push({ t, v }); }, trous = []; let sc = [0, 0], ch = [], fin = 1e9, trou = null, nb = {}; const hp = Array(10).fill(100);
  txt.split('\n').forEach((l, n) => { l = l.replace(/#.*/, '').trim(); if (!l) return; const [h, k, ...r] = l.split(/\s+/), t = sec(h) * 1000, v = r.join(' '); nb[k] = 1; try {
    if (k === 'score') { sc = v.split('-').map(Number); met('score', t, sc.join('-')); } else if (k === 'gagne') { sc[v === 'g' ? 0 : 1]++; met('score', t, sc.join('-')); }
    else if (k === 'chrono') ch.push([t, sec(v)]); else if (k === 'spike') { met('spike', t, true); ch.push([t, null]); } else if (k === 'achats') { met('spike', t, false); met('achats', t, true); PL.forEach((p, i) => { met('mort ' + p, t, false); met('vie ' + p, t, hp[i] = 100); }); }
    else if (k === 'round') met('achats', t, false); else if (k === 'mort') { at(v); met('mort ' + v, t, true); met('vie ' + v, t, undefined); } else if (k === 'vivant') { met('mort ' + v, t, false); met('vie ' + v, t, 100); } else if (k === 'vie') { at(r[0]); met('vie ' + r[0], t, +r[1]); }
    else if (k === 'ulti') { at(r[0]); met('ulti ' + r[0], t, r[1] !== 'non'); } else if (k === 'obs') met('observé', t, v === '-' ? -1 : at(v)); else if (k === 'porteur') met('porteur', t, v === '-' ? -1 : at(v)); else if (k === 'attaque') met('attaque', t, v === 'g' ? 'l' : 'r');
    else if (k === 'ignore') trou = t; else if (k === 'reprend') { trous.push([trou, t]); trou = null; } else if (k === 'fin') fin = t; else if (!['gauche', 'droite', 'soin'].includes(k)) throw Error('mot inconnu : ' + k); } catch (e) { console.log(`annotation, ligne ${n + 1} : ${e.message}`); process.exit(1); } });
  if (trou !== null) trous.push([trou, 1e12]); if (!nb.vie) Object.keys(V).filter(k => k.startsWith('vie')).forEach(k => delete V[k]); if (!nb.ulti) Object.keys(V).filter(k => k.startsWith('ulti')).forEach(k => delete V[k]); if (!nb.mort) Object.keys(V).filter(k => k.startsWith('mort')).forEach(k => delete V[k]);
  return { V, ch, fin, dehors: t => t > fin || trous.some(([a, b]) => t >= a - 200 && t <= b + 3000) };
}
/* ce que le code croit, pour les mêmes informations */
const croit = (T, k) => { const [a, b] = k.split(' '), s = b && T.slots[at(b)]; return a === 'score' ? T.score && T.score.l + '-' + T.score.r : a === 'spike' ? T.planted : a === 'achats' ? T.achat : a === 'mort' ? !s.alive : a === 'vie' ? Math.round(s.hp * 100) : a === 'ulti' ? s.ult : a === 'observé' ? T.slots.findIndex(x => x.on) : a === 'porteur' ? T.slots.findIndex(x => x.spike) : T.atk; };
const pareil = (k, a, b) => k.startsWith('vie') ? Math.abs(a - b) <= 6 : a === b, a0 = L => t => { let v; for (const e of L) { if (e.t > t) break; v = e.v; } return v; };

/* ---------- 3. suivi à une cadence donnée, et comparaison ---------- */
function essai(R, Vt, pas, cad, dec, gigue, tirage = 0) {
  const S = Suivi(), T = S.T, D = {}, ev = [], K = Vt ? Object.keys(Vt.V) : ['score', 'spike', 'achats', 'attaque', 'observé', 'porteur', ...PL.flatMap(p => ['mort ' + p, 'ulti ' + p])], heure = []; let g = 7 + dec + 1000 * tirage; const al = () => (g = (g * 16807) % 2147483647) / 2147483647, m = cad / pas, vrai = Vt && (t => { let c = null; for (const x of Vt.ch) { if (x[0] > t) break; c = x; } return c && c[1] !== null ? Math.max(0, c[1] - (t - c[0]) / 1000) : null; });
  const sig = opt('relecture', '1') !== '0' && C.signe(); let av = '', vif = false, j = dec;
  for (let i = dec; i < R.length; i = j) { const r = R[i]; j = i + m; if (sig) { const z = sig(r.lu); vif = !vif && av !== '' && z !== av && (r.lu.planted || r.lu.time[1] > .8 || r.lu.slots.filter(s => s.ok).length > 1); if (vif) j = i + 1; av = z; } if (tirage && al() < .1) j += al() < .5 && j > i + 1 ? -1 : 1; const { ev: e } = S.push(r.lu, r.t + gigue * al(), r.bas, r.tab, r.hist); e.forEach(x => ev.push({ t: r.t, k: x.kind }));
    for (const k of K) { const v = croit(T, k), L = D[k] = D[k] || []; if (!L.length || L[L.length - 1].v !== v) L.push({ t: r.t, v }); }
    if (Vt && !T.planted && T.time) for (let t = r.t; t < (R[j] || r).t; t += pas) if (!Vt.dehors(t) && vrai(t) !== null) heure.push(sec(T.time) - Math.ceil(vrai(t))); }
  if (!Vt) return { D, ev }; const res = {};
  for (const k of K) { const nom = k.split(' ')[0], o = res[nom] = res[nom] || { n: 0, delais: [], tards: [], rates: [], faux: [], tFaux: 0, tTot: 0 }, L = Vt.V[k].filter(e => e.t <= Vt.fin), d = D[k] || [], lu = a0(d);
    L.forEach((e, i) => { if (e.v === undefined || e.t < R[0].t + 1500 || Vt.dehors(e.t)) return; const fin = Math.min(L[i + 1] ? L[i + 1].t : 1e12, e.t + 6000); if (L[i + 1] && L[i + 1].t - e.t < 1500) return;   // changement trop bref pour être jugé
      o.n++; const t = [e, ...d].map(x => x.t).concat(e.t).filter(t => t >= e.t && t < fin).sort((a, b) => a - b).find(t => lu(t) !== undefined && pareil(k, lu(t), e.v)); if (t === undefined) o.rates.push([e.t, k, e.v]); else { const r = t === e.t && !d.some(x => x.t === t) ? 0 : t - e.t; o.delais.push(r); if (r > 500) o.tards.push([e.t, k, e.v, r]); } });
    if (nom !== 'vie') d.slice(1).forEach(x => { if (Vt.dehors(x.t) || x.t < 3000) return; const ok = L.some((e, i) => pareil(k, e.v, x.v) && x.t >= e.t - 100 && x.t <= (L[i + 1] ? L[i + 1].t : 1e12) + 1000); if (!ok) o.faux.push([x.t, k, x.v]); });
    const v = a0(L); for (let t = Math.max(3000, R[0].t); t < Math.min(Vt.fin, R[R.length - 1].t); t += 100) { if (Vt.dehors(t) || v(t) === undefined) continue; o.tTot++; if (!pareil(k, lu(t), v(t)) && v(t) === v(t - 1000)) o.tFaux++; } }
  return { res, heure, ev };
}
(async () => {
  const [video, ann] = a2; if (!video) { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].slice(3)); process.exit(1); }
  const duree = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]), pas = +opt('pas', 50), de = +opt('de', 0), a = Math.min(duree, +opt('a', duree)), R = await lectures(video, pas, de, a);
  if (!ann) { const { D } = essai(R, null, pas, Math.max(100, pas), 0, 0), L = Object.entries(D).flatMap(([k, l]) => l.slice(k === 'score' || k === 'attaque' ? 0 : 1).map(e => { const [n, p] = k.split(' '); return { t: e.t, s: n === 'score' ? `score  ${e.v}` : n === 'spike' ? (e.v ? 'spike' : '# spike disparu') : n === 'achats' ? (e.v ? 'achats' : 'round') : n === 'mort' ? `${e.v ? 'mort' : '# vivant'}  ${p}` : n === 'ulti' ? `ulti  ${p}${e.v ? '' : ' non'}` : n === 'attaque' ? `attaque  ${e.v === 'l' ? 'g' : 'd'}` : `${n === 'observé' ? 'obs' : n}  ${e.v < 0 ? '-' : PL[e.v]}` }; }));
    return console.log('# brouillon fait par le code actuel : à corriger en regardant la vidéo\n' + L.sort((x, y) => x.t - y.t).filter(x => !/null/.test(x.s)).map(x => `${tps(x.t / 1000)}  ${x.s}`).join('\n')); }
  const J = {}, Vt = verite(fs.readFileSync(ann, 'utf8')), min = (R[R.length - 1].t - R[0].t) / 60000;
  for (const cad of String(opt('cadences', '100,200,400')).split(',').map(Number)) {
    const tir = +opt('tirages', 1), m = cad / pas * tir, X = [...Array(m)].map((_, d) => essai(R, Vt, pas, cad, d % (cad / pas), +opt('gigue', 0), tir > 1 ? 1 + Math.floor(d * pas / cad) : 0)), noms = Object.keys(X[0].res); console.log(`\n=== une lecture toutes les ${cad} ms (${m} décalages, ${min.toFixed(1)} min) — délais comptés depuis l'événement réel, hors capture et affichage`);
    console.log('information     événements  médiane     p95     max   ratés   inventés/map(40 min)  temps faux');
    J[cad] = {}; for (const n of noms) { const o = X.map(x => x.res[n]), d = o.flatMap(x => x.delais), N = o.reduce((s, x) => s + x.n, 0), f = o.reduce((s, x) => s + x.faux.length, 0) / m, tf = o.reduce((s, x) => s + x.tFaux, 0) / o.reduce((s, x) => s + x.tTot, 0), F = v => v === null ? '      -' : String(Math.round(v)).padStart(5) + ' ms';
      J[cad][n] = { m, delais: d, n: N, rates: o.reduce((s, x) => s + x.rates.length, 0), faux: o.reduce((s, x) => s + x.faux.length, 0), tFaux: o.reduce((s, x) => s + x.tFaux, 0), tTot: o.reduce((s, x) => s + x.tTot, 0), par: o.map(x => [x.tFaux, x.tTot, x.faux.length, x.rates.length]) };
      console.log(`${n.padEnd(14)} ${String(Math.round(N / m)).padStart(9)}  ${F(q(d, .5))} ${F(q(d, .95))} ${F(d.length ? Math.max(...d) : null)} ${(N ? 100 * o.reduce((s, x) => s + x.rates.length, 0) / N : 0).toFixed(1).padStart(6)} % ${(f * 40 / min).toFixed(1).padStart(14)}         ${(100 * tf).toFixed(2).padStart(6)} %`); }
    const h = X.flatMap(x => x.heure); J[cad].chrono = { n: h.length, faux: h.filter(x => x).length, loin: h.filter(x => Math.abs(x) > 1).length }; if (h.length) console.log(`chrono : juste ${(100 * h.filter(x => !x).length / h.length).toFixed(1)} %, à une seconde près ${(100 * h.filter(x => Math.abs(x) <= 1).length / h.length).toFixed(1)} %`);
    if (process.argv.includes('--detail')) for (const n of noms) { const o = X[0].res[n]; o.rates.forEach(([t, k, v]) => console.log(`  raté     ${tps(t / 1000)} ${k} → ${v}`)); o.tards.forEach(([t, k, v, r]) => console.log(`  tard     ${tps(t / 1000)} ${k} → ${v} (${Math.round(r)} ms)`)); o.faux.forEach(([t, k, v]) => console.log(`  inventé  ${tps(t / 1000)} ${k} → ${v}`)); }
  }
  if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify({ min, ms: R.map(r => r.ms), cad: J }));
})();

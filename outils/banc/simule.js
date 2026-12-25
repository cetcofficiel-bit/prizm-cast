/* Fabrique une vidéo de match simulée et son annotation, pour vérifier le banc et comparer des réglages.
   Plus dure que tests/jeu.js : vrais portraits, décors de maps qui bougent, coupes de caméra, flashs, compression vidéo. Ce n'est PAS du vrai Valorant : ça ne remplace pas une vraie vidéo.
   node outils/banc/simule.js sortie.mp4 [--rounds 6] [--graine 1]        → sortie.mp4 et sortie.txt */
'use strict';
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path'), C = require('./commun.js');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : +process.argv[i + 1]; }, OUT = process.argv[2], FPS = 30, N = arg('rounds', 6), G0 = arg('graine', 1);
if (!OUT) { console.log('node outils/banc/simule.js sortie.mp4 [--rounds 6] [--graine 1]'); process.exit(1); }
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
/* ---------- scénario : une liste d'événements datés, au format d'annotation du banc ---------- */
function scenario(noms) {
  const r = rnd(1000 + G0 * 7919), L = [], add = (t, k, v = '') => L.push([Math.round(t * FPS) / FPS, k, v]), P = i => (i < 5 ? 'g' : 'd') + (i % 5 + 1), pick = a => a[r() * a.length | 0];
  const ag = [...noms]; for (let i = ag.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [ag[i], ag[j]] = [ag[j], ag[i]]; }
  let t = 0; const sc = [3, 2]; const atk = 1; add(0, 'gauche', ag.slice(0, 5).join(' ')); add(0, 'droite', ag.slice(5, 10).join(' ')); add(0, 'score', sc.join('-')); add(0, 'attaque', 'd');
  for (let n = 0; n < N; n++) {
    add(t, 'achats'); add(t, 'chrono', '0:10'); let por = 5 + (r() * 5 | 0); add(t, 'porteur', P(por)); for (let i = 0; i < 10; i++) if (n && r() < .15) add(t + .5, 'ulti', P(i)); add(t + .2, 'obs', P(r() * 10 | 0));
    t += 10; add(t, 'round'); add(t, 'chrono', '1:40'); const viv = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), t0 = t; let pose = false, gagne = -1, tp = 0, obsT = t + 2;
    while (gagne < 0) {
      t += .35 + r() * 5; while (obsT < t) { add(obsT, 'obs', P(pick([...viv]))); obsT += 1.5 + r() * 5; }
      const cible = pick([...viv]), h = 10 + (r() * 80 | 0);
      if (r() < .35) { add(t, 'vie', P(cible) + ' ' + h); if (r() < .3) { add(t + .8, 'soin', P(cible)); add(t + .8, 'vie', P(cible) + ' ' + Math.min(100, h + 30)); add(t + 2.4, 'soin', P(cible) + ' non'); t += 2.5; } }
      else if (r() < .12) add(t, 'ulti', P(cible) + (r() < .5 ? '' : ' non'));
      else if (!pose && t - t0 > 12 && r() < .3) { pose = true; tp = t; add(t, 'porteur', '-'); add(t, 'spike'); }
      else { viv.delete(cible); add(t, 'mort', P(cible)); if (cible === por && !pose) { const a = [...viv].filter(i => i > 4); if (a.length) { por = pick(a); add(t, 'porteur', '-'); add(t + 1.2, 'porteur', P(por)); t += 1.3; } } }
      const g = [...viv].filter(i => i < 5).length, d = viv.size - g; if (!d && !pose) gagne = 0; else if (!d) { t += 2; gagne = 0; } else if (!g) gagne = 1; else if (pose && t - tp > 30) gagne = r() < .5 ? 0 : 1;
    }
    t += .1; sc[gagne]++; add(t, 'gagne', gagne ? 'd' : 'g'); add(t, 'porteur', '-'); if (!pose) add(t, 'chrono', '0:07'); t += 7;
  }
  add(t, 'fin'); return { L: L.sort((a, b) => a[0] - b[0]), ag, T: t };
}
/* ---------- dessin, dans la page ---------- */
async function prepare([CH, ag, evs, maps]) {
  const X = [310, 354, 398, 442, 486, 794, 838, 882, 926, 970], c = new OffscreenCanvas(1280, 720), g = c.getContext('2d', { willReadFrequently: true }), im = async (u, o) => createImageBitmap(await (await fetch(u)).blob(), o);
  const dig = (k, w, h) => { const b = Uint8Array.from(atob(CH[k]), x => x.charCodeAt(0)); return [...Array(10)].map((_, d) => { const q = new OffscreenCanvas(w, h), z = q.getContext('2d'), i = z.createImageData(w, h); for (let n = 0; n < w * h; n++) { i.data.fill(255, n * 4, n * 4 + 3); i.data[n * 4 + 3] = b[d * w * h + n]; } z.putImageData(i, 0, 0); return q; }); };
  const DS = dig('s', 13, 18), DT = dig('t', 15, 22), face = await Promise.all(ag.map(f => im('/icone/' + f, { resizeWidth: 27, resizeHeight: 27, resizeQuality: 'high' }))), M = await Promise.all(maps.map(m => im('/assets/maps/' + m, { resizeWidth: 1600, resizeHeight: 900, resizeQuality: 'medium' })));
  const rnd = s => { let v = (s * 48271) % 2147483647 || 1; return () => (v = (v * 16807) % 2147483647) / 2147483647; }, sec = s => { const [a, b] = s.split(':'); return +a * 60 + +b; }, at = p => (p[0] === 'g' ? 0 : 5) + +p[1] - 1;
  const los = (x, y, r) => { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); };
  window.etat = t => {   // état du match à l'instant t
    const s = { score: [0, 0], ch: null, spike: false, obs: -1, por: -1, atk: 1, p: [...Array(10)].map(() => ({ hp: 1, mort: -1, ult: false, soin: false })) };
    for (const [e, k, v] of evs) { if (e > t + 1e-6) break;
      if (k === 'score') s.score = v.split('-').map(Number); else if (k === 'gagne') s.score[v === 'g' ? 0 : 1]++; else if (k === 'chrono') s.ch = [sec(v), e]; else if (k === 'spike') s.spike = true; else if (k === 'achats') { s.spike = false; s.p.forEach(p => { p.hp = 1; p.mort = -1; p.soin = false; }); }
      else if (k === 'mort') s.p[at(v)].mort = e; else if (k === 'vie') { const [a, b] = v.split(' '); s.p[at(a)].hp = b / 100; } else if (k === 'soin' || k === 'ulti') { const [a, b] = v.split(' '); s.p[at(a)][k === 'soin' ? 'soin' : 'ult'] = b !== 'non'; } else if (k === 'obs') s.obs = v === '-' ? -1 : at(v); else if (k === 'porteur') s.por = v === '-' ? -1 : at(v); }
    return s; };
  window.dessine = async t => {
    const s = etat(t); let i = 0, a = 0, r = rnd(17); for (;;) { const d = 1.2 + r() * 5; if (a + d > t) break; a += d; i++; }   // plan de caméra n° i, commencé à a
    const q = rnd(101 + i * 37), m = M[q() * M.length | 0], z = 1.4 + q() * 2.2, w = m.width / z, h = w * 9 / 16, x0 = q() * (m.width - w), y0 = q() * (m.height - h), vx = (q() - .5) * m.width * .25, vy = (q() - .5) * m.height * .1, u = t - a, cl = (v, b) => Math.max(0, Math.min(b, v));
    g.globalAlpha = 1; const lum = .55 + q() * 1.1; g.drawImage(m, cl(x0 + vx * u, m.width - w), cl(y0 + vy * u, m.height - h), w, h, 0, 0, 1280, 720); g.fillStyle = lum < 1 ? `rgba(0,0,0,${1 - lum})` : `rgba(255,255,255,${(lum - 1) * .8})`; g.fillRect(0, 0, 1280, 720);
    if (q() < .18) { const f = Math.max(0, 1 - Math.max(0, u - .5) / 1.2); g.fillStyle = `rgba(255,255,255,${f})`; g.fillRect(0, 0, 1280, 720); }   // flash
    const col = k => k === s.atk ? 'rgba(200,60,70,.6)' : 'rgba(40,150,110,.6)'; g.fillStyle = col(0); g.fillRect(270, 21, 248, 23); g.fillStyle = col(1); g.fillRect(762, 21, 248, 23);
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(262, 11.5); g.lineTo(560, 11.5); g.moveTo(720, 11.5); g.lineTo(1018, 11.5); g.stroke(); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(520, 20, 56, 26); g.fillRect(704, 20, 56, 26);
    const num = (v, u, t, o, y) => { v = String(v); if (v.length > 1) { g.drawImage(DS[v[0]], t - 6.5, y - 9); g.drawImage(DS[v[1]], o - 6.5, y - 9); } else g.drawImage(DS[v], u - 6.5, y - 9); }; num(s.score[0], 548.5, 543, 554, 34); num(s.score[1], 731.5, 726, 737, 33);
    if (s.spike) { g.fillStyle = '#c8101c'; g.beginPath(); g.moveTo(612, 8); g.lineTo(670, 8); g.lineTo(641, 61); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(641, 27, 9, 0, 7); g.stroke(); }
    else { const v = Math.max(0, Math.ceil(s.ch[0] - (t - s.ch[1]) - 1e-6)), k = `${v / 60 | 0}${String(v % 60).padStart(2, '0')}`; g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(606, 18, 70, 28); [623.5, 641.5, 653.5].forEach((x, i) => g.drawImage(DT[k[i]], x - 7.5, 20)); g.fillStyle = '#fff'; g.fillRect(631, 25, 2, 3); g.fillRect(631, 35, 2, 3); }
    s.p.forEach((p, k) => { const x = X[k], R = k > 4, m = p.mort >= 0 ? t - p.mort : -1; const tete = () => { g.save(); if (R) { g.translate(2 * x, 0); g.scale(-1, 1); } g.drawImage(face[k], x - 13 + (R ? 0 : 1), 20); g.restore(); };
      if (m > .7) { g.globalAlpha = .12; tete(); g.globalAlpha = 1; return; }
      if (p.ult) { g.fillStyle = 'rgba(225,215,110,.75)'; g.fillRect(x - 14, 12, 28, 35); }
      tete(); if (m >= 0) { g.strokeStyle = 'rgba(240,50,40,.95)'; g.lineWidth = 3; g.beginPath(); g.arc(x, 33, 8, 0, 7); g.moveTo(x - 10, 23); g.lineTo(x + 10, 43); g.moveTo(x + 10, 23); g.lineTo(x - 10, 43); g.stroke(); return; }   // croix de l'élimination, durée supposée
      const b0 = x + (R ? -13.6 : -12.82); g.fillStyle = 'rgba(239,247,254,.68)'; g.fillRect(b0, 50, 26.9, 5); g.fillStyle = p.soin ? '#5ff6ac' : p.hp < .5 ? '#c85a66' : '#fff'; g.fillRect(b0, 50, 26.9 * p.hp, 5);
      if (k === s.por) { const tr = (w, h, y, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.lineTo(x + w - 7, y + h); g.lineTo(x - w + 7, y + h); g.fill(); }, rd = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, 70, r, 0, 7); g.fill(); }; tr(16, 19, 59, '#9aa0a8'); tr(14.5, 18, 60, '#15171c'); tr(13, 17, 61.5, '#fff'); rd(6.5, '#15171c'); rd(4.5, '#aaa'); rd(3, '#15171c'); } });
    if (s.obs >= 0) { const x = X[s.obs]; g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 1.6; los(x, 11.5, 5); g.stroke(); los(x - 8.5, 11.5, 2.4); g.fill(); los(x + 8.5, 11.5, 2.4); g.fill(); }
    const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: .93 })).arrayBuffer()); let o = ''; for (let i = 0; i < b.length; i += 8192) o += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(o); };
}
(async () => {
  const L = await C.agents(), sc = scenario(L.map(a => a.name.replace(/\W/g, ''))), { s, base } = await C.serveur(), K = 4, navs = await Promise.all([...Array(K)].map(() => chromium.launch())), total = Math.floor(sc.T * FPS), maps = fs.readdirSync(path.join(C.RACINE, 'assets/maps'));
  const CH = JSON.parse(fs.readFileSync(path.join(C.RACINE, 'tests/chiffres.json'), 'utf8')), pages = await Promise.all(navs.map(async b => { const p = await (await b.newContext()).newPage(); await p.goto(base + 'vide.html'); await p.evaluate(prepare, [CH, sc.ag.slice(0, 10).map(n => n + '.png'), sc.L, maps]); return p; }));
  fs.writeFileSync(OUT.replace(/\.\w+$/, '') + '.txt', '# simulation ' + G0 + '\n' + sc.L.map(([t, k, v]) => `${t / 60 | 0}:${(t % 60).toFixed(2).padStart(5, '0')}  ${k}  ${v}`.trim()).join('\n') + '\n');
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', OUT], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < total; i += K * 8) { const lot = await Promise.all(pages.map((p, k) => p.evaluate(async T => { const o = []; for (const t of T) o.push(await dessine(t)); return o; }, [...Array(8)].map((_, j) => i + k * 8 + j).filter(n => n < total).map(n => n / FPS)))); for (const x of lot.flat()) if (!ff.stdin.write(Buffer.from(x, 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await Promise.all(navs.map(b => b.close())); s.close(); console.log(`${OUT} : ${sc.T.toFixed(0)} s, ${N} rounds, ${sc.L.length} événements`);
})();

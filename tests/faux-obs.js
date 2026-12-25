/* Outils communs aux tests tests/lecture-*.js : un faux OBS qu'on peut ralentir ou mettre en panne, et une page overlay (avec la régie) qui le lit.
   La partie dessinée et la fausse liaison sont celles de tests/jeu.js. Pas de serveur à lancer. */
'use strict';
const { chromium } = require('playwright'), http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const RACINE = process.env.RACINE || path.join(__dirname, '..'), KEY = 'essai', wait = ms => new Promise(r => setTimeout(r, ms)), sha = s => crypto.createHash('sha256').update(s).digest('base64');
const JEU = fs.readFileSync(path.join(__dirname, 'jeu.js'), 'utf8'), entre = (a, b) => { const i = JEU.indexOf(a), j = JEU.indexOf(b, i); if (i < 0 || j < 0) throw Error('tests/jeu.js a changé : « ' + a + ' » introuvable'); return JEU.slice(i + a.length, j); };
const dessin = new Function('CH', entre('function dessin(CH) {', '\n}\n')), LIAISON = entre('const FAKE = `', '`;');
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.ogg': 'audio/ogg' };
const G = ['Jett', 'Omen', 'Sova', 'Cypher', 'Raze'], D = ['Neon', 'Viper', 'Fade', 'Sage', 'Yoru'], ATTENTE = 15000;
function frame(s) {
  const b = Buffer.from(s), h = b.length < 126 ? Buffer.from([0x81, b.length]) : b.length < 65536 ? Buffer.from([0x81, 126, b.length >> 8, b.length & 255]) : Buffer.concat([Buffer.from([0x81, 127, 0, 0, 0, 0]), (() => { const l = Buffer.alloc(4); l.writeUInt32BE(b.length); return l; })()]);
  return Buffer.concat([h, b]);
}

module.exports = async function banc(nom = '') {
  let fails = 0; const now = () => performance.timeOrigin + performance.now(), errs = [];
  const T = { G, D, wait, now, errs, ok: (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + nom + m); if (!c) fails++; return c; } };

  /* ---------- faux OBS ----------
     delai : temps de réponse en ms ; perd : captures à laisser sans réponse ; refuse : captures à refuser ; sourd : plus aucune réponse, même sur une connexion neuve ; image() : l'image à donner (ou une promesse), prise à la demande et rendue après le délai ;
     prises : heure de chaque capture demandée ; ouvertures : connexions reçues ; stats : images rendues et sautées, comme GetStats */
  const O = T.obs = { delai: 25, perd: 0, refuse: 0, code: 702, sourd: false, image: () => '', sources: [{ inputName: 'Valorant', inputKind: 'game_capture' }], prises: [], demandes: {}, ouvertures: 0, stats: { t0: Date.now(), sautees: 0 } };
  const srv = http.createServer().on('upgrade', (q, so) => {
    O.ouvertures++; so.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
    const send = o => { if (so.writable && !O.sourd) so.write(frame(JSON.stringify(o))); }; let buf = Buffer.alloc(0); so.on('error', () => {}); send({ op: 0, d: { rpcVersion: 1, authentication: { salt: 's', challenge: 'c' } } });
    so.on('data', d => { buf = Buffer.concat([buf, d]); for (;;) {
      if (buf.length < 6) return; let l = buf[1] & 127, o = 2; if (l === 126) { l = buf.readUInt16BE(2); o = 4; } if (buf.length < o + 4 + l) return;
      const k = buf.subarray(o, o + 4), p = Buffer.from(buf.subarray(o + 4, o + 4 + l)).map((x, i) => x ^ k[i & 3]), op = buf[0] & 15; buf = buf.subarray(o + 4 + l); if (op === 8) return so.end(); if (op !== 1) continue; const m = JSON.parse(p.toString());
      if (m.op === 1) { send({ op: 2, d: { negotiatedRpcVersion: 1 } }); continue; } if (m.op !== 6) continue;
      const t = m.d.requestType, r = { requestType: t, requestId: m.d.requestId, requestStatus: { result: true, code: 100 } }; O.demandes[t] = (O.demandes[t] || 0) + 1;
      if (t === 'GetInputList') r.responseData = { inputs: O.sources };
      else if (t === 'GetStats' && O.stats) { const n = Math.round((Date.now() - O.stats.t0) * .06); r.responseData = { renderTotalFrames: n, renderSkippedFrames: O.stats.sautees, outputTotalFrames: n, outputSkippedFrames: O.stats.encodeur || 0, activeFps: 60, averageFrameRenderTime: 4, cpuUsage: 5 }; }
      else if (t === 'GetSourceScreenshot') { O.prises.push(now()); if (O.perd > 0) { O.perd--; continue; } const im = O.refuse > 0 ? (O.refuse--, '') : O.image(); Promise.all([im, new Promise(f => setTimeout(f, O.delai))]).then(([im]) => { if (im) r.responseData = { imageData: im }; else r.requestStatus = { result: false, code: O.code }; send({ op: 7, d: r }); }); continue; }
      else r.requestStatus = { result: false, code: 204 };
      send({ op: 7, d: r }); } });
  });

  /* ---------- pages : le dépôt, avec de quoi y mettre un bug exprès (T.fichiers) ou bloquer les icônes (T.icones) ---------- */
  T.fichiers = {}; T.icones = T.agents = true;   // T.fichiers['lecture.js'] = texte => texte modifié, ou null : fichier introuvable
  const web = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(RACINE, path.normalize(u)), n = path.basename(u), t = T.fichiers[n]; if (u === '/vide.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html>'); } if (u === '/film.webm') { r.writeHead(200, { 'content-type': 'video/webm' }); return r.end(T.film); }
    if (!f.startsWith(RACINE) || t === null || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(t ? t(b.toString()) : b); });
  await Promise.all([new Promise(r => srv.listen(0, '127.0.0.1', r)), new Promise(r => web.listen(0, '127.0.0.1', r))]); const base = `http://127.0.0.1:${web.address().port}/`;
  const nav = await chromium.launch(), d = await nav.newPage(), pages = []; await d.goto(base + 'vide.html'); await d.evaluate(`(${dessin.toString().replace(/^function anonymous/, 'function')})(${fs.readFileSync(path.join(__dirname, 'chiffres.json'), 'utf8')})`);
  const icon = {}; for (const n of [...G, ...D]) icon[n] = Buffer.from((await d.evaluate(n => visage(n, 270).toDataURL(), n)).split(',')[1], 'base64');
  /* une image de la partie : T.dessine({ score, time, p, on, spike, vide… }) ; joueurs par défaut : G à gauche, D à droite, tous en vie */
  T.dessine = s => d.evaluate(s => partie(s), { atk: 'r', score: [3, 2], time: 75, on: 0, p: [...G, ...D].map(a => ({ a })), ...s });
  T.joueurs = f => [...G, ...D].map((a, i) => ({ a, ...f(i) }));
  async function page(url, vp, init) {
    const c = await nav.newContext({ viewport: vp }), cors = { 'access-control-allow-origin': '*' };
    await c.route('**/vendor/supabase.js*', r => r.fulfill({ contentType: 'text/javascript', body: LIAISON }));
    await c.route('https://valorant-api.com/v1/**', r => T.agents && r.fulfill({ headers: cors, json: { data: r.request().url().includes('/agents') ? [...G, ...D].map(n => ({ displayName: n, displayIcon: `https://media.valorant-api.com/${n}.png`, fullPortrait: `https://media.valorant-api.com/p-${n}.png` })) : [] } }));
    await c.route('https://media.valorant-api.com/**', r => { const n = r.request().url().split('/').pop().slice(0, -4); if (!T.icones && icon[n]) return; return r.fulfill({ headers: cors, contentType: 'image/png', body: icon[n.replace('p-', '')] }); });   // T.icones = false : le serveur d'icônes ne répond jamais ; T.agents = false : la liste des agents non plus
    await c.exposeBinding('__relay', ({ page }, m) => { pages.filter(p => p !== page && !p.isClosed()).forEach(p => p.evaluate(x => window.__recv && window.__recv(x), m).catch(() => {})); });
    await c.addInitScript(() => { window.recus = []; window.autres = []; const W = Worker; window.Worker = function (...a) { const w = window.leWorker = new W(...a); window.workers = (window.workers || 0) + 1; w.addEventListener('message', e => { const m = e.data; m.lu ? recus.push({ t: performance.timeOrigin + performance.now(), g: m.lu.l[0], d: m.lu.r[0], h: m.lu.time[0], viv: m.lu.slots.filter(s => s.alive).length, bas: !!m.bas }) : autres.push(m); }); return w; }; });
    if (init) await c.addInitScript(init); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); pages.push(p); await p.goto(base + url); return p;
  }
  T.page = page; T.port = srv.address().port;
  /* une vidéo de match : WebM, 30 images par seconde ; plan(t) donne l'état de la partie à la seconde t, comme pour T.dessine. Fabriquée avec le ffmpeg que Playwright installe avec Chromium.
     Chaque image porte son numéro, en douze carrés noirs ou blancs, à un endroit que la lecture ne regarde pas : T.NUMERO le relit, pour savoir quelle image a vraiment été lue */
  T.video = async (duree, plan) => {
    let R = path.dirname(chromium.executablePath()), F = null; while (!F && R !== path.dirname(R)) { R = path.dirname(R); const n = fs.readdirSync(R).find(x => /^ffmpeg-\d+$/.test(x)); if (n) F = path.join(R, n, fs.readdirSync(path.join(R, n)).find(x => /^ffmpeg-/.test(x))); }
    if (!F) throw Error('ffmpeg de Playwright introuvable'); const f = path.join(fs.mkdtempSync(path.join(require('os').tmpdir(), 'prizm-')), 'film.webm'), N = Math.round(duree * 30), vus = {};
    const p = spawn(F, ['-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '30', '-i', 'pipe:0', '-an', '-c:v', 'vp8', '-deadline', 'realtime', '-speed', '8', '-b:v', '20M', '-qmin', '0', '-qmax', '12', '-g', '30', '-threads', '2', '-y', f], { stdio: ['pipe', 'inherit', 'inherit'] }), fini = new Promise((ok, no) => p.on('close', c => c ? no(Error('ffmpeg : code ' + c)) : ok()));
    for (let i = 0; i < N; i += 30) {
      const lot = []; for (let n = i; n < Math.min(N, i + 30); n++) { const e = plan(n / 30), k = JSON.stringify(e); if (!vus[k]) vus[k] = await T.dessine(e); lot.push([n, k]); }
      const im = await d.evaluate(async ([lot, etats]) => {
        const c = window.vc = window.vc || document.createElement('canvas'), z = c.getContext('2d'), I = {}; if (c.width !== 1280) { c.width = 1280; c.height = 720; } for (const k in etats) { I[k] = new Image(); I[k].src = etats[k]; await I[k].decode(); }
        return Promise.all(lot.map(([n, k]) => { z.drawImage(I[k], 0, 0); for (let b = 0; b < 12; b++) { z.fillStyle = n >> b & 1 ? '#fff' : '#000'; z.fillRect(400 + b * 40, 592, 40, 24); } return new Promise(r => c.toBlob(b => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); }, 'image/jpeg', .95)); }));
      }, [lot, Object.fromEntries(lot.map(([, k]) => [k, vus[k]]))]);
      for (const x of im) if (!p.stdin.write(Buffer.from(x, 'base64'))) await new Promise(r => p.stdin.once('drain', r));
    }
    p.stdin.end(); await fini; T.film = fs.readFileSync(f); fs.rmSync(path.dirname(f), { recursive: true }); return T.film;
  };
  T.NUMERO = `const numero = e => { const c = numero.c = numero.c || new OffscreenCanvas(12, 1), z = c.getContext('2d', { willReadFrequently: true }), k = (e.videoWidth || e.width) / 1280; z.imageSmoothingEnabled = false; z.drawImage(e, 400 * k, 603 * k, 480 * k, 2 * k, 0, 0, 12, 1); const d = z.getImageData(0, 0, 12, 1).data; let n = 0; for (let b = 0; b < 12; b++) if (d[b * 4] > 128) n |= 1 << b; return n; };`;
  /* overlay branché sur le faux OBS, overlay de jeu allumé ; plus : à ajouter à l'adresse */
  T.overlay = async (plus = '') => {
    const p = await page(`overlay.html?room=BANC01#obs=${KEY}&port=${srv.address().port}${plus}`, { width: 1920, height: 1080 }, () => localStorage.setItem('prizm.paired.BANC01', '1'));
    await p.waitForFunction(() => typeof S !== 'undefined' && typeof Auto !== 'undefined'); await p.evaluate(() => { const n = structuredClone(S); n.screen = 'none'; n.jeu = { ...n.jeu, on: true }; apply(n); }); return p;
  };
  T.regie = async () => { const p = await page('control.html?room=BANC01', { width: 1300, height: 900 }); await p.click('[data-jeu="1"]'); return p; };
  T.lues = p => p.evaluate(() => recus);
  T.attend = async (f, ms = ATTENTE) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await wait(40); } };
  /* temps, après t, avant la première lecture faite sur une capture demandée après t ; null : rien en « ms » */
  T.reprise = async (p, t, ms) => { let v = null; await T.attend(async () => { v = (await T.lues(p)).find(x => x.t > t); return v; }, ms); return v ? Math.round(v.t - t) : null; };
  T.fin = async (rend) => { T.ok(!errs.length, 'pas d\'erreur JS dans les pages' + (errs.length ? ' : ' + errs.join(' | ') : '')); await nav.close(); for (const s of [srv, web]) { s.close(); s.closeAllConnections(); } if (rend) return fails; console.log(fails ? `\n${fails} test(s) en échec` : '\nTout est bon'); process.exit(fails ? 1 : 0); };
  return T;
};

/* joue des cas { nom: async T => … }, trois à la fois, chacun avec son OBS et son navigateur ; seuls : ceux à jouer ensuite, un par un ; noms en ligne de commande : seulement ceux-là */
module.exports.joue = async (CAS, seuls = []) => {
  const tous = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(CAS); let rate = 0;
  for (const [file, k] of [[tous.filter(n => !seuls.includes(n)), 3], [tous.filter(n => seuls.includes(n)), 1]]) await Promise.all(Array.from({ length: k }, async () => { for (let n; (n = file.shift());) { const T = await module.exports(n + ' : '); try { await CAS[n](T); } catch (e) { T.ok(false, 'arrêt : ' + e.message.split('\n')[0]); } rate += await T.fin(true); } }));
  console.log(rate ? `\n${rate} test(s) en échec` : '\nTout est bon'); process.exit(rate ? 1 : 0);
};

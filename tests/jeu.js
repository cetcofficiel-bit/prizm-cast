/* Tests de l'overlay de jeu automatique : un faux OBS (même protocole) sert les images d'une partie simulée,
   l'overlay les lit, la régie se remplit.
   Lancer depuis la racine du dépôt : python3 -m http.server 8765 & node tests/jeu.js */
'use strict';
const { chromium } = require('playwright'), http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:8765/', PORT = +process.env.PORT || 4457, KEY = 'mot-de-passe-test';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const sha = s => crypto.createHash('sha256').update(s).digest('base64');

/* ---------- faux OBS ---------- */
const OBS = { image: null, inputs: [{ inputName: 'Overlay PRIZM', inputKind: 'browser_source' }, { inputName: 'Valorant', inputKind: 'game_capture' }], shots: 0, open: 0, bad: 0 };
function frame(s) {
  const b = Buffer.from(s), h = b.length < 126 ? Buffer.from([0x81, b.length]) : b.length < 65536 ? Buffer.from([0x81, 126, b.length >> 8, b.length & 255]) : Buffer.concat([Buffer.from([0x81, 127, 0, 0, 0, 0]), (() => { const l = Buffer.alloc(4); l.writeUInt32BE(b.length); return l; })()]);
  return Buffer.concat([h, b]);
}
const srv = http.createServer().on('upgrade', (q, so) => {
  so.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  const salt = 'sel', chal = 'defi', send = o => so.writable && so.write(frame(JSON.stringify(o))); let buf = Buffer.alloc(0); OBS.open++;
  so.on('close', () => OBS.open--); so.on('error', () => {});
  send({ op: 0, d: { rpcVersion: 1, authentication: { salt, challenge: chal } } });
  so.on('data', d => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      if (buf.length < 6) return; let l = buf[1] & 127, o = 2; if (l === 126) { l = buf.readUInt16BE(2); o = 4; }
      if (buf.length < o + 4 + l) return; const k = buf.subarray(o, o + 4), p = Buffer.from(buf.subarray(o + 4, o + 4 + l)).map((x, i) => x ^ k[i & 3]), op = buf[0] & 15; buf = buf.subarray(o + 4 + l);
      if (op === 8) return so.end(); if (op !== 1) continue;
      const m = JSON.parse(p.toString());
      if (m.op === 1) {
        if (m.d.authentication !== sha(sha(KEY + salt) + chal)) { OBS.bad++; so.end(Buffer.from([0x88, 2, 4009 >> 8, 4009 & 255])); return; }
        send({ op: 2, d: { negotiatedRpcVersion: 1 } });
      } else if (m.op === 6) {
        const r = { requestType: m.d.requestType, requestId: m.d.requestId, requestStatus: { result: true, code: 100 } };
        if (m.d.requestType === 'GetInputList') r.responseData = { inputs: OBS.inputs };
        else if (m.d.requestType === 'GetSourceScreenshot' && m.d.requestData.sourceName === 'Valorant' && OBS.image) { OBS.shots++; r.responseData = { imageData: OBS.image() }; } else r.requestStatus = { result: false, code: 600 };
        Promise.resolve(r.responseData && r.responseData.imageData).then(i => { if (i) r.responseData.imageData = i; send({ op: 7, d: r }); });
      }
    }
  });
});

/* ---------- partie simulée : la barre de Valorant dessinée à ses vraies places (1280×720) ---------- */
function dessin(CH) {
  const X = [310, 354, 398, 442, 486, 794, 838, 882, 926, 970], c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d');
  const dig = (k, w, h) => { const b = Uint8Array.from(atob(CH[k]), x => x.charCodeAt(0)); return [...Array(10)].map((_, d) => { const q = document.createElement('canvas'); q.width = w; q.height = h; const z = q.getContext('2d'), i = z.createImageData(w, h); for (let n = 0; n < w * h; n++) { i.data.fill(255, n * 4, n * 4 + 3); i.data[n * 4 + 3] = b[d * w * h + n]; } z.putImageData(i, 0, 0); return q; }); };
  const DS = dig('s', 13, 18), DT = dig('t', 15, 22), rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647, FACE = {};
  /* portrait inventé : des taches de couleur, toujours les mêmes pour un même agent */
  window.visage = (name, n) => { const q = document.createElement('canvas'); q.width = q.height = n; const z = q.getContext('2d'), r = rnd([...name].reduce((a, x) => a * 31 + x.charCodeAt(0) | 0, 7) >>> 1 || 1); for (let i = 0; i < 12; i++) r();
    z.beginPath(); z.ellipse(n * .5, n * .55, n * .42, n * .5, 0, 0, 7); z.clip(); z.fillStyle = `hsl(${r() * 360},50%,${15 + r() * 60}%)`; z.fillRect(0, 0, n, n);
    for (let i = 0; i < 9; i++) { z.fillStyle = `hsl(${r() * 360},${40 + r() * 50}%,${r() * 90}%)`; z.fillRect(r() * n * .8, r() * n * .8, n * (.2 + r() * .3), n * (.15 + r() * .3)); } return q; };
  const face = n => FACE[n] || (FACE[n] = visage(n, 27));
  const los = (x, y, r) => { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); };
  window.partie = s => {
    const r = rnd(4242); g.fillStyle = '#5b6470'; g.fillRect(0, 0, 1280, 720); for (let i = 0; i < 40; i++) { g.fillStyle = `hsl(${r() * 360},20%,${20 + r() * 35}%)`; g.fillRect(r() * 1280, r() * 720, r() * 300, r() * 200); }
    if (s.vide) return c.toDataURL('image/jpeg', .92);
    if (s.blanc) { g.fillStyle = '#fff'; g.fillRect(0, 0, 1280, 720); return c.toDataURL('image/jpeg', .92); }
    const col = d => d === s.atk ? 'rgba(200,60,70,.6)' : 'rgba(40,150,110,.6)'; g.fillStyle = col('l'); g.fillRect(270, 21, 248, 23); g.fillStyle = col('r'); g.fillRect(762, 21, 248, 23);
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(270, 11.5); g.lineTo(560, 11.5); g.moveTo(720, 11.5); g.lineTo(1010, 11.5); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(520, 20, 56, 26); g.fillRect(704, 20, 56, 26);
    const num = (v, u, t, o, y) => { v = String(v); if (v.length > 1) { g.drawImage(DS[v[0]], t - 6.5, y - 9); g.drawImage(DS[v[1]], o - 6.5, y - 9); } else g.drawImage(DS[v], u - 6.5, y - 9); };
    num(s.score[0], 548.5, 543, 554, 34); num(s.score[1], 731.5, 726, 737, 33);
    if (s.spike) { g.fillStyle = '#c8101c'; g.beginPath(); g.moveTo(612, 8); g.lineTo(670, 8); g.lineTo(641, 61); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(641, 27, 9, 0, 7); g.stroke(); }
    else { const t = `${s.time / 60 | 0}${String(s.time % 60).padStart(2, '0')}`; g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(606, 18, 70, 28); [623.5, 641.5, 653.5].forEach((x, i) => g.drawImage(DT[t[i]], x - 7.5, 20)); g.fillStyle = '#fff'; g.fillRect(631, 25, 2, 3); g.fillRect(631, 35, 2, 3); }
    s.p.forEach((p, i) => { const x = X[i], R = i > 4; if (p.dead) return;
      if (p.ult) { g.fillStyle = 'rgba(225,215,110,.75)'; g.fillRect(x - 14, 12, 28, 35); }
      g.save(); if (R) { g.translate(2 * x, 0); g.scale(-1, 1); } g.drawImage(face(p.a), x - 13 + (R ? 0 : 1), 20); g.restore();
      const h = p.hp === undefined ? 1 : p.hp; const b0 = x + (x > 640 ? -13.6 : -12.82);   /* position, longueur et voile mesurés sur de vraies captures */ g.fillStyle = 'rgba(239,247,254,.68)'; g.fillRect(b0, 50, 26.9, 5); g.fillStyle = p.soin ? '#5ff6ac' : h < .5 ? '#c85a66' : '#fff'; g.fillRect(b0, 50, 26.9 * h, 5);
      if (p.spike) { const tr = (w, h, y, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.lineTo(x + w - 7, y + h); g.lineTo(x - w + 7, y + h); g.fill(); }, rd = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, 70, r, 0, 7); g.fill(); };
        tr(16, 19, 59, '#9aa0a8'); tr(14.5, 18, 60, '#15171c'); tr(13, 17, 61.5, '#fff'); rd(6.5, '#15171c'); rd(4.5, '#aaa'); rd(3, '#15171c'); } });
    if (s.on !== undefined) { const x = X[s.on]; g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 1.6; los(x, 11.5, 5); g.stroke(); los(x - 8.5, 11.5, 2.4); g.fill(); los(x + 8.5, 11.5, 2.4); g.fill(); }
    return c.toDataURL('image/jpeg', .92);
  };
}

/* faux relais entre l'overlay et la régie (comme tests/run.js) */
const FAKE = `var supabase = { createClient() { return { channel(name, cfg) { const key = cfg.config.presence.key, hs = [], pres = {}; pres[key] = [{}];
  const ch = { on(type, f, cb) { hs.push({ type, ev: f.event, cb }); return ch; },
    subscribe(cb) { window.__recv = m => { if (m.kind === 'join') { pres[m.key] = [{}]; if (!m.echo) window.__relay({ kind: 'join', key, echo: true }); hs.filter(h => h.type === 'presence').forEach(h => h.cb()); return; } hs.filter(h => h.type === 'broadcast' && h.ev === m.event).forEach(h => h.cb({ payload: m.payload })); };
      setTimeout(() => { cb('SUBSCRIBED'); window.__relay({ kind: 'join', key }); }, 50); return ch; },
    async track() {}, presenceState() { return pres; }, send(m) { window.__relay({ kind: 'msg', event: m.event, payload: m.payload }); return Promise.resolve('ok'); } }; return ch; } }; } };`;
const A = ['Jett', 'Omen', 'Sova', 'Cypher', 'Raze'], B = ['Neon', 'Viper', 'Fade', 'Sage', 'Yoru'];

(async () => {
  await new Promise(r => srv.listen(PORT, '127.0.0.1', r));
  const b = await chromium.launch(), pages = [], errs = [];
  const d = await b.newPage(); await d.goto(BASE + 'index.html'); await d.evaluate(dessin, JSON.parse(fs.readFileSync(path.join(__dirname, 'chiffres.json'), 'utf8')));
  const icon = {}; for (const n of [...A, ...B]) icon[n] = Buffer.from((await d.evaluate(n => visage(n, 270).toDataURL(), n)).split(',')[1], 'base64');
  async function page(url, vp, init) {
    const c = await b.newContext({ viewport: vp }), cors = { 'access-control-allow-origin': '*' };
    await c.route('**/vendor/supabase.js*', r => r.fulfill({ contentType: 'text/javascript', body: FAKE }));
    await c.route('https://valorant-api.com/v1/agents*', r => r.fulfill({ headers: cors, json: { data: [...A, ...B].map(n => ({ displayName: n, displayIcon: 'https://media.valorant-api.com/' + n + '.png', fullPortrait: 'https://media.valorant-api.com/' + n + '.png' })) } }));
    await c.route('https://media.valorant-api.com/*.png', r => { const n = r.request().url().split('/').pop().slice(0, -4); return icon[n] ? r.fulfill({ headers: cors, contentType: 'image/png', body: icon[n] }) : r.abort(); });
    await c.exposeBinding('__relay', ({ page }, m) => { pages.filter(p => p !== page && !p.isClosed()).forEach(p => p.evaluate(x => window.__recv && window.__recv(x), m).catch(() => {})); });
    if (init) await c.addInitScript(init);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); pages.push(p); await p.goto(BASE + url); return p;
  }

  // la régie : un BO3, map 1 à zéro, compos connues ; le mot de passe finit dans l'adresse de l'overlay
  const R = await page('control.html?room=JEU123', { width: 1300, height: 900 }, () => { if (localStorage.getItem('prizm.post.v1')) return; const M = n => ({ name: n, a: 0, b: 0, pick: '', h1a: '', h1b: '', atk: '', pa: '', pb: '' }), P = (n, a) => ({ name: n, agent: a });
    localStorage.setItem('prizm.post.v1', JSON.stringify({ ts: 1000, teamA: { name: 'ALPHA', tag: 'ALP' }, teamB: { name: 'BRAVO', tag: 'BRV' }, series: { format: 3 }, map: { num: 1 }, maps: ['Lotus', 'Bind', 'Haven', '', ''].map(M),
      players: { A: ['Ana', 'Bob', 'Cid', 'Dan', 'Eve'].map((n, i) => P(n, ['Jett', 'Omen', 'Sova', 'Cypher', 'Raze'][i])), B: ['Vic', 'Wes', 'Xan', 'Yan', 'Zoe'].map((n, i) => P(n, ['Neon', 'Viper', 'Fade', 'Sage', 'Yoru'][i])) } })); });
  await R.evaluate(() => { $('#obsKey').value = 'faux'; $('#obsKey').dispatchEvent(new Event('input')); });
  const url = await R.evaluate(() => overlayUrl());
  ok(url.endsWith('overlay.html?room=JEU123#obs=faux'), 'mot de passe d\'OBS après le # de l\'adresse');
  ok(!(await R.evaluate(() => JSON.stringify(packState(S)))).includes('faux'), 'mot de passe jamais envoyé dans la salle');
  await R.click('[data-jeu="1"]'); ok(await R.isVisible('#jeuInfo'), 'réglage dans la régie');
  const info = () => R.textContent('#jeuInfo'), map = () => R.evaluate(() => ({ num: S.map.num, m: S.maps[S.map.num - 1], prev: S.maps[0] }));
  const until = async (f, ms = 20000) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await wait(120); } };

  // sans mot de passe dans l'adresse, puis avec un mauvais, puis sans image
  const vp = { width: 1920, height: 1080 }, paired = () => localStorage.setItem('prizm.paired.JEU123', '1');
  let O = await page('overlay.html?room=JEU123', vp, paired); ok(await until(async () => /À installer/.test(await info())), 'overlay sans mot de passe : la régie dit de l\'installer'); await O.close();
  O = await page(`overlay.html?room=JEU123#obs=faux&port=${PORT}`, vp, paired); ok(await until(async () => /refusé/.test(await info())), 'mauvais mot de passe : signalé'); await O.close();
  const G = { atk: 'r', score: [0, 0], time: 28, p: [...B, ...A].map(a => ({ a })), on: 0, vide: true }; let t0 = Date.now(), run = false;
  OBS.image = () => d.evaluate(s => partie(s), Object.assign({}, G, { time: Math.max(0, G.time - (run ? (Date.now() - t0) / 1000 | 0 : 0)) }));
  const go = o => { Object.assign(G, o); if ('time' in o) { t0 = Date.now(); run = true; } };
  O = await page(`overlay.html?room=JEU123#obs=${KEY}&port=${PORT}`, vp, paired); const P = O;
  const shown = () => P.evaluate(() => Auto.shown), tx = s => P.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.trim() : ''; }, s), T = () => P.evaluate(() => Auto.suivi.T);
  const cards = c => P.evaluate(c => [...document.querySelectorAll('.jx-col.' + c + ' .jx-p')].map(e => e.querySelector('.pn').textContent + (e.classList.contains('ko') ? ' x' : '') + (e.classList.contains('on') ? ' o' : '') + (e.classList.contains('spk') ? ' s' : '') + (e.classList.contains('ult') ? ' u' : '')).join(','), c);
  ok(await until(async () => /attente de la partie/.test(await info())), 'connecté, pas de partie à l\'image'); ok(!(await shown()), 'overlay de jeu caché tant que rien n\'est lu');

  // round 1 : B est à gauche et A attaque
  go({ vide: false, time: 28 }); ok(await until(shown), 'la barre de Valorant apparaît : overlay de jeu affiché');
  ok(await tx('.jx-tm.l .nm') === 'BRAVO' && await tx('.jx-tm.r .nm') === 'ALPHA', 'équipe de gauche trouvée d\'après les agents');
  ok(await until(async () => await cards('l') === 'Vic o,Wes,Xan,Yan,Zoe' && await cards('r') === 'Ana,Bob,Cid,Dan,Eve'), 'noms des joueurs et joueur observé : ' + await cards('l') + ' / ' + await cards('r'));
  ok(await until(async () => await tx('.jx-tm.r [data-ro]') === 'Attack' && await tx('.jx-tm.l [data-ro]') === 'Defense'), 'attaque et défense'); ok(await tx('.jx-mid .rd') === 'Round 1, buy phase' && /^0:[12]\d$/.test(await tx('.jx-mid .tm')), 'round et chrono ' + await tx('.jx-mid .tm'));
  ok(await until(async () => /Les 10 joueurs/.test(await info())), 'la régie voit ce qui est lu : ' + await info());

  // éliminations, vie, ultime, spike porté puis posé, 1 contre 3
  G.p[1].dead = G.p[2].dead = true; G.p[5].hp = .3; G.p[7].ult = true; G.p[8].spike = true; go({ on: 6, time: 70 });
  ok(await until(async () => await cards('l') === 'Vic,Wes x,Xan x,Yan,Zoe' && await cards('r') === 'Ana,Bob o,Cid u,Dan s,Eve'), 'éliminés, ultime, porteur du spike : ' + await cards('l') + ' / ' + await cards('r'));
  ok(Math.abs((await T()).slots[5].hp - .3) < .08, 'vie basse lue : ' + (await T()).slots[5].hp); ok(await P.evaluate(() => [...document.querySelectorAll('.jx-p')].filter(e => getComputedStyle(e.querySelector('.sk')).visibility === 'visible').map(e => e.querySelector('.pn').textContent).join()) === 'Dan', 'étiquette au-dessus du porteur du spike');
  G.p[8].spike = false; go({ spike: true }); ok(await until(async () => await tx('.jx-mid .rd') === 'Spike planted'), 'spike posé');
  G.p[3].dead = G.p[4].dead = G.p[9].dead = G.p[8].dead = true; const ev = () => P.evaluate(() => Auto.dernier); ok(await until(async () => { const e = await ev(); return e && e.kind === 'clutch' && e.name === 'Vic' && e.n === 3; }), '1 contre 3 annoncé');

  // petits dégâts (chute), soin, puis jeu perdu quelques secondes (Alt+Tab)
  const hp = async i => (await T()).slots[i].hp; G.p[0].hp = .88; ok(await until(async () => Math.abs(await hp(0) - .88) < .06), 'petits dégâts pris en compte : ' + await hp(0));
  G.p[5].hp = .55; G.p[5].soin = true; ok(await until(async () => Math.abs(await hp(5) - .55) < .08 && (await T()).slots[5].soin), 'soin suivi (barre verte) : ' + await hp(5)); ok(await P.evaluate(() => !!document.querySelector('.jx-col.r .jx-p .hp.up')), 'barre verte à l\'écran');
  G.p[5].hp = .8; ok(await until(async () => Math.abs(await hp(5) - .8) < .08), 'la vie remonte : ' + await hp(5)); G.p[5].soin = false; ok(await until(async () => !(await T()).slots[5].soin), 'soin fini');
  const noms = await cards('l'), im = OBS.image; OBS.image = null; await wait(3500); ok(await shown() && await cards('l') === noms, 'jeu perdu dans OBS : l\'overlay garde la dernière image'); ok(/Jeu hors de l'écran/.test(await info()), 'la régie le dit : ' + await info());
  OBS.image = im; ok(await until(async () => (await T()).la), 'le jeu revient : la lecture reprend'); go({ vide: true }); await wait(2500); ok(await shown() && !(await T()).la, 'menu ouvert : l\'overlay reste'); go({ vide: false }); ok(await until(async () => (await T()).la), 'menu fermé');

  // argent, compétences, arme : bas de l'écran pour le joueur observé, tableau (Tab) pour les dix
  { const v = await P.evaluate(() => {
      const X = Suivi(), A = ['Jett', 'Omen', 'Sova', 'Cypher', 'Raze', 'Neon', 'Viper', 'Fade', 'Sage', 'Yoru'], R = () => ({ l: [2, 1], r: [3, 1], time: ['0:25', 1], planted: false, side: 0, atk: 'l', slots: A.map((a, i) => ({ agent: i === 6 ? '' : a, near: a, sim: .9, ok: true, alive: true, bar: 25, cross: 0, hp: 1, col: 'blanc', ult: false, on: i === 1, spike: false })) });
      let t = 0; const n = (k, b, tab) => { while (k--) X.push(R(), t += 200, b, tab); }, bas = { hp: 97, cr: 2450, ab: [[1, 2], [0, 1], [1, 1]], ult: [3, 7] }; n(10, bas); const a = JSON.parse(JSON.stringify(X.T.slots[1]));
      n(3, bas, [5, 6, 7, 8, 9, 4, 3, 2, 1, 0].map((i, k) => ({ agent: A[i], cr: 1000 + i * 100, arme: 'vandal', sh: k % 3, ult: [i % 7, 7] }))); const T = X.T, o = { a, tab: T.tab, achat: T.achat, cr: T.slots.map(s => s.cr), ag: T.slots[6].agent, up: T.slots[9].pts };
      n(5, bas); o.ferme = T.tab;
      const u = () => T.slots[1].pts.join('/') + (T.slots[1].ult ? ' prêt' : ''), R0 = R; let pret = false; const m = (k, ult) => { while (k--) { const q = R0(); q.slots[1].ult = pret; X.push(q, t += 200, { ...bas, ult }, null); } };
      o.ult = []; m(4, [5, 7]); o.ult.push(u()); m(4, [2, 7]); o.ult.push(u()); m(4, [6, 9]); o.ult.push(u()); pret = true; m(9, [7, 7]); o.ult.push(u()); pret = false; m(5, null); o.ult.push(u()); m(4, [1, 7]); o.ult.push(u());
      pret = true; m(9, null); o.ult.push(u()); { const q = R0(); q.slots[1].ult = true; X.push(q, t += 200, bas, A.map((a, i) => ({ agent: a, cr: 100, arme: '', sh: 0, ult: [5, 7] }))); } o.ult.push(u()); m(12, null); o.ult.push(u()); return o; });
    ok(v.ult.join(', ') === '5/7, 5/7, 5/7, 7/7 prêt, 0/7, 1/7, 7/7 prêt, 5/7, 5/7', 'ultime : points gagnés, mauvaise lecture ignorée, prêt, utilisé, faux « prêt » corrigé par le tableau : ' + v.ult.join(', '));
    ok(Math.abs(v.a.hp - .97) < .001 && v.a.cr === 2450 && v.a.ab[0][0] === 1 && v.a.pts.join('/') === '3/7', 'joueur observé : vie exacte, argent, compétences, ultime');
    ok(v.tab && v.achat && !v.ferme && v.cr.map((c, i) => i === 1 || c === 1000 + i * 100).every(Boolean) && v.ag === 'Viper' && v.up.join() === '2,7', 'tableau : chaque ligne va au bon joueur, l\'agent manquant est complété : ' + v.cr.join()); }

  // kills, morts, assists : lus dans le tableau, une mort vue s'ajoute tout de suite, puis tout va dans la régie
  { const v = await P.evaluate(async CH => {
      const L = new Function(await (await fetch('lecture.js')).text() + ';return Lecture')(), c = new OffscreenCanvas(1280, 300), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#4a4650'; g.fillRect(0, 0, 1280, 300);
      const b = Uint8Array.from(atob(CH.s), x => x.charCodeAt(0)), D = [...Array(10)].map((_, d) => { const q = new OffscreenCanvas(13, 18), z = q.getContext('2d'), i = z.createImageData(13, 18); for (let n = 0; n < 234; n++) { i.data.fill(255, n * 4, n * 4 + 3); i.data[n * 4 + 3] = b[d * 234 + n]; } z.putImageData(i, 0, 0); return q; });
      const vrai = L.TY.map((_, i) => [[14, 9, 1], [6, 0, 1], [0, 11, 23], [8, 8, 7], [27, 10, 3]][i % 5]), put = (d, x, y) => g.drawImage(D[d], x - 3.6, y - 4.85, 7.2, 9.7);
      vrai.forEach((l, i) => l.forEach((n, j) => { const x = [635.6, 662.2, 688.8][j]; if (n > 9) { put(n / 10 | 0, x - 2.6, L.TY[i]); put(n % 10, x + 2.6, L.TY[i]); } else put(n, x, L.TY[i]); }));
      const G = L.grey(g.getImageData(0, 0, 1280, 300).data, 300), lu = L.TY.map(y => L.kda(G, y));
      const A = ['Jett', 'Omen', 'Sova', 'Cypher', 'Raze', 'Neon', 'Viper', 'Fade', 'Sage', 'Yoru'], X = Suivi(); let t = 0;
      const n = (k, tab, ko) => { while (k--) X.push({ l: [2, 1], r: [3, 1], time: ['1:25', 1], planted: false, side: 0, atk: 'l', slots: A.map((a, i) => ({ agent: a, near: a, sim: .9, ok: true, alive: i !== ko, bar: 25, cross: i === ko ? 1 : 0, hp: i === ko ? 0 : 1, col: 'blanc', ult: false, on: false, spike: false })) }, t += 200, null, tab); }, rows = m => A.map((a, i) => ({ agent: a, cr: 0, arme: '', sh: 0, ult: null, kda: [i, 2, m] }));
      n(8, null); n(1, rows(1)); const un = X.T.slots[4].kda; n(3, rows(1)); const o = { faux: lu.map((l, i) => l.join('/') === vrai[i].join('/') ? '' : vrai[i].join('/') + ' lu ' + l.join('/')).filter(Boolean).join(), un, lu: X.T.slots[4].kda.join('/') }; n(6, null, 4); o.mort = X.T.slots[4].kda.join('/'); n(4, rows(1).map((r, i) => i === 4 ? { ...r, kda: [4, 3, 1] } : r), 4); o.apres = X.T.slots[4].kda.join('/');
      const s = structuredClone(DEFAULT_STATE), chg = jeuKda(s, { A: [[7, 3, 2], null, null, null, null] }); o.regie = chg && s.players.A[0].k === 7 && s.players.A[0].d === 3 && s.players.A[0].a === 2 && !jeuKda(s, { A: [[7, 3, 2]] }); return o; }, JSON.parse(fs.readFileSync(path.join(__dirname, 'chiffres.json'), 'utf8')));
    ok(!v.faux, 'K/D/A lus dans le tableau ' + v.faux); ok(!v.un && v.lu === '4/2/1' && v.mort === '4/3/1' && v.apres === '4/3/1', 'une seule lecture ne suffit pas ; une mort vue compte une fois : ' + [v.lu, v.mort, v.apres].join(', ')); ok(v.regie, 'K/D/A écrits dans la régie'); }

  // rounds précédents : lus dans le tableau (rouge à droite, au round 15 : la gauche attaquait en première mi-temps), déduits pour ceux qu'on a vus
  { const v = await P.evaluate(async () => {
      const L = new Function(await (await fetch('lecture.js')).text() + ';return Lecture')(), c = new OffscreenCanvas(1280, 300), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#4a4650'; g.fillRect(0, 0, 1280, 300);
      const D = { e: 'M-4.5-4.5H4.5V4.5H-4.5ZM-2.5-2.5V-1H-1V-2.5ZM1-2.5V-1H2.5V-2.5ZM-2.5 1V2.5H-1V1ZM1 1V2.5H2.5V1Z', d: 'M-3-5H-1V-1H1V-5H3V0L4 5H2L0 2-2 5H-4L-3 0Z', t: 'M-4.5-5H4.5V-4L1 0 4.5 4V5H-4.5V4L-1 0-4.5-4Z', x: 'M0-5 1.5 0 5 3 4 5 1.5 3.5 0 1-1.5 3.5-4 5-5 3-1.5 0Z' };
      const M = [['l', 'e'], ['l', 'x'], ['r', 'e'], ['r', 'd'], ['l', 'x'], ['r', 't'], ['r', 'e'], ['l', 'e'], ['l', 'x'], ['r', 'd'], ['l', 'e'], ['l', 'e'], ['l', 't'], ['r', 'x']];
      M.forEach(([s, h], n) => { g.setTransform(1, 0, 0, 1, 445.3 + 14.46 * (n + (n > 11)), s === 'l' ? 147.4 : 164.1); g.fillStyle = s === 'l' ? '#6be5bb' : '#e0475a'; g.fill(new Path2D(D[h]), 'evenodd'); }); const H = L.hist(g.getImageData(0, 0, 1280, 300).data);
      const A = ['Jett', 'Omen', 'Sova', 'Cypher', 'Raze', 'Neon', 'Viper', 'Fade', 'Sage', 'Yoru'], lit = X => X.T.hist.map(h => h.s + (h.how || '?')).join(' ');
      const R = (l, r, time, o = {}) => ({ l: [l, 1], r: [r, 1], time: [time, time ? 1 : 0], planted: false, side: 0, atk: 'r', ...o, slots: A.map((a, i) => ({ agent: a, near: a, sim: .9, ok: true, alive: !(o.ko || []).includes(i), bar: 25, cross: 0, hp: 1, col: 'blanc', ult: false, on: false, spike: false })) });
      const T = (X, t, l, r, o, n = 8) => { for (let i = 0; i < n; i++) X.push(R(l, r, '0:25', o), t + i * 200, null, A.map(a => ({ agent: a, cr: 0, arme: '', sh: 0, ult: null })), H); return lit(X); };
      const o = { vrai: M.map(m => m.join('')).join(' ') }; o.lu = T(Suivi(), 0, 8, 6); o.faux = T(Suivi(), 0, 9, 5);   // 9-5 au tableau de bord : la lecture ne colle pas, rien n'est gardé
      // en direct : l'équipe de droite attaque
      const X = Suivi(); let t = 0; const jeu = (s, l, r, from, o) => { for (let i = 0; i < s * 5; i++) { const c = Math.max(0, Math.ceil(from - i / 5)); X.push(R(l, r, from ? (c / 60 | 0) + ':' + String(c % 60).padStart(2, '0') : '', o), t += 200, null, null, null); } };
      jeu(5, 0, 0, 30); jeu(20, 0, 0, 100); jeu(3, 1, 0, 6, { ko: [5, 6, 7, 8, 9] }); jeu(5, 1, 0, 30); jeu(20, 1, 0, 100); jeu(20, 1, 0, 0, { planted: true }); jeu(5, 2, 0, 6); jeu(5, 2, 0, 30); jeu(20, 2, 0, 100); jeu(45, 2, 0, 0, { planted: true }); jeu(5, 2, 1, 6, { ko: [0, 1, 2, 3, 4] });
      jeu(5, 2, 1, 30); jeu(20, 2, 1, 100); jeu(20, 2, 1, 0, { planted: true }); jeu(5, 2, 2, 6, { ko: [0, 1, 2, 3, 4] }); jeu(5, 2, 2, 30); jeu(100, 2, 2, 100); jeu(5, 3, 2, 6); o.direct = lit(X); return o; });
    ok(v.lu === v.vrai, 'rounds précédents lus dans le tableau : ' + v.lu); ok(!v.faux, 'lecture qui contredit le score : ignorée');
    ok(v.direct === 'le ld rx re lt', 'rounds vus en direct : élimination, désamorcé, explosion, élimination, temps écoulé : ' + v.direct); }

  // suivi : ce qui doit tenir quand l'image est difficile à lire
  { const v = await P.evaluate(() => {
      const A = ['Jett', 'Omen', 'Sova', 'Cypher', 'Raze', 'Neon', 'Viper', 'Fade', 'Sage', 'Yoru'], X = Suivi(), T = X.T, o = {}; let t = 0;
      const n = (k, l, r, from, q = {}) => { for (let i = 0; i < k; i++) { const c = Math.max(0, Math.ceil(from - i / 10)); X.push({ l: [l, 1], r: [r, 1], time: q.sans ? ['', 0] : [(c / 60 | 0) + ':' + String(c % 60).padStart(2, '0'), 1], planted: false, side: 0, atk: 'l',
        slots: A.map((a, i) => ({ agent: a, near: a, sim: .9, ok: true, alive: !(q.ko || []).includes(i), bar: 25, cross: 0, hp: q.hp === undefined ? 1 : q.hp, col: 'blanc', ult: false, on: false, spike: q.sp === i, spv: q.sp === i ? .6 : i === 2 ? q.spv || 0 : 0 })) }, t += 100, null, null, null); } };
      n(20, 1, 1, 29); o.debut = T.achat; n(40, 1, 1, 100, { sp: 2 }); o.porteur = T.slots[2].spike; n(20, 1, 1, 96, { sp: 7, spv: .3 }); o.defenseur = T.slots[7].spike || !T.slots[2].spike;
      n(5, 1, 1, 94, { ko: [5, 6, 7, 8, 9] }); n(20, 2, 1, 93.5, { ko: [5, 6, 7, 8, 9] }); n(3, 2, 1, 29, { ko: [5, 6, 7, 8, 9] }); n(20, 2, 1, 28.7, { hp: null }); o.achat = T.achat; o.vie = T.slots.map(s => s.hp).join();
      n(265, 2, 1, 26.7); n(10, 2, 1, 0, { sans: 1 }); o.depart = T.time + ' ' + T.achat; n(20, 2, 1, 98); n(3, 9, 1, 96); o.score = T.score.l; return o; });
    ok(v.debut && v.achat, 'achats vus dès que le chrono redescend, même si les morts ne sont pas encore revenus'); ok(v.vie === '1,1,1,1,1,1,1,1,1,1', 'retour des joueurs, barre illisible : vie pleine : ' + v.vie);
    ok(v.porteur && !v.defenseur, 'un défenseur ne porte jamais le spike'); ok(/^1:(40|39) false$/.test(v.depart), 'chrono illisible à la fin des achats : 1:40 : ' + v.depart); ok(v.score === 2, 'un score impossible est ignoré'); }

  // changement de côté : au round 13 tout de suite, en prolongation dès que la barre change de couleur, jamais ailleurs, et seulement pendant les achats
  { const v = await P.evaluate(() => {
      const A = ['Jett', 'Omen', 'Sova', 'Cypher', 'Raze', 'Neon', 'Viper', 'Fade', 'Sage', 'Yoru'], X = Suivi(); let t = 0; const vu = [''];
      const jeu = (s, l, r, from, atk) => { for (let i = 0; i < s * 10; i++) { const c = Math.max(0, Math.ceil(from - i / 10)); X.push({ l: [l, 1], r: [r, 1], time: [(c / 60 | 0) + ':' + String(c % 60).padStart(2, '0'), 1], planted: false, side: 0, atk, slots: A.map(a => ({ agent: a, near: a, sim: .9, ok: true, alive: true, bar: 25, cross: 0, hp: 1, col: 'blanc', ult: false, on: false, spike: false })) }, t += 100); const k = X.T.cote ? X.T.round + X.T.cote : ''; if (k !== vu[vu.length - 1]) vu.push(k); } };
      const round = (l, r, atk, fin) => { jeu(10, l, r, 30, atk); jeu(12, l, r, 100, atk); jeu(5, l + (fin === 'l'), r + (fin === 'r'), 6, atk); };
      round(6, 4, 'r', 'r'); round(6, 5, 'r', 'l'); jeu(1, 7, 5, 45, 'r'); const tot = X.T.cote; round(7, 5, 'l', 'l'); round(8, 5, 'l', 'l'); jeu(4, 12, 11, 100, 'l'); round(12, 11, 'l', 'r'); round(12, 12, 'r', 'l'); round(13, 12, 'l', 'r'); return { tot, vu: vu.filter(Boolean).join() }; });
    ok(v.tot === 'l' && v.vu === '13l,25r,26l', 'changement de côté annoncé au round 13 puis en prolongation : ' + v.vu); }

  // une image toute blanche ne change rien
  const avant = JSON.stringify((await T()).slots.map(s => s.alive)); go({ blanc: true }); await wait(700); ok(await shown() && JSON.stringify((await T()).slots.map(s => s.alive)) === avant && (await T()).score.l === 0, 'éblouissement : rien ne bouge'); go({ blanc: false });

  // B gagne le round : score, pistol, puis round suivant
  go({ spike: false, score: [1, 0], time: 7 }); ok(await until(async () => { const { m } = await map(); return m.b === 1 && m.a === 0 && m.pb === 1 && m.pa === 0 && m.atk === 'A'; }), 'score, pistol et premier attaquant dans la régie'); ok((await ev()).kind === 'round', 'round gagné annoncé');
  await wait(1700); G.p.forEach(p => { delete p.dead; delete p.hp; delete p.ult; }); go({ time: 29 }); ok(await until(async () => /^Round 2/.test(await tx('.jx-mid .rd'))), 'round suivant');

  // score pris en route, mi-temps, balle de map
  go({ score: [5, 6], time: 60 }); ok(await until(async () => (await map()).m.a === 6), 'saut de score accepté s\'il dure'); go({ score: [6, 6], time: 6 }); await until(async () => (await map()).m.b === 6); await wait(1700); go({ atk: 'l', time: 29 });
  ok(await until(async () => { const { m } = await map(); return m.h1a === 6 && m.h1b === 6; }), 'score de mi-temps'); ok(await until(async () => await tx('.jx-tm.l [data-ro]') === 'Attack'), 'changement de côté');
  { const x = () => P.evaluate(() => { const b = document.querySelector('.jx-cote'); return getComputedStyle(b).visibility === 'visible' ? [...b.querySelectorAll('.et')].map(e => e.textContent.trim()).join() : ''; }); ok(await until(async () => await x() === 'Attack,Defense'), 'changement de côté en grand pendant les achats : ' + await x()); go({ time: 100 }); ok(await until(async () => await x() === ''), 'il disparaît au début du round'); }
  go({ score: [6, 11], time: 50 }); await until(async () => (await map()).m.a === 11); go({ score: [6, 12], time: 5 }); await until(async () => (await map()).m.a === 12); await wait(1700); go({ time: 29 });
  ok(await until(async () => { const e = await ev(); return e && e.kind === 'map' && e.team === 'A'; }), 'balle de map');

  // écran affiché : lecture arrêtée ; retour : elle reprend
  await R.evaluate(() => window.go('scoreboard')); ok(await until(async () => !(await shown()) && !OBS.open), 'écran à l\'antenne : overlay de jeu caché, OBS laissé tranquille');
  await R.evaluate(() => window.go('none')); ok(await until(shown), 'retour au jeu : il revient');

  // fin de la map puis map suivante, équipes toujours les bonnes si les côtés changent
  go({ score: [6, 13], time: 5 }); ok(await until(async () => (await map()).m.a === 13), 'map finie'); go({ vide: true }); ok(await until(async () => !(await shown())), 'plus de barre : overlay caché');
  go({ vide: false, score: [0, 0], atk: 'l', time: 29, p: [...A, ...B].map(a => ({ a })) }); ok(await until(async () => (await map()).num === 2), 'nouvelle partie : la régie passe à la map 2'); ok((await map()).prev.a === 13 && (await map()).prev.b === 6, 'score de la map 1 gardé');
  ok(await until(async () => await tx('.jx-tm.l .nm') === 'ALPHA' && /1 map won/.test(await tx('.jx-tm.l'))), 'équipes inversées suivies, map gagnée affichée'); ok(await P.evaluate(() => [...document.querySelectorAll('.jx-tm .rl')].every(e => e.scrollWidth <= e.offsetWidth)), 'camp et maps gagnées tiennent à côté du logo'); { const e = await ev(); ok(!e, 'pas de balle de match au début de la map' + (e ? ' : ' + JSON.stringify(e) : '')); }
  await R.click('#jeuSwap'); ok(await until(async () => await tx('.jx-tm.l .nm') === 'BRAVO'), 'inverser les équipes à la main'); await R.click('#jeuSwap');
  await R.click('[data-jeu="0"]'); ok(await until(async () => !(await shown()) && !OBS.open), 'désactivé : plus rien');
  if (process.env.SHOT) { await R.click('[data-jeu="1"]'); await until(shown); await wait(1500); await P.screenshot({ path: process.env.SHOT }); }

  // page Aperçu : l'overlay lit une vidéo choisie sur le PC, sans OBS
  { const Q = await page('overlay.html?preview=1&screen=none', vp); await Q.waitForFunction(() => window.ready); const M = [...A, ...B].map(a => ({ a }));
    const vid = await d.evaluate(async p => { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const z = c.getContext('2d'), m = new MediaRecorder(c.captureStream(15), { mimeType: 'video/webm', videoBitsPerSecond: 12e6 }), L = [], t0 = performance.now(); m.ondataavailable = e => L.push(e.data); m.start();
      for (let s = 0; s < 9; s = (performance.now() - t0) / 1000) { const i = new Image(); i.src = window.partie({ score: [4, 3], atk: 'l', p, time: 60 - Math.floor(s), spike: s > 5 }); await i.decode(); z.drawImage(i, 0, 0); await new Promise(r => setTimeout(r, 60)); }
      await new Promise(r => { m.onstop = r; m.stop(); }); const u = new Uint8Array(await new Blob(L).arrayBuffer()); let o = ''; for (let i = 0; i < u.length; i += 8192) o += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(o); }, M);
    const lu = f => Q.waitForFunction(f, null, { timeout: 20000 }).then(() => true, () => false), tq = s => Q.textContent(s);
    await Q.setInputFiles('#ctlFile', { name: 'match.webm', mimeType: 'video/webm', buffer: Buffer.from(vid, 'base64') });
    ok(await lu(() => Auto.shown && [...document.querySelectorAll('.jx-sc')].map(e => e.textContent.trim()).join('-') === '4-3'), 'vidéo ouverte dans l\'aperçu : score lu, overlay affiché');
    ok(await lu(() => document.querySelector('.jx-mid .rd').textContent === 'Spike planted'), 'la vidéo avance : le spike posé est vu'); ok(await lu(() => /^Round 8/.test(document.querySelector('.jx-mid .rd').textContent)), 'la vidéo reboucle : la lecture repart');
    await Q.click('[data-m]'); ok(await Q.evaluate(() => getComputedStyle(document.getElementById('jeu')).opacity === '0'), 'bouton pour masquer l\'overlay'); await Q.click('[data-m]');
    // image 1280×800 : bandes noires au-dessus et en dessous, puis image étirée, puis image sans la barre de Valorant
    const img = async (y, h, vide, l = 1280) => ({ name: 'i.png', mimeType: 'image/png', buffer: Buffer.from(await d.evaluate(async ([p, y, h, vide, l]) => { const c = document.createElement('canvas'); c.width = 1280; c.height = 800; const z = c.getContext('2d'), i = new Image(); z.fillRect(0, 0, 1280, 800); i.src = window.partie({ score: [4, 3], atk: 'l', p, time: 50 }); await i.decode(); if (!vide) z.drawImage(i, 640 - l / 2, y, l, h); return c.toDataURL().split(',')[1]; }, [M, y, h, vide, l]), 'base64') });
    for (const [n, y, h] of [['bandes noires autour du jeu', 40, 720], ['image étirée en 16:10', 0, 800]]) { await Q.setInputFiles('#ctlFile', await img(y, h)); ok(await lu(() => Auto.shown && Auto.suivi.T.slots.filter(s => s.agent).length === 10) && await tq('#ctlMsg') === '', n + ' : lue quand même'); }
    for (const [n, l] of [['22 %', 1562], ['33 %', 1707]]) { await Q.setInputFiles('#ctlFile', await img(0, 800, false, l)); ok(await lu(() => Auto.shown && Auto.suivi.T.slots.filter(s => s.agent).length === 10 && document.querySelectorAll('.jx-aile').length === 2) && await tq('.jx-sc.l') === '4', `résolution étirée de ${n} : barre retrouvée, têtes cachées`); }
    await Q.setInputFiles('#ctlFile', await img(0, 800)); ok(await lu(() => Auto.shown && Auto.suivi.T.slots.filter(s => s.agent).length === 10 && !document.querySelector('.jx-aile')), 'retour à une image normale : cadrage normal');
    await Q.setInputFiles('#ctlFile', await img(0, 0, true)); ok(await lu(() => /barre du haut/.test(document.getElementById('ctlMsg').textContent)) && !(await Q.evaluate(() => Auto.shown)), 'rien à lire : la page dit pourquoi');
    await Q.click('#ctl [data-s=mvp]'); ok(await lu(() => !Auto.shown && !document.getElementById('fond') && S.screen === 'mvp') && await tq('#ctlMsg') === '', 'un écran choisi : la vidéo est fermée'); await Q.close(); }

  ok(!errs.length, 'pas d\'erreur JS' + (errs.length ? ' : ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); srv.closeAllConnections && srv.closeAllConnections();
  console.log(fails ? `\n${fails} test(s) en échec` : '\nTout est bon'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

/* Tests de PRIZM Cast dans Chromium (Playwright).
   Lancer depuis la racine du dépôt : python3 -m http.server 8765 & node tests/run.js
   PART=en|fr|retour|sons|styles|apercu|regie|liaison : une seule partie (elles sont indépendantes, on peut en lancer deux à la fois). Sans PART : tout.
   La liaison Supabase est remplacée par un faux relais (même API) qui passe les messages entre les pages. */
'use strict';
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8765/';
const SCREENS = ['soon', 'casters', 'veto', 'intro', 'rosters', 'pause', 'winner', 'teamstats', 'scoreboard', 'mvp', 'leaders', 'maps', 'series', 'next', 'arbre'];
let fails = 0, HEALTH = 200;
const part = n => !process.env.PART || process.env.PART === n;
const ok = (c, m, d) => { console.log((c ? 'ok   ' : 'FAIL ') + m + (!c && d ? ' : ' + d : '')); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));

/* faux supabase-js : channel().on/subscribe/send/track/presenceState, messages relayés par node */
const FAKE = `var supabase = { createClient() { return { channel(name, cfg) {
  const key = cfg.config.presence.key, hs = [], pres = {}; pres[key] = [{}];
  const ch = {
    on(type, f, cb) { hs.push({ type, ev: f.event, cb }); return ch; },
    subscribe(cb) { window.__fakeRecv = m => {
        if (m.kind === 'join') { pres[m.key] = [{}]; if (!m.echo) window.__relay({ kind: 'join', key, echo: true }); hs.filter(h => h.type === 'presence').forEach(h => h.cb()); return; }
        hs.filter(h => h.type === 'broadcast' && h.ev === m.event).forEach(h => h.cb({ payload: m.payload })); };
      window.__fakeErr = msg => cb('CHANNEL_ERROR', new Error(msg));
      setTimeout(() => { cb('SUBSCRIBED'); window.__relay({ kind: 'join', key }); }, 50); return ch; },
    async track() {}, presenceState() { return pres; },
    send(m) { if (window.__block) return Promise.resolve('ok'); window.__relay({ kind: 'msg', event: m.event, payload: m.payload }); return Promise.resolve('ok'); }
  }; return ch; } }; } };`;

(async () => {
  const b = await chromium.launch();
  const pages = [];
  async function ctxPage(url, vp) {
    const c = await b.newContext({ viewport: vp || { width: 1920, height: 1080 } });
    await c.route('**/vendor/supabase.js*', r => r.fulfill({ contentType: 'text/javascript', body: FAKE }));
    // santé du serveur Supabase simulée (200 actif, 540 en pause)
    await c.route('**/auth/v1/health', r => r.fulfill({ status: r.request().method() === 'OPTIONS' ? 204 : HEALTH, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: '{}' }));
    await c.exposeBinding('__relay', ({ page }, m) => { pages.filter(p => p !== page && !p.isClosed()).forEach(p => p.evaluate(x => window.__fakeRecv && window.__fakeRecv(x), m).catch(() => {})); });
    const p = await c.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('dialog', d => { p.lastDialog = d.message(); d.dismiss(); });
    pages.push(p); await p.goto(BASE + url); return p;
  }

  // 1. chaque écran s'affiche sans erreur, en anglais et en français
  for (const lang of ['en', 'fr'].filter(part)) {
    const c = await b.newContext({ viewport: { width: 1920, height: 1080 } }), p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(l => { const s = JSON.parse(localStorage.getItem('prizm.post.v1') || 'null'); if (!s) { localStorage.setItem('prizm.post.v1', JSON.stringify({ teamA: { name: 'NOVA ESPORTS', tag: 'NOVA' }, brand: { lang: l } })); } }, lang);
    for (const s of SCREENS) {
      await p.goto(`${BASE}overlay.html?preview=1&screen=${s}`); await p.waitForFunction(() => window.ready, null, { timeout: 15000 });
      await p.waitForFunction(() => document.getElementById('screen').children.length === 1, null, { timeout: 6000 }).catch(() => {}); await wait(300);   // l'écran arrive sous la vague
      const n = await p.evaluate(() => document.getElementById('screen').children.length);
      ok(n === 1 && !errs.length, `écran ${s} (${lang})${errs.length ? ' : ' + errs.join(' | ') : ''}`); errs.length = 0;
    }
    if (lang === 'fr') ok(await p.evaluate(() => /match suivant/i.test(document.body.innerText)), 'textes en français');
    await c.close();
  }

  // 1 bis. retour au jeu depuis chaque écran posé (un écran au fond PRIZM restait à l'antenne)
  if (part('retour')) {
    const c = await b.newContext({ viewport: { width: 1920, height: 1080 } }), p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + 'overlay.html?preview=1'); await p.waitForFunction(() => window.ready);
    for (const s of SCREENS) {
      await p.evaluate(s => { const S = JSON.parse(JSON.stringify(window.PRIZM.S)); S.screen = s; S.ts = Date.now(); window.PRIZM.apply(S); }, s);
      await wait(5000);
      await p.evaluate(() => { const S = JSON.parse(JSON.stringify(window.PRIZM.S)); S.screen = 'none'; S.ts = Date.now(); window.PRIZM.apply(S); });
      await p.waitForFunction(() => !document.getElementById('screen').children.length, null, { timeout: 8000 }).catch(() => {}); await wait(700);   // attend la fin de la vague (lente en rendu logiciel)
      const n = await p.evaluate(() => document.getElementById('screen').children.length);
      ok(n === 0 && !errs.length, `retour au jeu depuis ${s}${errs.length ? ' : ' + errs.join(' | ') : ''}`); errs.length = 0;
    }
    await c.close();
  }

  // 1 bis b. sons : un fichier par moment, rien si le réglage est coupé, un son simple si un fichier manque
  if (part('sons')) {
    const b2 = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    const sons = async (brand, sans) => {
      const c = await b2.newContext({ viewport: { width: 1920, height: 1080 } }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
      if (sans) await c.route('**/assets/sons/*', r => r.fulfill({ status: 404, body: '' }));
      await p.addInitScript(br => localStorage.setItem('prizm.post.v1', JSON.stringify({ ts: 2, teamA: { name: 'A' }, brand: br, series: { bestOf: 3 }, maps: [{ name: 'Ascent', a: 13, b: 7 }, { name: 'Bind', a: 13, b: 9 }] })), brand);
      await p.goto(BASE + 'overlay.html?preview=1'); await p.waitForFunction(() => window.ready, null, { timeout: 15000 });
      return p.evaluate(async () => { await sonsPrets(); const L = window.__L = [], j = joue; joue = (k, o) => { L.push(k); j(k, o); }; }).then(() => p);
    };
    const joues = (p, f, ms) => p.evaluate(async ([f, ms]) => { __L.length = 0; (0, eval)(f); await new Promise(r => setTimeout(r, ms)); return __L.join(' '); }, [f, ms]);
    let p = await sons({ sound: true });
    const durees = await p.evaluate(() => SONS.map(k => SON[k] ? SON[k].duration : 0));
    ok(durees.length === 17 && durees.every(d => d > .15 && d < 6), 'sons : les 17 fichiers se chargent', durees.join(' '));
    let l = await joues(p, "ENGINE.show('winner')", 2500); ok(l === 'entree victoire-map', "sons : entrée d'un écran, puis victoire de map", l);
    l = await joues(p, "ENGINE.show('mvp')", 4500); ok(/ mvp$/.test(l), 'sons : MVP', l);
    l = await joues(p, "ENGINE.show('series')", 6000); ok(/victoire-serie$/.test(l), 'sons : victoire de série', l);
    l = await joues(p, "ENGINE.show('none')", 1500); ok(l === 'sortie', 'sons : retour au jeu', l);
    await p.evaluate(async () => { await HUD.ready(); HUD.set(HUD.demo('duel'), true); });
    l = await joues(p, 'HUD.show(true)', 300); ok(l === 'jeu-entree', "sons : arrivée de l'overlay de jeu", l);
    l = await joues(p, "{ const d = HUD.demo('duel'); d.players.A[0].dead = d.players.A[1].dead = true; HUD.set(d); }", 300); ok(l === 'elimine', 'sons : deux joueurs tombent ensemble, un seul bruit', l);
    l = await joues(p, "{ const d = HUD.demo('duel'); d.score.A++; d.event = { kind: 'round', team: 'A' }; HUD.set(d); }", 300); ok(l === 'score round-gagne', 'sons : round gagné', l);
    l = await joues(p, "{ const d = HUD.demo('duel'); d.score.A++; d.event = { kind: 'match', team: 'A' }; HUD.set(d); }", 300); ok(l === 'balle-de-match', 'sons : balle de match', l);
    l = await joues(p, "{ const d = HUD.demo('spike'); HUD.set(d); }", 300); ok(!/balle|round|clutch/.test(l), 'sons : rien pour le spike', l);
    l = await joues(p, "{ const d = HUD.demo('cote'); HUD.set(d); }", 300); ok(/\bcote$/.test(l) && !/jeu-entree/.test(l), 'sons : changement de côté', l);
    l = await joues(p, "ENGINE.show('veto')", 3500); ok(/^entree papiers/.test(l), 'sons : les cartes du veto', l);
    ok(!p.errs.length, 'sons : aucune erreur', p.errs.join(' | '));
    p = await sons({ sound: true, soundJeu: false }); await p.evaluate(async () => { await HUD.ready(); HUD.set(HUD.demo('duel'), true); });
    l = await joues(p, 'HUD.show(true)', 300); ok(l === '', 'sons : « Écrans » laisse le jeu muet', l);
    p = await sons({ sound: false }); l = await joues(p, "ENGINE.show('winner')", 1500); ok(l === '', 'sons : « Coupé » ne joue rien', l);
    p = await sons({ sound: true }, true); l = await joues(p, "ENGINE.show('winner')", 2500); ok(l === 'entree victoire-map' && !p.errs.length, 'sons : fichiers absents, son simple sans erreur', l + p.errs.join(' | '));
    await b2.close();
  }

  // 1 ter. les deux styles de l'overlay : chaque écran monté, puis le style change à l'antenne
  if (part('styles')) {
    const c = await b.newContext({ viewport: { width: 1920, height: 1080 } }), p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + 'overlay.html?preview=1&screen=winner'); await p.waitForFunction(() => window.ready); await p.waitForSelector('.wn-strip .m-pl', { state: 'attached', timeout: 8000 }).catch(() => {});
    ok(await p.evaluate(() => MAT.style === 'papier' && !!document.querySelector('.wn-strip .m-pl')), 'style Papier par défaut');
    const st = style => p.evaluate(style => { const S = JSON.parse(JSON.stringify(window.PRIZM.S)); S.brand.style = style; S.ts = Date.now(); window.PRIZM.apply(S); }, style);
    ok(await p.evaluate(() => FLU.ok && !!document.querySelector('.scr .m-nappe') && LIQ2.init() !== false), 'peinture liquide : la nappe est sur l\'écran');
    ok(await p.evaluate(() => prizmMerge({ brand: { style: 'cristal' } }).brand.style === 'papier'), 'ancien style Cristal enregistré : repris en Papier');
    await wait(3000);
    for (const s of SCREENS) {
      const n = await p.evaluate(s => { const r = ENGINE.mount(s), v = [r.querySelectorAll('canvas.m-c, canvas.m-ground').length, r.classList.contains('m-lt') || r.classList.contains('m-dk')]; r.parentNode.removeChild(r); return v; }, s);
      ok(n[0] > 0 && n[1] && !errs.length, `écran ${s} en papier${errs.length ? ' : ' + errs.join(' | ') : ''}`); errs.length = 0;
    }
    await st('nuit'); await wait(800);
    ok(await p.evaluate(() => !MAT.on && !document.querySelector('.scr .m-c, .scr .m-ground') && !document.documentElement.dataset.mat), "style Sombre : rien n'est ajouté");
    const r = await c.newPage(); await r.goto(BASE + 'control.html'); await r.evaluate(() => document.querySelector('[data-style=nuit]').click());
    ok(await r.evaluate(() => { const nuit = S.brand.style === 'nuit' && !document.getElementById('bgSeg').hidden; document.querySelector('[data-style=papier]').click(); return nuit && S.brand.style === 'papier' && document.getElementById('bgSeg').hidden && document.querySelectorAll('#styleSeg button').length === 2; }), 'régie : Papier ou Sombre, fond proposé seulement en Sombre');
    // pas de WebGL 2 : les images de peinture prennent le relais, le volet d'origine aussi
    const w = await c.newPage(); w.on('pageerror', e => errs.push(e.message)); await w.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === 'webgl2' ? null : g.call(this, t, ...a); }; });
    await w.goto(BASE + 'overlay.html?preview=1&screen=intro'); await w.waitForFunction(() => window.ready); await wait(1500);
    await w.evaluate(() => { const S = JSON.parse(JSON.stringify(window.PRIZM.S)); S.screen = 'mvp'; S.ts = Date.now(); window.PRIZM.apply(S); }); await wait(4500);
    ok(await w.evaluate(() => MAT.on && !FLU.ok && !!document.querySelector('.scr[data-s=mvp] .m-decor') && document.querySelectorAll('.scr').length === 1) && !errs.length, `sans WebGL 2, l'overlay reste à l'antenne${errs.length ? ' : ' + errs.join(' | ') : ''}`);
    // textures absentes : l'overlay reste à l'antenne, en sombre
    const q = await c.newPage(); await q.route('**/assets/matiere/**', r => r.abort()); await q.goto(BASE + 'overlay.html?preview=1&screen=mvp'); await q.waitForFunction(() => window.ready, null, { timeout: 15000 });
    ok(await q.evaluate(() => !MAT.on && !!document.querySelector('.scr[data-s=mvp]')), "textures introuvables : l'écran s'affiche en sombre");
    await c.close();
  }

  // 1 quinquies. page Aperçu : boutons et touches sur place, sans toucher à la régie ; versions des fichiers
  if (part('apercu')) {
    let v = true; try { require('child_process').execFileSync('node', [require('path').join(__dirname, '..', 'outils', 'version.js'), '--check']); } catch (e) { v = false; }
    ok(v, 'versions des fichiers à jour dans les pages (sinon : node outils/version.js)');
    const c = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await c.route('https://i.ytimg.com/**', r => /cyJ99ODTk2A/.test(r.request().url()) ? r.abort() : r.fulfill({ path: require('path').join(__dirname, '..', 'assets', 'maps', 'ascent.webp'), contentType: 'image/webp' }));   // une image absente : celle de la map la remplace
    const vu = (f, s) => f.waitForFunction(s => S.screen === s && [...document.querySelectorAll('.scr')].map(e => e.dataset.s).join() === (s === 'none' ? '' : s), s, { timeout: 20000 }).then(() => true, () => false);
    await p.goto(BASE + 'overlay.html?preview=1&screen=scoreboard'); await p.waitForFunction(() => window.ready); ok(await vu(p, 'scoreboard'), 'aperçu : écran de départ');
    await p.click('#ctl [data-s=mvp]'); ok(await vu(p, 'mvp') && await p.evaluate(() => document.querySelector('#ctl [aria-pressed=true]').dataset.s === 'mvp'), 'aperçu : un bouton change l\'écran');
    const jeu = () => p.evaluate(() => { const e = document.getElementById('jeu'); return !!e && getComputedStyle(e).visibility === 'visible'; }), cas = await p.$$eval('#ctl [data-j]', b => b.map(x => x.dataset.j)), rate = [];
    for (const k of cas) { await p.click(`#ctl [data-j=${k}]`); if (!(await p.waitForFunction(k => { const e = document.getElementById('jeu'), v = !!e && getComputedStyle(e).visibility === 'visible', t = document.querySelector('.jx-eco'); return S.screen === 'none' && !document.querySelector('.scr') && v && (getComputedStyle(t).visibility === 'visible') === (k === 'tab') && document.querySelector('#ctl [aria-pressed=true]').dataset.j === k && document.querySelector('#fond img').naturalWidth > 0 && document.querySelector('#fond img').src.includes(k === 'clutch' ? 'assets/maps/' : 'ytimg') && document.getElementById('ctlCr').hidden === (k === 'clutch'); }, k, { timeout: 15000 }).then(() => 1, () => 0))) rate.push(k); }
    ok(cas.length === 9 && !rate.length, 'aperçu : chaque situation en jeu', rate.join());
    ok(await p.evaluate(() => { const l = [...document.querySelectorAll('.jx-eco .fl')]; return l.length === 2 && l.map(e => e.querySelectorAll('.w svg').length).join() === '9,7'; }), "aperçu : rounds précédents dans la phase d'achat");
    { const v = await p.evaluate(async () => {
        const d = HUD.demo('tab'), K = [[5, 9, 1], [12, 8, 0], null, [12, 7, 3], [5, 9, 4]], lit = k => [...document.querySelectorAll(`.jx-eco [data-e^="${k}"]`)].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map(e => e.dataset.e[1] + ':' + e.querySelector('.kd').textContent).join(' ');
        d.players.A.forEach((q, i) => { q.kda = K[i]; }); HUD.set(d, true); const un = lit('A'), b = [...lit('B').matchAll(/:(\d+)/g)].map(m => +m[1]); d.players.A[2].kda = [20, 1, 1]; HUD.set(d); await new Promise(r => setTimeout(r, 600));
        const e = document.querySelector('.jx-eco'), coupe = [...e.querySelectorAll('.er')].filter(x => x.scrollWidth > x.clientWidth + 1).length; return { un, deux: lit('A'), b, coupe }; });
      ok(v.un === '3:12/7/3 1:12/8/0 4:5/9/4 0:5/9/1 2:', "phase d'achat : le plus de kills en haut, puis moins de morts, plus d'assists ; pas encore lu en bas", v.un);
      ok(v.deux.startsWith('2:20/1/1 3:12/7/3') && v.b.length === 5 && v.b.every((n, i) => !i || n <= v.b[i - 1]), "phase d'achat : le classement suit les kills", v.deux + ' / ' + v.b); ok(!v.coupe, "phase d'achat : rien ne déborde", v.coupe); }
    { const v = await p.evaluate(() => { const M = (f, n, L) => { const s = structuredClone(S); s.series.format = f; s.map.num = n; L.forEach(([name, a, b, pick], i) => { s.maps[i] = Object.assign({}, s.maps[i], { name, a, b, pick }); }); S = s; HUD.coins(); const e = document.querySelector('.jx-ser'); return [[...e.querySelectorAll('span')].map(x => x.textContent).join(' | '), e.offsetWidth <= 384 && parseFloat(getComputedStyle(e).fontSize) >= 12]; }, garde = S, tg = [S.teamA.tag, S.teamB.tag];
        const r = { trois: M(3, 2, [['Lotus', 13, 9, 'A'], ['Icebox', 0, 0, 'B'], ['Sunset', 0, 0, 'D']]), cinq: M(5, 3, [['Lotus', 13, 9, 'A'], ['Fracture', 11, 13, 'B'], ['Icebox', 0, 0, 'A'], ['Corrode', 0, 0, 'B'], ['Breeze', 0, 0, 'D']]), tg }; S = garde; HUD.coins(); return r; });
      const t = v.trois[0].replace(/\u202f/g, ''); ok(/^Lotus13–9.* \| (Current|En cours):Icebox.* \| Decider:Sunset$/.test(t) && v.trois[1], 'maps de la série : jouée avec son score, en cours, decider', t); ok(['Lotus', 'Fracture', 'Icebox', 'Corrode', 'Breeze'].every(n => v.cinq[0].includes(n)) && v.cinq[1], 'maps de la série : les cinq maps tiennent', v.cinq.join(' ')); }
    await p.keyboard.press('v'); ok(await vu(p, 'veto') && await p.waitForFunction(() => getComputedStyle(document.getElementById('jeu')).visibility === 'hidden' && !document.getElementById('fond')).then(() => true, () => false), 'aperçu : les touches de la régie marchent');
    await p.keyboard.press('0'); ok(await vu(p, 'none') && !errs.length, 'aperçu : retour au jeu', errs.join(' | '));
    ok(await p.evaluate(() => { const a = document.getElementById('stage').getBoundingClientRect(), n = document.getElementById('ctl').getBoundingClientRect(); return a.bottom <= n.top + 1 && a.top >= -1 && !localStorage.getItem(PRIZM_KEY); }), "aperçu : la barre ne couvre pas l'image, rien n'est envoyé à la régie");
    const r = await c.newPage(); await r.goto(BASE + 'control.html'); await r.waitForFunction(() => { const w = document.getElementById('pvf').contentWindow; return w && w.ready; }, null, { timeout: 30000 });
    const f = r.frames().find(f => /overlay/.test(f.url())); ok(await f.evaluate(() => !document.getElementById('ctl')), "aperçu de la régie : pas de barre en double");
    await r.click('#pv'); await r.keyboard.press('3'); ok(await vu(f, 'scoreboard') && await r.evaluate(() => S.screen === 'scoreboard'), "aperçu de la régie : les touches marchent même après un clic dans l'image");
    await c.close();
  }

  // 1 quater. écrans préparés en avance, copies légères des maps
  if (part('apercu')) {
    const c = await b.newContext({ viewport: { width: 1920, height: 1080 } }), p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message)); await p.route('**/assets/maps/split.webp', r => r.abort());   // copie locale absente
    await p.goto(BASE + 'overlay.html?preview=1&screen=winner'); await p.waitForFunction(() => window.ready);
    await p.waitForFunction(() => PREP.key, null, { timeout: 60000 }).catch(() => {});
    const r = await p.evaluate(() => ({ key: !!PREP.key, scr: [...document.querySelectorAll('.scr')].map(e => e.dataset.s).join(), nappe: !!document.querySelector('.scr[data-s=winner] .m-nappe'), op: document.querySelectorAll('#screen > *').length }));
    ok(r.key && r.scr === 'winner' && r.nappe && r.op === 1 && !errs.length, "autres écrans préparés en avance, rien ne reste à l'image", JSON.stringify(r) + errs.join(' | '));
    ok(await p.evaluate(async () => { const f = await Promise.all([...MAPS_LOCAL].filter(n => n !== 'split').map(n => fetch(`assets/maps/${n}.webp`).then(r => r.ok))); return f.length > 10 && f.every(Boolean) && splashOf('Haven') === 'assets/maps/haven.webp'; }), 'chaque map de la liste a sa copie légère');
    ok(await p.evaluate(async () => { const f = await Promise.all([...AGENTS_LOCAL].map(n => fetch(`assets/agents/${n}.webp`).then(r => r.ok))); return f.length > 29 && f.every(Boolean) && portraitOf('KAY/O') === 'assets/agents/kayo.webp'; }), 'chaque agent de la liste a son portrait allégé');
    const m = await p.evaluate(async () => { const i = mapInfo('Split'); if (!i) return 'valorant-api absent'; return !!(await getCrop(splashOf('Split'), { w: 200, h: 100 })); });
    ok(m === true || m === 'valorant-api absent', "copie légère introuvable : l'image de valorant-api la remplace", String(m));
    await c.close();
  }

  // 1 sexies. régie : neuve et vide, annuler, équipes enregistrées, casters, sponsors, arbre
  if (part('regie')) {
    const c = await b.newContext({ viewport: { width: 1400, height: 900 } }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await c.route(/supabase\.co/, r => r.abort());
    await p.goto(BASE + 'control.html');
    const nom = (k, v) => p.evaluate(([k, v]) => { const i = document.querySelector(`[data-k="${k}"]`); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, [k, v]), S = f => p.evaluate(f);
    ok(await S(() => !S.teamA.name && !S.teamB.name && S.maps.every(m => !m.name) && S.casters.every(c => !c.name) && ['A', 'B'].every(k => S.players[k].every(q => !q.name && !q.agent)) && !/NOVA|KAIROS/.test(document.body.innerText)), 'régie neuve : tout est vide');
    ok(await S(() => document.getElementById('undo').disabled), 'rien à annuler au départ');
    // annuler : une frappe entière d'un coup, puis un bouton ; l'écran à l'antenne ne bouge pas
    for (const v of ['A', 'AL', 'ALPHA']) await nom('teamA.name', v); await nom('teamB.name', 'BRAVO'); await S(() => { document.querySelector('[data-f="5"]').click(); go('soon'); });
    await p.click('#undo'); ok(await S(() => S.series.format !== 5 && S.teamB.name === 'BRAVO' && S.screen === 'soon'), 'Annuler : le dernier changement, sans toucher à l\'écran');
    await p.click('#undo'); await p.click('#undo'); ok(await S(() => !S.teamA.name && !S.teamB.name && document.querySelector('[data-k="teamA.name"]').value === '' && document.getElementById('undo').disabled), 'Annuler : un nom tapé revient d\'un coup');
    await S(() => document.activeElement.blur()); await p.keyboard.press('Control+y'); await p.keyboard.press('Control+y'); ok(await S(() => S.teamA.name === 'ALPHA' && S.teamB.name === 'BRAVO'), 'Ctrl+Y : rétablit'); await p.keyboard.press('Control+z'); ok(await S(() => S.teamA.name === 'ALPHA' && !S.teamB.name), 'Ctrl+Z : annule');
    // équipes enregistrées : reprises après rechargement, avec les joueurs et la couleur
    await nom('teamA.tag', 'ALP'); await S(() => { S.players.A.forEach((q, i) => { q.name = 'Joueur' + i; q.agent = 'Jett'; }); S.teamA.color = '#22cc88'; commit(); document.querySelector('[data-eqs=A]').click(); });
    await p.reload(); await S(() => { const e = document.querySelector('[data-eq=B]'); e.value = '0'; e.dispatchEvent(new Event('change', { bubbles: true })); });
    ok(await S(() => S.teamB.name === 'ALPHA' && S.teamB.tag === 'ALP' && S.teamB.color === '#22cc88' && S.players.B[4].name === 'Joueur4'), 'équipe enregistrée puis reprise de l\'autre côté'); await p.click('#undo'); ok(await S(() => !S.teamB.name && !S.players.B[4].name), 'équipe reprise par erreur : Annuler');
    await S(() => document.querySelector('[data-eqx="0"]').click()); ok(await S(() => !EQ.length && !document.querySelector('[data-eq]')), 'équipe supprimée de la liste');
    // casters, sponsors, arbre
    const cs = []; for (const n of [1, 3, 2]) { await S(n => 0); await p.evaluate(n => document.querySelector(`[data-cs="${n}"]`).click(), n); cs.push(await S(() => S.casters.length + ':' + document.querySelectorAll('[data-k$=".handle"]').length)); } ok(cs.join() === '1:1,3:3,2:2', 'un, deux ou trois casters ' + cs.join());
    await nom('teamB.name', 'BRAVO'); await S(() => document.querySelector('[data-ar="4"]').click()); for (const [i, n] of ['Zulu', 'Yank', 'BRAVO', 'alpha'].entries()) await nom('arbre.n' + i, n);
    await S(() => { S.series.format = 3; S.maps.slice(0, 2).forEach((m, i) => Object.assign(m, { name: ['Bind', 'Haven'][i], a: 13, b: 5 })); commit(); }); ok(await p.isVisible('#arPut') || await S(() => !document.getElementById('arPut').hidden), 'arbre : le match en cours est reconnu');
    await S(() => document.getElementById('arPut').click()); ok(await S(() => arbreTours(S)[1][0].t[1].name === 'alpha'), 'arbre : le score de la série passe, le gagnant monte en finale');
    const o = await c.newPage(); o.on('pageerror', e => errs.push(e.message)); await o.setViewportSize({ width: 1920, height: 1080 }); await o.goto(BASE + 'overlay.html?preview=1&screen=arbre'); await o.waitForFunction(() => window.ready && document.querySelectorAll('.ar-b').length === 3, null, { timeout: 15000 });
    ok(await o.evaluate(() => [...document.querySelectorAll('.ar-b')].map(e => [...e.querySelectorAll('.nm')].map(x => x.textContent.toLowerCase()).join('-')).join() === 'zulu-yank,bravo-alpha,tbd-alpha' && [...document.querySelectorAll('.ar-t .nm')].every(e => e.scrollWidth <= e.offsetWidth + 1)), 'arbre à l\'écran : quatre équipes, le gagnant en finale');
    const px = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const spo = (on, n) => o.evaluate(([on, n, px]) => { const s = JSON.parse(JSON.stringify(PRIZM.S)); s.sponsor = { on, l0: px, l1: n > 1 ? px : '', l2: '', l3: '' }; s.screen = 'pause'; s.ts = Date.now() + 1e6; PRIZM.apply(s); }, [on, n, px]);
    await spo(true, 2); ok(await o.waitForFunction(() => document.querySelectorAll('.scr[data-s=pause] .sp img').length === 2, null, { timeout: 15000 }).then(() => true, () => false), 'sponsors sur l\'écran de pause');
    // une régie vide n'a rien de cassé à montrer : aucun écran en erreur, aucun « undefined »
    await o.evaluate(() => localStorage.clear()); const vide = await o.evaluate(L => { const s = structuredClone(DEFAULT_STATE); s.ts = Date.now() + 2e6; PRIZM.apply(s); return L.filter(k => { const r = ENGINE.mount(k), t = r.textContent; r.remove(); return /undefined|NaN|null/.test(t); }); }, SCREENS);
    ok(!vide.length && !errs.length, 'écrans sans aucune donnée : rien de cassé', vide.join() + errs.join(' | ')); await c.close();
  }

  const fin = async () => { await b.close(); console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon'); process.exit(fails ? 1 : 0); };
  if (!part('liaison')) return fin();

  // 2. overlay (OBS) + régie A ; puis une régie neuve B doit récupérer le match depuis l'overlay, sans l'écraser
  const ov = await ctxPage('overlay.html?room=TEST');
  await ov.waitForFunction(() => window.ready);
  const A = await ctxPage('control.html?room=TEST', { width: 1400, height: 900 });
  await wait(1500);
  await A.evaluate(() => { const i = document.querySelector('[data-k="teamA.name"]'); i.value = 'ALPHA SQUAD'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await wait(4600);
  ok(await ov.evaluate(() => window.PRIZM.S.teamA.name) === 'ALPHA SQUAD', 'la régie A pilote l\'overlay');
  // boutons rouges puis verts : la transition sur mesure est-elle prête ?
  { const cls = s => A.evaluate(s => { const c = document.querySelector(`[data-s="${s}"]`).classList; return c.contains('oui') ? 'vert' : c.contains('non') ? 'rouge' : ''; }, s), until = async (f, ms) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await wait(100); } };
    const t0 = Date.now(); ok(await until(async () => await cls('scoreboard') === 'vert' && await cls('mvp') === 'vert', 70000), `boutons verts une fois les écrans prêts (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    await A.evaluate(() => go('scoreboard')); ok(await cls('mvp') === 'rouge', 'bouton rouge dès qu\'un écran est lancé'); await wait(700); ok(await cls('mvp') === 'rouge', 'rouge tant que l\'écran entre');
    ok(await until(async () => await cls('mvp') === 'vert', 20000), 'vert quand l\'écran est posé'); await A.evaluate(() => go('mvp'));
    ok(await until(() => ov.evaluate(() => ENGINE.custom === true), 3000), 'au vert, la transition sur mesure part bien'); await until(async () => await cls('none') === 'vert', 20000); await A.evaluate(() => go('none')); await wait(3000); }
  await A.close();
  const B = await ctxPage('control.html?room=TEST', { width: 390, height: 844 });
  await wait(2500);
  ok(await B.evaluate(() => JSON.parse(localStorage.getItem('prizm.post.v1')).teamA.name) === 'ALPHA SQUAD', 'une régie neuve récupère le match depuis l\'overlay');
  await B.evaluate(() => { const i = document.querySelector('[data-k="teamB.name"]'); i.value = 'BRAVO'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await wait(800);
  const st = await ov.evaluate(() => ({ a: window.PRIZM.S.teamA.name, b: window.PRIZM.S.teamB.name }));
  ok(st.a === 'ALPHA SQUAD' && st.b === 'BRAVO', 'la régie neuve modifie sans écraser le reste (' + JSON.stringify(st) + ')');

  // 3. logo piégé refusé par l'overlay
  await ov.evaluate(() => window.__fakeRecv({ kind: 'msg', event: 'logo', payload: { from: 'x', id: 'evil', data: 'x" onerror="window.__pwned=1' } }));
  await ov.evaluate(() => { const S = JSON.parse(JSON.stringify(window.PRIZM.S)); S.ts = Date.now() + 5000; S.teamA.logo = ''; window.__fakeRecv({ kind: 'msg', event: 'state', payload: { from: 'x', role: 'control', state: S, logos: { A: 'evil' }, ts: S.ts } }); });
  await ov.evaluate(() => window.__fakeRecv({ kind: 'msg', event: 'state', payload: { from: 'x', role: 'control', state: Object.assign(JSON.parse(JSON.stringify(window.PRIZM.S)), { screen: 'intro', ts: Date.now() + 9000 }), logos: { A: 'evil' }, ts: Date.now() + 9000 } }));
  await wait(3500);
  ok(!(await ov.evaluate(() => window.__pwned)) && !(await ov.evaluate(() => !!document.querySelector('img[onerror]'))), 'un logo piégé ne s\'exécute pas');
  ok(await ov.evaluate(() => window.PRIZM.S.teamA.logo === ''), 'un logo qui n\'est pas une image est ignoré');

  // 4. garde-fou : vainqueur de map avec une map pas finie
  await B.evaluate(() => { document.querySelector('[data-go="match"]').click(); });
  await B.evaluate(() => { const S = JSON.parse(localStorage.getItem('prizm.post.v1')); });
  await B.evaluate(() => { const i = document.querySelector('#score input[data-k$=".a"]'); i.value = '5'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  B.lastDialog = '';
  await B.evaluate(() => document.querySelector('[data-s="winner"]').click());
  ok(/pas finie/.test(B.lastDialog || '') && await B.evaluate(() => JSON.parse(localStorage.getItem('prizm.post.v1')).screen) !== 'winner', 'vainqueur map refusé tant que la map n\'est pas finie');

  // 5. stats gardées par map et totaux de série
  const C = B;
  await C.evaluate(() => { const S = JSON.parse(localStorage.getItem('prizm.post.v1')); });
  const r5 = await C.evaluate(async () => {
    const q = s => document.querySelector(s);
    const setv = (k, v) => { const i = q(`[data-k="${k}"]`); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); };
    q('[data-go="joueurs"]').click(); await new Promise(r => setTimeout(r, 50));
    q('[data-open="0"]').click(); setv('players.A.0.k', '30');
    const before = JSON.parse(localStorage.getItem('prizm.post.v1'));
    q('[data-go="match"]').click(); q('[data-m="2"]').click();
    const mid = JSON.parse(localStorage.getItem('prizm.post.v1'));
    q('[data-m="' + before.map.num + '"]').click();
    const after = JSON.parse(localStorage.getItem('prizm.post.v1'));
    return { k0: before.players.A[0].k, mapNum: before.map.num, kMid: mid.players.A[0].k, kAfter: after.players.A[0].k };
  });
  ok(r5.k0 === 30 && r5.kAfter === 30 && (r5.mapNum === 2 || r5.kMid !== 30), 'les stats d\'une map reviennent quand on y retourne ' + JSON.stringify(r5));

  // 5 bis. équipes enregistrées : les mêmes sur tous les appareils de la salle
  {
    const poser = (p, n, tag) => p.evaluate(([n, tag]) => { S.teamA.name = n; S.teamA.tag = tag; S.teamA.color = '#22cc88'; S.players.A[2].name = 'Mira'; commit(); render(); document.querySelector('[data-eqs=A]').click(); }, [n, tag]);
    const liste = p => p.evaluate(() => Equipes.lire().l.map(t => t.name + ':' + t.tag).join()), attend = async (p, v) => { for (let i = 0; i < 50 && await liste(p) !== v; i++) await wait(100); return await liste(p) === v; };
    await poser(C, 'DELTA', 'DEL'); ok(await attend(ov, 'DELTA:DEL'), 'équipe enregistrée : l\'overlay en garde une copie');
    // un autre appareil arrive alors que la première régie ne répond plus : l'overlay lui donne la liste
    await C.evaluate(() => { window.__muet = window.__fakeRecv; window.__fakeRecv = () => {}; window.__block = true; });
    const D = await ctxPage('control.html?room=' + await C.evaluate(() => ROOM), { width: 390, height: 844 });
    ok(await attend(D, 'DELTA:DEL') && await D.evaluate(async () => { await new Promise(r => setTimeout(r, 900)); return EQ.length === 1 && EQ[0].players[2].name === 'Mira' && EQ[0].color === '#22cc88' && !!document.querySelector('[data-eq=B]'); }), 'nouvel appareil : il retrouve les équipes, avec joueurs et couleur');
    // changements faits pendant que la première régie est hors ligne : elle les récupère en revenant
    await poser(D, 'DELTA', 'DLT'); await poser(D, 'ECHO', 'ECH'); ok(await attend(ov, 'DELTA:DLT,ECHO:ECH') && await liste(C) === 'DELTA:DEL', 'équipe modifiée ailleurs : la plus récente gagne');
    await C.evaluate(() => { window.__fakeRecv = window.__muet; window.__block = false; ECH.bonjour(); }); ok(await attend(C, 'DELTA:DLT,ECHO:ECH'), 'appareil de retour : il rattrape les changements');
    // suppression : partout, et elle ne revient pas
    C.removeAllListeners('dialog'); C.on('dialog', d => d.accept()); await C.evaluate(() => { eqMaj(); document.querySelector('[data-eqx="0"]').click(); });
    ok(await attend(D, 'ECHO:ECH') && await attend(ov, 'ECHO:ECH'), 'équipe supprimée : elle part de tous les appareils'); await D.evaluate(() => ECH.bonjour()); await wait(1200); ok(await liste(C) === 'ECHO:ECH' && await liste(ov) === 'ECHO:ECH', 'équipe supprimée : elle ne revient pas');
    // message piégé : ni script dans le logo, ni nom vide
    await D.evaluate(() => { LNK.send('eq', { q: { name: 'PIEGE', at: Date.now(), logo: 'javascript:alert(1)', color: 'red;x', players: 'non' } }); LNK.send('eq', { q: { name: '' } }); LNK.send('eq', { x: null }); LNK.send('eqs', { l: [null, 3, ['a']] }); });
    await attend(C, 'ECHO:ECH,PIEGE:'); ok(await C.evaluate(() => { const l = Equipes.lire().l, q = l.find(t => t.name === 'PIEGE'); return l.length === 2 && q && q.logo === '' && q.color === '#3fa2ff' && q.players.length === 5; }), 'équipe reçue : contenu nettoyé');
    C.removeAllListeners('dialog'); C.on('dialog', d => { C.lastDialog = d.message(); d.dismiss(); }); ok(!D.errs.length && !C.errs.length && !ov.errs.length, 'équipes partagées : aucune erreur ' + [...D.errs, ...C.errs, ...ov.errs].join(' | ')); await D.close();
  }

  // 6. projet Supabase en pause : la régie le dit toute seule, et dit quoi faire
  await C.evaluate(() => Object.defineProperty(LNK, 'ok', { value: false, configurable: true, writable: true })); HEALTH = 540; await C.evaluate(() => veille());
  ok(await C.evaluate(() => { const e = document.getElementById('alerte'); return !e.hidden && /pause/i.test(e.textContent) && !!e.querySelector('a[href*="supabase.com/dashboard"]'); }), 'liaison en pause : bandeau dans la régie, avec le lien pour la relancer');
  HEALTH = 200; await C.evaluate(() => veille()); ok(await C.evaluate(() => document.getElementById('alerte').hidden), 'liaison revenue : le bandeau disparaît'); await C.evaluate(() => { LNK.ok = true; });

  // 7. vérification de la liaison dans la régie
  {
    const test = async () => { await C.evaluate(() => { document.querySelector('#linkTest').closest('details').open = true; document.querySelector('#linkTest').click(); }); await wait(3500); return C.evaluate(() => document.querySelector('#linkChk').innerText); };
    const t = await test();
    ok(/Serveur Supabase\s*Actif/.test(t), 'vérification : serveur actif');
    ok(/Overlay\s*Répond · aller-retour \d+ ms/.test(t), 'vérification : l\'overlay répond au ping');
    ok(/Taille du match\s*[\d,]+ Ko sur 256 Ko/.test(t) && /Débit de cette régie\s*Pic : \d+ messages? par seconde sur 100/.test(t), 'vérification : taille et débit face aux limites');
    ok(/Erreurs\s*Aucune/.test(t), 'vérification : aucune erreur');
    HEALTH = 540;
    ok(/Serveur Supabase\s*En pause/.test(await test()), 'vérification : projet en pause détecté');
    HEALTH = 200;
    await C.evaluate(() => window.__fakeErr('{"reason":"too_many_connections"}'));
    await wait(200);
    ok(/Trop de connexions.*200/.test(await C.evaluate(() => document.querySelector('#linkHelp').textContent)), 'erreur de limite Supabase traduite en clair');
    ok(/Trop de connexions/.test(await test()), 'vérification : erreur de limite listée');
  }

  // 8. scènes OBS vues par l'overlay : la régie dit lesquelles manquent
  {
    const see = (scenes, level) => C.evaluate(([scenes, level]) => { S.obs.on = true; window.__fakeRecv({ kind: 'msg', event: 'obs', payload: { scenes, level } }); return document.querySelector('#obsInfo').textContent; }, [scenes, level]);
    ok(/^Absent d.OBS : « Présentation », « Résultats »$/.test(await see(['Jeu', 'Attente', 'Casters'], 4)), 'la régie signale les scènes absentes d\'OBS');
    ok(/^Toutes/.test(await see(['Jeu', 'Attente', 'Présentation', 'Casters', 'Résultats'], 4)) && /Accès avancé/.test(await see([], 1)), 'scènes complètes, puis accès manquant');
  }

  pages.forEach(p => ok(!p.errs.length, 'pas d\'erreur JS dans ' + p.url().split('/').pop() + (p.errs.length ? ' : ' + p.errs.join(' | ') : '')));
  await fin();
})();

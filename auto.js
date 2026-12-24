'use strict';
/* PRIZM Cast : overlay de jeu automatique.
   1. Suivi : transforme les lectures brutes de lecture.js (5 par seconde) en un état stable, et en déduit rounds, clutchs et balles de match ;
   2. Auto : relie ce suivi au match de la régie (équipes, noms) et à l'affichage (jeu.js). */

/* ---------- 1. suivi ---------- côtés 'l' et 'r' : ce qui est à gauche et à droite dans la barre de Valorant
   sur : le score a été relu depuis que la barre est là et que les équipes sont placées (sinon on donnerait l'ancien score à la mauvaise équipe) */
function Suivi() {
  const T = { vu: false, score: null, sur: false, time: '', planted: false, atk: null, round: 1, live: false, pist: [null, null], slots: Array.from({ length: 10 }, () => ({ agent: '', alive: true, hp: 1, ult: false, on: false, spike: false })) };
  const run = {}; let seenAt = -1e9, seen = 0, anchor = null, scoreAt = -1e9, onAt = 0, said = {};
  /* vrai quand la même valeur revient n fois de suite */
  const again = (k, v, n) => { const r = run[k]; if (r && r.v === v) r.n++; else run[k] = { v, n: 1 }; return run[k].n >= n; };
  const sum = s => s.l + s.r, sec = t => +t[0] * 60 + +t.slice(2), txt = s => `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`;
  const other = k => k === 'l' ? 'r' : 'l';

  /* agent reconnu : portrait très ressemblant, ou nettement plus que ceux de tous les autres agents */
  const sur = s => !!s.agent && (s.sim > .78 || s.deux > .2);
  /* vue d'un joueur : à chaque mort, les portraits restants se resserrent vers le centre (l'observateur, lui, garde les places vides).
     Un agent connu lu à la place d'un autre de la même équipe : on range la lecture par agent, ceux qui manquent sont éliminés */
  const VIDE = { agent: '', sim: 0, deux: 0, ok: false, alive: false, bar: 0, hp: 0, ult: false, on: false, spike: false };
  function place(slots) {
    return [0, 5].flatMap(o => {
      const r = slots.slice(o, o + 5), ag = T.slots.slice(o, o + 5).map(s => s.agent), full = ag.every(Boolean) && new Set(ag).size === 5;
      const sees = r.filter(s => s.ok && sur(s));
      if (!full || r.every(s => s.ok) || !sees.every(s => ag.includes(s.agent)) || sees.every(s => ag[r.indexOf(s)] === s.agent)) return r;
      return ag.map(a => r.find(s => s.agent === a) || VIDE);
    });
  }

  function push(R, now) {
    const ev = [], sure = R.l[1] > .85 && R.r[1] > .85, tm = R.time[1] > .8, faces = R.slots.filter(s => s.ok).length;
    // la barre est-elle à l'écran ? (menus, choix des agents, fin de partie : non)
    if ((sure && (tm || R.planted)) || faces >= 2) { seenAt = now; seen++; } else seen = 0;
    if (seen >= 2) T.vu = true; else if (now - seenAt > 1500) T.vu = T.sur = false;
    if (!seen) return { T, ev };

    // chrono : il descend d'une seconde par seconde ; une valeur qui saute doit être lue deux fois
    const s = tm ? sec(R.time[0]) : null, guess = anchor ? anchor.s - (now - anchor.t) / 1000 : null; let jump = false;
    if (s !== null && s <= 105) {
      if (anchor && Math.abs(s - guess) <= 1.6) { anchor = { s, t: now }; T.time = txt(s); }
      else if (run.time && now - run.time.t < 1500 && Math.abs(run.time.s - (now - run.time.t) / 1000 - s) <= 1.6) { jump = guess === null || s > guess + 4; anchor = { s, t: now }; T.time = txt(s); run.time = null; }
      else run.time = { s, t: now };
    } else if (anchor && now - anchor.t < 10000 && !T.planted) T.time = txt(Math.max(0, Math.ceil(guess)));

    // spike posé
    if (R.planted !== T.planted && again('planted', R.planted, R.planted ? 2 : 3)) { T.planted = R.planted; if (T.planted) { anchor = null; if (T.score) ev.push({ kind: 'spike' }); } }
    if (R.planted === T.planted) run.planted = null;

    // attaque : la barre rouge
    if (R.atk && R.atk !== T.atk && again('atk', R.atk, 5)) T.atk = R.atk; else if (R.atk === T.atk) run.atk = null;

    // score : un round de plus est pris vite, tout autre saut doit durer
    if (R.l[1] > .9 && R.r[1] > .9) {
      const n = { l: R.l[0], r: R.r[0] }, c = T.score, d = c && [n.l - c.l, n.r - c.r], one = d && ((d[0] === 1 && !d[1]) || (d[1] === 1 && !d[0]));
      if (c && !d[0] && !d[1]) { run.score = null; T.sur = true; }
      else if (again('score', n.l + '-' + n.r, !c ? 3 : one ? 2 : n.l + n.r === 0 ? 5 : 12)) {
        T.score = n; T.sur = true; run.score = null;
        if (!sum(n)) T.pist = [null, null];
        if (one) { const w = d[0] ? 'l' : 'r'; if (sum(n) === 1) T.pist[0] = w; if (sum(n) === 13) T.pist[1] = w; ev.push({ kind: 'round', side: w }); T.live = false; scoreAt = now; }
        else { T.round = sum(n) + 1; T.live = true; said = {}; ev.push({ kind: 'raz' }); }
      }
    }
    // nouveau round : le chrono repart de plus haut
    if (T.sur && !T.live && (jump && now - scoreAt > 1500 || now - scoreAt > 12000)) {
      T.live = true; T.round = sum(T.score) + 1; said = {};
      // un round de plus finirait la map (13, ou deux d'avance en prolongation)
      for (const k of ['l', 'r']) { const a = T.score[k], b = T.score[other(k)]; if (a >= 12 && a > b && !(a >= 13 && a - b > 1)) ev.push({ kind: 'point', side: k }); }
    }

    // joueurs
    const L = place(R.slots), bar = L.some(x => x.ok || x.bar >= 20);
    if (bar) L.forEach((r, i) => {
      const t = T.slots[i];
      if (sur(r) && r.agent !== t.agent) { if (again('ag' + i, r.agent, 3)) t.agent = r.agent; } else if (r.agent === t.agent) run['ag' + i] = null;
      if (r.alive !== t.alive) { if (again('al' + i, r.alive, r.alive ? 3 : 2)) { t.alive = r.alive; t.hp = t.alive ? r.hp : 0; } } else run['al' + i] = null;
      // vie : confirmée par la lecture suivante
      const h = r.hp >= .85 ? 1 : r.hp, was = run['hp' + i]; run['hp' + i] = h;
      if (t.alive && r.alive && Math.abs(h - was) < .1 && (h === 1 || Math.abs(h - t.hp) >= .05)) t.hp = h;
      if (r.ok && r.ult !== t.ult) { if (again('ul' + i, r.ult, 4)) t.ult = r.ult; } else run['ul' + i] = null;
    });
    const on = L.findIndex(x => x.on), sp = L.findIndex(x => x.spike);
    if (on >= 0) { onAt = now; T.slots.forEach((t, i) => t.on = i === on); } else if (now - onAt > 1500) T.slots.forEach(t => t.on = false);
    if (T.planted || again('sp', sp, sp < 0 ? 5 : 2)) T.slots.forEach((t, i) => t.spike = !T.planted && i === sp);

    // seul contre plusieurs : une fois par équipe et par round
    if (T.live && T.score) for (const k of ['l', 'r']) {
      const me = T.slots.slice(k === 'l' ? 0 : 5, k === 'l' ? 5 : 10), n = T.slots.slice(k === 'l' ? 5 : 0, k === 'l' ? 10 : 5).filter(x => x.alive).length, one = me.filter(x => x.alive).length === 1;
      if (again('cl' + k, one && n > 1, 3) && one && n > 1 && !said[k]) { said[k] = true; ev.push({ kind: 'clutch', side: k, i: T.slots.indexOf(me.find(x => x.alive)), n }); }
    }
    return { T, ev };
  }
  return { push, T };
}

/* ---------- 2. liaison avec le match et l'affichage ---------- */
const Auto = (() => {
  const h = new URLSearchParams(location.hash.slice(1)), KEY = h.has('obs') ? h.get('obs') : null;   // mot de passe d'OBS, mis dans l'adresse par le fichier OBS
  let wk = null, run = false, ready = false, suivi = Suivi(), left = 'A', shown = false, info = { st: 'arret', d: '' }, ev = null, evT = 0, sent = '', sentAt = 0, sentT = 0;
  const other = k => k === 'A' ? 'B' : 'A';
  const team = side => side === 'l' ? left : other(left);
  let seen = 'A';

  /* l'équipe de gauche : celle dont les agents ressemblent le plus à une compo de la régie */
  function sides(T) {
    const ag = [T.slots.slice(0, 5), T.slots.slice(5)].map(s => s.map(x => normName(x.agent)).filter(Boolean)); if (ag[0].length < 3 && ag[1].length < 3) return;
    const n = (list, k) => { const r = S.players[k].map(p => normName(p.agent)); return list.filter(a => r.includes(a)).length; };
    const d = n(ag[0], 'A') + n(ag[1], 'B') - n(ag[0], 'B') - n(ag[1], 'A'); if (d) seen = d > 0 ? 'A' : 'B';
  }
  /* nom du joueur d'après son agent ; s'il ne manque qu'un joueur, c'est celui qui reste */
  function names(slots, k) {
    const free = S.players[k].slice(), out = slots.map(s => { const i = free.findIndex(p => p.agent && normName(p.agent) === normName(s.agent)); return i < 0 ? null : free.splice(i, 1)[0]; });
    if (free.length === 1) { const i = out.indexOf(null); if (i >= 0) out[i] = free[0]; }
    return slots.map((s, i) => ({ agent: s.agent || (out[i] ? out[i].agent : ''), name: out[i] ? out[i].name : '', hp: s.alive ? s.hp : 0, dead: !s.alive, spike: s.spike, on: s.on, ult: s.ult && s.alive }));
  }
  function state(T) {
    const r = other(left);
    return { left, atk: T.atk ? team(T.atk) : null, round: T.round, time: T.time, spike: T.planted, score: { [left]: T.score.l, [r]: T.score.r }, players: { [left]: names(T.slots.slice(0, 5), left), [r]: names(T.slots.slice(5), r) }, event: ev };
  }
  function event(e, d) {
    if (e.kind === 'raz') { ev = null; return; }   // nouvelle partie, ou overlay lancé en cours de map
    const k = e.side && team(e.side), o = { kind: e.kind };
    if (k) o.team = k;
    if (e.kind === 'clutch') { o.name = d.players[k][e.i % 5].name || d.players[k][e.i % 5].agent; o.n = e.n; }
    if (e.kind === 'point') { const s = seriesScore(S); o.kind = s[k.toLowerCase()] + 1 >= s.need ? 'match' : 'map'; }
    ev = o; evT = performance.now();
  }
  function lu(R, t) {
    const { T, ev: list } = suivi.push(R, t);
    sides(T); const l = S.jeu.swap ? other(seen) : seen; if (l !== left) { left = l; T.sur = false; }
    if (T.score) {
      let d = state(T); list.forEach(e => event(e, d)); if (ev && performance.now() - evT > 4500) ev = null; d.event = ev;
      if (ready) HUD.set(d, !shown);
    }
    show(); report();
  }
  const want = () => S.jeu.on && S.screen === 'none' && !PREVIEW && !DEBUG;
  function show() {
    const on = !!(run && ready && want() && suivi.T.vu && (shown || suivi.T.sur));
    if (on === shown) return; shown = on; HUD.show(on); updateBug(on ? 0 : .3);
  }
  /* ce que la régie doit savoir : état d'OBS, score lu, pistols, mi-temps */
  function status() {
    const T = suivi.T, o = { st: info.st, d: info.d, vu: run && info.st === 'ok' && T.vu };
    if (T.sur && o.vu) {
      const r = other(left), at = T.atk && team(T.atk);
      Object.assign(o, { score: { [left]: T.score.l, [r]: T.score.r }, pist: T.pist.map(p => p && team(p)), atk: at && T.live && T.round <= 24 ? (T.round <= 12 ? at : other(at)) : null, agents: T.slots.filter(s => s.agent).length, noms: 0 });
      o.noms = [[left, 0], [r, 5]].reduce((n, [k, i]) => n + T.slots.slice(i, i + 5).filter(s => s.agent && S.players[k].some(p => normName(p.agent) === normName(s.agent))).length, 0);
    }
    return o;
  }
  function report(force) {
    if (!LNK || !S.jeu.on) return; const o = status(), k = JSON.stringify(o), now = Date.now(); if (k === sent && !force) return;
    clearTimeout(sentT); if (now - sentAt < 1000) { sentT = setTimeout(report, 1000 - (now - sentAt)); return; }
    sent = k; sentAt = now; LNK.send('jeu', o);
  }
  function start() {
    run = true; if (KEY === null) { info = { st: 'fichier', d: '' }; return report(); }
    if (!wk) {
      try { wk = new Worker('lecture.js'); } catch (e) { info = { st: 'absent', d: '' }; return report(); }
      wk.onmessage = e => { if (!run) return; if (e.data.lu) lu(e.data.lu, e.data.t); else { info = { st: e.data.st, d: e.data.d }; if (info.st !== 'ok') { suivi.T.vu = suivi.T.sur = false; show(); } report(); } };
      HUD.ready().then(() => { ready = true; });
    }
    const icons = Object.values(VAPI.agents || {}).map(a => ({ name: a.name, icon: a.icon }));
    wk.postMessage({ start: { port: num(h.get('port')) || 4455, key: KEY, icons } });
  }
  let look = '';
  /* appelé à chaque changement d'état de la régie */
  function sync() {
    const w = want(), l = JSON.stringify([S.teamA.name, S.teamA.tag, S.teamA.color, logoId(S.teamA.logo || ''), S.teamB.name, S.teamB.tag, S.teamB.color, logoId(S.teamB.logo || ''), S.brand.lang, seriesScore(S)]);
    if (l !== look) { look = l; HUD.stale(); }
    if (w && !run) start(); else if (!w && run) { run = false; suivi.T.vu = suivi.T.sur = false; if (wk) wk.postMessage({ stop: true }); info = { st: 'arret', d: '' }; }
    show(); report();
  }
  return { sync, report, lu, get shown() { return shown; }, get suivi() { return suivi; }, get dernier() { return ev; } };
})();

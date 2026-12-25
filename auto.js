'use strict';
/* PRIZM Cast : overlay de jeu automatique.
   1. Suivi : transforme les lectures brutes de lecture.js (10 par seconde) en un état stable, et en déduit rounds, clutchs et balles de match ;
   2. Auto : relie ce suivi au match de la régie (équipes, noms) et à l'affichage (jeu.js). */

/* ---------- 1. suivi ---------- côtés 'l' et 'r' : ce qui est à gauche et à droite dans la barre de Valorant
   la : la barre est à l'écran en ce moment ; vu : la partie est suivie, même si la barre disparaît un moment (menu, Alt+Tab, OBS qui perd le jeu)
   sur : le score a été relu depuis que la barre est là et que les équipes sont placées (sinon on donnerait l'ancien score à la mauvaise équipe)
   Argent, arme, bouclier et compétences ne sont pas à l'écran pour tout le monde : on retient ce qui a été vu depuis le début du round. */
const GARDE = 120000, FIN = 5000;   // sans la barre, l'overlay garde la dernière image 2 min ; 5 s si la map est finie
function Suivi() {
  const vide = () => ({ cr: null, ab: null, arme: '', sh: null });
  const T = { vu: false, la: false, tab: false, achat: false, score: null, sur: false, time: '', planted: false, atk: null, cote: null, round: 1, live: false, pist: [null, null], hist: [], slots: Array.from({ length: 10 }, () => ({ agent: '', alive: true, hp: 1, ult: false, on: false, spike: false, soin: false, pts: null, kda: null, d0: null, ...vide() })) };
  const tot = {};   // points d'ultime demandés par agent, retenus dès qu'ils ont été lus
  const run = {}; let seenAt = -1e9, seen = 0, anchor = null, scoreAt = -1e9, onAt = 0, parti = 0, finAt = -1e9, tAv = 0, sainAt = 0, qui = -1, said = {}, tabAt = -1e9, wasOn = -1, voile = 0, spA = 0; const bars = T.slots.map(() => []);
  /* vrai quand la même valeur revient n fois de suite, depuis au moins ms */
  let now = 0; const again = (k, v, n, ms) => { const r = run[k]; if (r && r.v === v) r.n++; else run[k] = { v, n: 1, t: now }; return run[k].n >= n && now - run[k].t >= (ms || 0); };
  /* preuves : chaque lecture pèse selon sa netteté, une lecture contraire en retire. Une lecture nette va vite, une lecture douteuse doit durer */
  const poids = {}, preuve = (k, x, seuil) => { const v = poids[k] = Math.max(0, (poids[k] || 0) + x); if (v < seuil) return false; poids[k] = 0; return true; };
  const sum = s => s.l + s.r, sec = t => +t[0] * 60 + +t.slice(2), txt = s => `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`;
  const other = k => k === 'l' ? 'r' : 'l';
  /* historique : T.hist[n - 1] = { s: côté gagnant, how: 'e' élimination, 'd' désamorcé, 't' temps écoulé, 'x' explosion, null pas su }.
     Vu en direct, on le déduit ; le tableau (Tab) donne tous les rounds, même ceux d'avant le lancement, et a le dernier mot. */
  let fin = null, plant = null, vus = [], avant = null; const cible = [], vert = [], moy = Array(10).fill(0), moyS = Array(10).fill(0);
  const half = n => n <= 12 ? 0 : n <= 24 ? 1 : n - 23, attack = n => T.atk && ((half(n) - half(T.live ? T.round : sum(T.score))) & 1 ? other(T.atk) : T.atk);
  /* plant : heure de la pose, 0 si on ne l'a pas vue, null sans spike posé ; il explose 45 s après */
  function conclu() {
    const { n, w, at, clock } = fin, h = T.hist[n - 1], dead = k => T.slots.slice(k === 'l' ? 0 : 5, k === 'l' ? 5 : 10).every(t => !t.alive), a = attack(n); fin = null; if (!h || h.how || !a) return;
    h.how = w === a ? (plant !== null && (plant ? at - plant > 44000 : !dead(other(w))) ? 'x' : 'e') : plant !== null ? 'd' : !dead(a) && clock !== null && clock < 3 ? 't' : 'e';
  }
  function frise(H) {
    const n = T.score ? sum(T.score) : 0; if (!n || n > 24 || !T.sur || !T.atk) return; const L = H.slice(0, n); if (L.some(x => !x)) return;
    // lecture gardée seulement si le compte de chaque équipe tombe juste et si la ligne rouge est bien celle de l'attaque
    if (L.filter(x => !x.w).length !== T.score.l || L.some(x => (x.d[x.w] < 0) !== ((x.w ? 'r' : 'l') === T.atk))) return;
    L.forEach((x, i) => {
      const s = x.w ? 'r' : 'l', a = attack(i + 1), can = !a ? 'edtx' : s === a ? 'ex' : 'edt'; let v = vus[i]; if (!v || v.s !== s) v = vus[i] = { s, n: 0, m: { e: 0, d: 0, t: 0, x: 0 } };
      v.n++; for (const k in v.m) v.m[k] += x.m[k]; const o = [...can].sort((p, q) => v.m[q] - v.m[p]), h = T.hist[i], sure = (v.m[o[0]] - v.m[o[1]]) / v.n > .05;
      T.hist[i] = { s, how: sure ? o[0] : h && h.s === s ? h.how : null };
    });
    T.hist.length = n;
  }

  /* la barre n'est plus lue : le chrono continue, le reste ne bouge pas */
  const finie = () => { const s = T.score; return !!s && Math.max(s.l, s.r) >= 13 && Math.abs(s.l - s.r) > 1; };
  function absent(at) {
    now = at;
    if (now - seenAt > 1500) { T.la = T.sur = T.tab = false; }
    if (now - seenAt > (finie() ? FIN : GARDE)) T.vu = false;
    if (anchor && !T.planted) T.time = txt(Math.max(0, Math.ceil(anchor.s - (now - anchor.t) / 1000)));
  }

  /* K/D/A du tableau : lus deux fois de suite pareils. Ils ne peuvent que monter pendant une map : une baisse doit durer 2 s */
  function lireKda(t, i, v) {
    if (t.kda && t.kda.join() === v.join()) { run['kd' + i] = null; return; }
    if (again('kd' + i, v.join(), !t.kda || v.every((x, j) => x >= t.kda[j] && x - t.kda[j] < 6) ? 2 : 4, v.every((x, j) => !t.kda || x >= t.kda[j] && x - t.kda[j] < 6) ? 0 : 2000)) { t.kda = v; if (t.d0 === null || v[1] < t.d0) t.d0 = t.alive ? v[1] : Math.max(0, v[1] - 1); }
  }

  function push(R, at, bas, tab, hist) {
    now = at;
    const ev = [], sure = R.l[1] > .85 && R.r[1] > .85, tm = R.time[1] > .8, faces = R.slots.filter(s => s.ok).length;
    // la barre est-elle à l'écran ? (menus, choix des agents, fin de partie : non)
    if ((sure && (tm || R.planted)) || faces >= 2) { seenAt = now; seen++; } else seen = 0;
    if (seen >= 2) T.vu = T.la = true;
    if (!seen) { absent(now); return { T, ev }; }

    // chrono : il descend d'une seconde par seconde ; une valeur qui saute doit être lue deux fois
    const guess = anchor ? anchor.s - (now - anchor.t) / 1000 : null, P = R.time[2]; let s = tm ? sec(R.time[0]) : null, jump = false;
    if (s === null && P && guess !== null && guess > 0) { let b = 0, k = 0; for (let i = Math.max(0, Math.floor(guess) - 1); i <= Math.min(100, Math.ceil(guess) + 1); i++) if (P[i] > b) { b = P[i]; k = i; } if (b > .3) s = k; }   // décor clair : on sait à peu près quelle heure il est, une lecture moyenne suffit
    if (s === null && P && T.achat && guess !== null && guess < 1.2 && Math.max(P[100], P[99]) > .2) { s = P[100] > P[99] ? 100 : 99; run.time = { s, t: now - 1, w: 2 }; }   // fin des achats : le chrono repart de 1:40
    if (s === null && P && !R.planted && R.time[1] > (T.live ? .25 : .05)) s = sec(R.time[0]);   // lecture douteuse : elle compte pour ce qu'elle vaut, jusqu'à en avoir assez
    if (s !== null && s <= 105) {
      if (anchor && Math.abs(s - guess) <= 1.6) { if (!s || s !== anchor.s && s !== anchor.lu || Math.abs(s - guess - .5) > .8) anchor = { s, t: now }; anchor.lu = s; T.time = txt(s); run.time = null; }   // calé sur l'instant où le chiffre change
      else if (run.time && now - run.time.t < 1500 && Math.abs(run.time.s - (now - run.time.t) / 1000 - s) <= 1.6 && (run.time.w = (run.time.w || 1) + (tm ? 1 : R.time[1])) > (guess !== null && !T.live && s <= 46 && guess - s > 8 ? 1 : guess === null || guess < 1.5 || Math.abs(s - guess) > 8 ? 1.5 : tm && s > guess ? 3 : 5)) {   // un petit écart alors que l'heure est connue : presque toujours un chiffre mal lu
        jump = guess === null || s > guess + 4 || !T.live && s > 8;   // round fini avant la fin du temps : le chrono descend d'un coup à celui des achats
        anchor = { s, t: now }; T.time = txt(s); run.time = null; if (jump) T.achat = s <= 46; }
      else if (!run.time || now - run.time.t > 1500 || Math.abs(run.time.s - (now - run.time.t) / 1000 - s) > 1.6) run.time = { s, t: now, w: tm ? 1 : R.time[1] };
    } else if (T.achat && T.live && anchor && guess < (anchor.s ? -.15 : -1)) { anchor = { s: 100, t: anchor.t + anchor.s * 1000 }; T.time = txt(100); T.achat = false; run.time = null; }   // chrono illisible à la fin des achats : le round part toujours de 1:40
    else if (anchor && now - anchor.t < 10000 && !T.planted) T.time = txt(Math.max(0, Math.ceil(guess)));

    // spike posé : deux images nettes ; sur un décor rouge ou orange, l'icône se devine et le chrono, qu'on devrait lire, a disparu : une seconde. Il le reste tant qu'elle se devine et qu'aucun chrono n'est lisible
    const devine = R.plv && !tm && Math.abs(R.plv[1]) > .35, net = !R.plv || R.plv[0] > 1.1;
    if (T.planted ? !R.planted && !devine && again('planted', false, 3, tm ? 0 : 4000) : preuve('pose', R.planted ? net ? 1 : .6 : R.plv && R.plv[0] > .3 && R.time[1] < .1 && R.tc < 120 ? .2 : -.6, 2)) {
      T.planted = !T.planted; run.planted = null; if (T.planted) { plant = seen > 9 && T.live ? now : 0; anchor = null; T.achat = false; if (T.score) ev.push({ kind: 'spike' }); }
    }
    if (T.planted && (R.planted || devine)) run.planted = null;

    // attaque : la barre rouge
    if (R.atk && R.atk !== T.atk && again('atk', R.atk, 4, 500)) T.atk = R.atk; else if (R.atk === T.atk) run.atk = null;

    // score : un round de plus est pris vite, tout autre saut doit durer
    // le score connu, ou un round de plus d'un côté : on compare ce que chacun explique de l'image. Deux rounds ne finissent pas à moins de 8 s d'écart
    let plus = null; const c = T.score, pl = R.l[2], pr = R.r[2];
    if (c && pl && pr) {
      const q = (l, r) => (pl[l] || 0) * (pr[r] || 0), q0 = q(c.l, c.r), ql = q(c.l + 1, c.r), qr = q(c.l, c.r + 1), libre = now - scoreAt > 8000;
      // un round finit par une équipe éliminée, le spike ou le temps ; sinon il en faut trois fois plus pour y croire
      if (T.planted || guess === null || guess < 2 || !T.live || !T.slots.slice(0, 5).some(t => t.alive) || !T.slots.slice(5).some(t => t.alive)) finAt = now; const finir = now - finAt < 12000;
      if (q0 > .5) T.sur = true;
      for (const [k, a, b] of [['l', ql, qr], ['r', qr, ql]]) if (preuve('plus' + k, a < .25 ? -.3 : Math.log((a + .1) / (Math.max(q0, b) + .1)), finir ? 4.5 : 14) && libre && T.sur) plus = { l: c.l + (k === 'l'), r: c.r + (k === 'r') };
    }
    if (plus || R.l[1] > .9 && R.r[1] > .9) {
      const n = plus || { l: R.l[0], r: R.r[0] }, d = c && [n.l - c.l, n.r - c.r], one = d && ((d[0] === 1 && !d[1]) || (d[1] === 1 && !d[0]));
      if (c && !d[0] && !d[1]) { run.score = null; T.sur = true; }
      else if (plus || again('score', n.l + '-' + n.r, !c ? 3 : one && !pl ? 2 : one ? 4 : 5, !c || one && !pl ? 0 : n.l + n.r === 0 ? 800 : 2000)) {
        poids.plusl = poids.plusr = 0;
        T.score = n; T.sur = true; run.score = null;
        if (!sum(n)) T.pist = [null, null];
        if (one) { T.hist[sum(n) - 1] = { s: d[0] ? 'l' : 'r', how: null }; T.hist.length = sum(n); fin = { n: sum(n), w: d[0] ? 'l' : 'r', at: now, clock: guess }; } else { T.hist = []; vus = []; fin = null; }
        if (one) { const w = d[0] ? 'l' : 'r'; avant = { atk: T.atk, n: sum(n) + 1 }; if (sum(n) === 1) T.pist[0] = w; if (sum(n) === 13) T.pist[1] = w; ev.push({ kind: 'round', side: w }); T.live = false; scoreAt = now; }
        else { T.round = sum(n) + 1; T.live = true; said = {}; avant = null; T.slots.forEach(t => Object.assign(t, vide(), { pts: null, kda: null, d0: null })); ev.push({ kind: 'raz' }); }
      }
    }
    if (fin && now - fin.at > 1000) conclu();
    // nouveau round : le chrono repart de plus haut
    if (T.sur && !T.live && (jump && now - scoreAt > 1500 || now - scoreAt > 12000)) {
      if (fin) conclu(); plant = null; T.live = true; T.round = sum(T.score) + 1; said = {}; T.slots.forEach(t => Object.assign(t, vide(), { d0: t.kda && t.kda[1] }));   // les achats repartent de zéro ; d0 : morts au début du round
      // un round de plus finirait la map (13, ou deux d'avance en prolongation)
      for (const k of ['l', 'r']) { const a = T.score[k], b = T.score[other(k)]; if (a >= 12 && a > b && !(a >= 13 && a - b > 1)) ev.push({ kind: 'point', side: k }); }
    }

    // joueurs
    const bar = R.slots.some(x => x.ok || x.bar >= 20);
    /* vie : la nouvelle valeur doit expliquer l'image nettement mieux que la valeur affichée ; les preuves s'additionnent, une image illisible (décor blanc) n'en apporte pas */
    function vie(t, r, i) {
      const k = 'hp' + i, c = cible[i]; if (!r.alive || !t.alive || r.hp === null) { if (!r.alive) poids[k] = 0; return; }
      const h = r.hp, at = v => { const x = Math.max(0, Math.min(50, v * 50)), a = Math.floor(x); return r.pr[a] + (a < 50 ? (r.pr[a + 1] - r.pr[a]) * (x - a) : 0); };
      if (Math.abs(h - t.hp) < .025) { poids[k] = 0; return; }
      if (c === undefined || Math.abs(h - c) > .05) poids[k] = 0; cible[i] = h;
      // la vie ne remonte que pendant un soin (barre verte) ou au début d'un round ; sinon c'est souvent un décor clair qui passe au bout de la barre : il faut une demi-seconde d'accord
      const monte = r.pr && h > t.hp && r.col !== 'vert' && now - (vert[i] || -1e9) > 1500 && !T.achat && T.live;
      if (preuve(k, r.pr ? Math.max(-2, Math.min(2.5, at(h) - at(t.hp) - .8)) : 2.5, monte ? 12 : 4)) t.hp = h;
    }
    if (bar) R.slots.forEach((r, i) => {
      const t = T.slots[i];
      if (r.agent && r.agent !== t.agent) { if (again('ag' + i, r.agent, r.sim > .78 ? 3 : 4, r.sim > .78 ? 0 : 3000)) t.agent = r.agent; } else run['ag' + i] = null;   // portrait noyé dans le décor : on attend 3 s de lectures d'accord
      if (r.alive !== t.alive) { if (again('al' + i, r.alive, r.sur === false ? 4 : 2, r.sur === false ? 350 : 0)) { t.alive = r.alive; t.hp = t.alive ? r.hp === null ? 1 : r.hp : 0; if (!t.alive && t.kda && t.d0 !== null) t.kda = [t.kda[0], Math.max(t.kda[1], t.d0 + 1), t.kda[2]]; } } else run['al' + i] = null;
      if (r.alive && r.col === 'vert') vert[i] = now;
      vie(t, r, i);
      t.soin = r.alive && r.col === 'vert';
      if (!r.ult && r.ok) { if (t.faux && again('fx' + i, 1, 4)) t.faux = false; } else run['fx' + i] = null;
      const uv = r.ultv === undefined ? 1 : Math.max(-1, Math.min(1, (r.ultv - 3) / 70)) * (t.ult ? -1 : 1);   // boîte jaune nette : 3 lectures ; à peine visible : plus longtemps
      if (r.ok && !t.faux && (uv > 0 ? r.ult !== t.ult : poids['ul' + i] > 0)) { if (preuve('ul' + i, uv, 3)) { t.ult = r.ult; const m = tot[t.agent]; t.pts = m ? [t.ult ? m : 0, m] : null; } }   // prêt : plein ; utilisé : zéro
      else if (r.ok) poids['ul' + i] = 0;
    });
    // porteur du spike : toujours un attaquant ; il le garde tant que l'icône se devine sous lui et qu'aucune autre n'est plus nette
    const porte = T.slots.findIndex(x => x.spike), camp = T.live && !T.cote && R.atk === T.atk && T.atk; let sp = R.slots.findIndex(x => x.spike);
    R.slots.forEach((r, i) => { moyS[i] = porte < 0 && sp < 0 && r.alive ? moyS[i] + ((r.spv || 0) - moyS[i]) * .1 : 0; });
    if (sp >= 0 && camp && (sp < 5 ? 'l' : 'r') !== camp) sp = -1;
    if (sp < 0 && camp && porte < 0) { const d = camp === 'l' ? 0 : 5, m = moyS.slice(d, d + 5), h = Math.max(...m); const i = d + m.indexOf(h); if (h > (R.slots[i].spc < 150 ? .4 : .22) && m.every(v => v === h || v < h - .12)) sp = i; }   // décor clair : à peine visible, mais toujours au même endroit ; sur un décor sombre l'icône se voit mieux que ça
    if (porte >= 0 && porte !== sp && R.slots[porte].alive && R.slots[porte].spv > .25 && (sp < 0 || R.slots[sp].spv < R.slots[porte].spv + .25)) sp = porte;
    // joueur observé : une marque nette suffit, une marque faible doit dépasser l'ancienne plusieurs fois
    R.slots.forEach((r, i) => { moy[i] += ((r.onv || 0) - moy[i]) * .1; });
    const on = R.slots.findIndex(x => x.on), av = T.slots.findIndex(x => x.on), ona = av < 0 ? 0 : R.slots[av].onv || 0;
    if (on >= 0 && (on === av || R.slots[on].onv === undefined || preuve('on' + on, R.slots[on].onv - Math.max(0, ona) - .15, .4))) { onAt = now; if (on !== av) moy.fill(0); parti = 0; T.slots.forEach((t, i) => t.on = i === on); }
    // marque presque invisible (décor blanc) : la moyenne sur une à deux secondes finit par désigner quelqu'un
    else if (R.slots[0].onv !== undefined && (() => { let a = 0, b = -1; moy.forEach((v, i) => { if (v > moy[a]) a = i; }); moy.forEach((v, i) => { if (i !== a && v > b) b = v; }); return a !== av && moy[a] > .2 && moy[a] - b > .1 && (av < 0 || moy[av] < .12) && (qui = a) >= 0; })()) { onAt = now; parti = 0; T.slots.forEach((t, i) => t.on = i === qui); }
    // plus personne (caméra libre) : seulement si le décor laisserait voir la marque
    else if (av < 0 || R.slots[av].onv === undefined) { if (now - onAt > 1500) T.slots.forEach(t => t.on = false); }
    else { const pas = Math.min(500, now - tAv); parti = Math.max(0, parti + (ona > .36 ? -1e9 : R.slots[av].onc > 180 ? 0 : ona > .15 ? -pas : R.slots[av].onc < 120 && ona < .1 ? pas * 3 : pas)); if (parti > 1500) { T.slots.forEach(t => t.on = false); moy.fill(0); } }
    if (on < 0) R.slots.forEach((_, i) => { poids['on' + i] = 0; });
    // joueur observé : le bas de l'écran donne sa vie exacte, son argent et ses compétences
    if (bas && on >= 0 && on === wasOn) {
      const t = T.slots[on];
      if (bas.hp !== null && t.alive) { t.hp = bas.hp / 100; bars[on].length = 0; }
      if (bas.cr !== null && again('cr' + on, bas.cr, 2)) t.cr = bas.cr;
      if (bas.ab && again('ab' + on, bas.ab.join(), 2)) t.ab = bas.ab;
      // points d'ultime : on n'en perd qu'en l'utilisant, une baisse doit donc durer 2 s
      if (bas.ult && t.agent && !t.ult && (!tot[t.agent] || tot[t.agent] === bas.ult[1])) { if (again('up' + on, bas.ult.join(), 3, !t.pts || bas.ult[0] >= t.pts[0] ? 0 : 2000)) { t.pts = bas.ult.slice(); tot[t.agent] = bas.ult[1]; } }
    }
    wasOn = on; tAv = now;
    // tableau ouvert (Tab) : chaque ligne est rangée d'après son agent
    if (tab) {
      tabAt = now; const has = (k, r) => T.slots.slice(k, k + 5).some(t => t.agent === r.agent), n = tab.reduce((s, r, i) => s + (r.agent ? (has(0, r) ? 1 : 0) - (has(5, r) ? 1 : 0) : 0) * (i < 5 ? 1 : -1), 0); 
      // mêmes agents des deux côtés : l'équipe verte (défense) est toujours en haut du tableau
      const sens = n || (T.atk === 'r' ? 1 : T.atk === 'l' ? -1 : 0);
      if (sens) [0, 5].forEach(o => {
        const rows = tab.slice(o, o + 5), base = (sens > 0) === (o === 0) ? 0 : 5, free = [0, 1, 2, 3, 4].map(i => base + i), at = rows.map(r => { const i = free.findIndex(k => r.agent && T.slots[k].agent === r.agent); return i < 0 ? -1 : free.splice(i, 1)[0]; });
        // les agents que la barre n'a pas encore reconnus : le portrait le plus proche, puis le dernier par élimination
        rows.forEach((r, i) => { if (at[i] >= 0 || !r.agent) return; const j = free.findIndex(k => !T.slots[k].agent && R.slots[k].near === r.agent); if (j >= 0) at[i] = free.splice(j, 1)[0]; });
        if (free.length === 1 && at.filter(k => k < 0).length === 1) at[at.indexOf(-1)] = free[0];
        rows.forEach((r, i) => { const t = T.slots[at[i]]; if (!t) return; if (!t.agent && r.agent) t.agent = r.agent; if (r.cr !== null) t.cr = r.cr; if (r.arme) t.arme = r.arme; if (r.arme || r.sh) t.sh = r.sh; if (r.kda && !r.kda.includes(null)) lireKda(t, at[i], r.kda); if (!r.ult) { if (t.faux) { t.faux = false; poids['ul' + at[i]] = 0; } return; }
          // un chiffre dans le tableau : l'ultime n'est pas prêt, même si un décor jaune derrière le portrait l'a fait croire
          if (r.ult[0] < r.ult[1] && (t.ult || R.slots[at[i]].ult)) { t.ult = false; t.faux = true; }
          t.pts = r.ult; if (t.agent) tot[t.agent] = r.ult[1]; });
      });
    }
    if (hist) frise(hist);
    // overlay lancé en plein round : des morts ou des blessés. Il faut que ça dure, les morts du round d'avant reviennent un instant après le chrono
    if (!T.achat || !T.slots.some(t => !t.alive || t.hp < .9 && now - scoreAt > 60000)) sainAt = now; else if (now - sainAt > 1500) T.achat = false;
    // changement de côté, dit pendant les achats : au round 13 c'est la règle, sans attendre la barre ; en prolongation, dès que la barre change de couleur
    const chg = T.live && T.achat && avant && avant.atk && avant.n === T.round && half(T.round) !== half(T.round - 1);
    T.cote = chg ? T.round === 13 ? other(avant.atk) : T.atk !== avant.atk ? T.atk : T.cote : null;
    T.tab = now - tabAt < 600;
    /* l'icône du porteur ne se voit plus : est-il sans le spike, ou est-ce le décor qui la cache ? Flash, fumée ou ciel clair derrière lui ou son voisin : ce temps-là compte dix fois moins (5 s au plus au lieu d'une demi-seconde).
       Mort, spike posé ou vu sous un autre joueur : tout de suite, comme avant */
    const clairA = i => i >= 0 && i < 10 && (i < 5) === (porte < 5) ? R.slots[i].spc || 0 : 0, cache = sp < 0 && porte >= 0 && R.slots[porte].alive && run.sp && run.sp.v < 0;   // run.sp : l'absence est déjà en train d'être comptée
    voile = cache ? voile + (clairA(porte) > 120 && Math.max(clairA(porte - 1), clairA(porte), clairA(porte + 1)) > 180 ? .9 * Math.min(500, now - spA) : 0) : 0; spA = now;
    if (T.planted || again('sp', sp, 2, sp < 0 ? 500 + voile : 0)) T.slots.forEach((t, i) => t.spike = !T.planted && i === sp);

    // seul contre plusieurs : une fois par équipe et par round
    if (T.live && T.score) for (const k of ['l', 'r']) {
      const me = T.slots.slice(k === 'l' ? 0 : 5, k === 'l' ? 5 : 10), n = T.slots.slice(k === 'l' ? 5 : 0, k === 'l' ? 10 : 5).filter(x => x.alive).length, one = me.filter(x => x.alive).length === 1;
      if (again('cl' + k, one && n > 1, 3) && one && n > 1 && !said[k]) { said[k] = true; ev.push({ kind: 'clutch', side: k, i: T.slots.indexOf(me.find(x => x.alive)), n }); }
    }
    return { T, ev };
  }
  return { push, absent, T };
}

/* ---------- 2. liaison avec le match et l'affichage ---------- */
const Auto = (() => {
  const h = new URLSearchParams(location.hash.slice(1)), KEY = h.has('obs') ? h.get('obs') : null;   // mot de passe d'OBS, mis dans l'adresse par le fichier OBS
  let wk = null, run = false, ready = false, suivi = Suivi(), left = 'A', shown = false, info = { st: 'arret', d: '' }, ev = null, evT = 0, coteR = 0, sent = '', sentAt = 0, sentT = 0, luAt = -1e9, luT = 0;
  const other = k => k === 'A' ? 'B' : 'A';
  const team = side => side === 'l' ? left : other(left);
  let seen = 'A';

  /* l'équipe de gauche : celle dont les agents ressemblent le plus à une compo de la régie */
  function sides(T) {
    const ag = [T.slots.slice(0, 5), T.slots.slice(5)].map(s => s.map(x => normName(x.agent)).filter(Boolean)); if (ag[0].length < 3 && ag[1].length < 3) return;
    const n = (list, k) => { const r = S.players[k].map(p => normName(p.agent)); return list.filter(a => r.includes(a)).length; };
    const d = n(ag[0], 'A') + n(ag[1], 'B') - n(ag[0], 'B') - n(ag[1], 'A'); if (d) seen = d > 0 ? 'A' : 'B';
  }
  /* joueur de la régie (son rang) d'après l'agent ; s'il n'en manque qu'un, c'est celui qui reste */
  function rangs(slots, k) {
    const free = [0, 1, 2, 3, 4], L = S.players[k], out = slots.map(s => { const i = free.findIndex(j => L[j].agent && normName(L[j].agent) === normName(s.agent)); return i < 0 ? -1 : free.splice(i, 1)[0]; });
    if (free.length === 1) { const i = out.indexOf(-1); if (i >= 0) out[i] = free[0]; }
    return out;
  }
  function names(slots, k) {
    const at = rangs(slots, k);
    return slots.map((s, i) => { const p = S.players[k][at[i]]; return { agent: s.agent || (p ? p.agent : ''), name: p ? p.name : '', hp: s.alive ? s.hp : 0, dead: !s.alive, spike: s.spike, on: s.on, ult: s.ult && s.alive, soin: s.soin, cr: s.cr, ab: s.ab, arme: s.arme, sh: s.sh, pts: s.pts, kda: s.kda }; });
  }
  function state(T) {
    const r = other(left);
    const atk = T.cote || T.atk;
    return { left, atk: atk ? team(atk) : null, cote: T.cote ? team(T.cote) : null, round: T.round, time: T.time, spike: T.planted, achat: T.achat, tab: T.tab, hist: Array.from(T.hist, h => h ? { k: team(h.s), how: h.how } : null), score: { [left]: T.score.l, [r]: T.score.r }, players: { [left]: names(T.slots.slice(0, 5), left), [r]: names(T.slots.slice(5), r) }, event: ev };
  }
  function event(e, d) {
    if (e.kind === 'raz') { ev = null; return; }   // nouvelle partie, ou overlay lancé en cours de map
    const k = e.side && team(e.side), o = { kind: e.kind };
    if (k) o.team = k;
    if (e.kind === 'clutch') { o.name = d.players[k][e.i % 5].name || d.players[k][e.i % 5].agent; o.n = e.n; }
    if (e.kind === 'point') { const s = seriesScore(S); o.kind = s[k.toLowerCase()] + 1 >= s.need ? 'match' : 'map'; }
    ev = o; evT = performance.now();
  }
  /* une erreur ici ne doit pas arrêter le suivi : on la dit à la régie à la troisième de suite, et on repart d'un suivi neuf au bout de trente */
  let casse = '', rates = 0;
  function lu(...a) {
    try { suit(...a); casse = ''; rates = 0; }
    catch (x) { if (!rates++) console.error('PRIZM Cast, suivi', x); if (rates === 3) { casse = String(x && x.message || x); report(); } if (rates % 30 === 0) suivi = Suivi(); }
  }
  function suit(R, t, bas, tab, hist) {
    luAt = performance.now(); luT = t; const { T, ev: list } = suivi.push(R, t, bas, tab, hist);
    sides(T); const l = S.jeu.swap ? other(seen) : seen; if (l !== left) { left = l; T.sur = false; }
    if (T.score) {
      let d = state(T); if (!(film && sauts && lus < 12)) list.forEach(e => event(e, d));   // vidéo : ce qu'on trouve en arrivant après un saut n'est pas un événement
      if (d.cote && d.round !== coteR && ev) { if (ev.kind === 'round') ev = null; else evT = performance.now() + HUD.COTE * 1000; }   // la balle de match attend la fin du changement de côté
      coteR = d.cote ? d.round : 0; if (ev && performance.now() - evT > (ev.kind === 'round' ? 6500 : 4500)) ev = null; d.event = ev;
      if (ready) HUD.set(d, !shown);
    }
    show(); report();
  }
  /* plus d'image du tout (jeu réduit, OBS relancé) : le temps passe quand même */
  /* le Worker donne son état toutes les 2 s. Plus rien pendant 20 tours de veille (10 s ; 30 s pendant qu'il se charge) : il est planté, on en lance un neuf */
  let silence = 0, veilleT = 0;
  function relance() { wk.onmessage = wk.onerror = null; wk.terminate(); wk = null; if (!run) return; info = { st: 'panne', d: '' }; suivi.T.sur = false; start(); report(); }
  /* la liste des agents n'est pas arrivée à temps (valorant-api lent ou en panne) : on la redemande jusqu'à l'avoir */
  let agentsT = 0;
  function agents() { vapiLoad(); clearInterval(agentsT); agentsT = setInterval(() => { if (!VAPI.agents) return vapiLoad(); clearInterval(agentsT); if (run) start(); }, 8000); }
  function veille() { if (wk && ++silence > 20) relance(); const d = performance.now() - luAt; if (!run || d < 1500) return; const T = suivi.T; suivi.absent(luT + d); if (T.score && T.vu && ready && shown) { if (ev && performance.now() - evT > (ev.kind === 'round' ? 6500 : 4500)) ev = null; HUD.set(Object.assign(state(T), { event: ev }), false); } show(); report(); }
  const want = () => S.screen === 'none' && (film || S.jeu.on && !PREVIEW && !DEBUG);
  function show() {
    const on = !!(run && ready && want() && suivi.T.vu && (shown || suivi.T.sur));
    if (on === shown) return; shown = on; HUD.show(on);
  }
  /* ce que la régie doit savoir : état d'OBS, score lu, pistols, mi-temps, K/D/A (dans l'ordre des joueurs de la régie) */
  function status() {
    const T = suivi.T, o = { st: casse ? 'bug' : info.st, d: casse || info.d, vu: run && info.st === 'ok' && T.la, garde: shown && !(info.st === 'ok' && T.la) };
    if (T.sur && o.vu) {
      const r = other(left), at = T.atk && team(T.atk);
      Object.assign(o, { score: { [left]: T.score.l, [r]: T.score.r }, pist: T.pist.map(p => p && team(p)), atk: at && T.live && T.round <= 24 ? (T.round <= 12 ? at : other(at)) : null, agents: T.slots.filter(s => s.agent).length, noms: 0 });
      o.noms = [[left, 0], [r, 5]].reduce((n, [k, i]) => n + T.slots.slice(i, i + 5).filter(s => s.agent && S.players[k].some(p => normName(p.agent) === normName(s.agent))).length, 0);
      if (T.slots.some(s => s.kda)) { o.kda = {}; [[left, 0], [r, 5]].forEach(([k, i]) => { const L = [null, null, null, null, null], sl = T.slots.slice(i, i + 5); rangs(sl, k).forEach((j, n) => { if (j >= 0) L[j] = sl[n].kda; }); o.kda[k] = L; }); }
    }
    return o;
  }
  function report(force) {
    if (film || !LNK || !S.jeu.on) return; const o = status(), k = JSON.stringify(o), now = Date.now(); if (k === sent && !force) return;
    clearTimeout(sentT); if (now - sentAt < 1000) { sentT = setTimeout(report, 1000 - (now - sentAt)); return; }
    sent = k; sentAt = now; LNK.send('jeu', o);
  }
  /* cadence réelle et freins, pour la régie : toutes les 5 s environ, toutes les 2 s pendant un frein. Pas dans status() : la régie y reprend le score lu, et effacerait une correction faite à la main */
  let freins = { n: 0, total: 0 }, cadAt = 0, cadF = false;
  function cadence(c, deja) {
    freins = { n: deja.n + c.n, total: deja.total + c.total }; const f = c.reste > 0, now = Date.now();
    if (film) { cadFilm = { ...c, at: now }; return; } if (!run || !LNK || !S.jeu.on || !f && !cadF && now - cadAt < 4500) return; cadAt = now; cadF = f; LNK.send('jeu', { cad: { ...c, ...freins } });
  }
  function start() {
    run = true; if (KEY === null && !film) { info = { st: 'fichier', d: '' }; return report(); }
    if (!wk) {
      try { wk = new Worker('lecture.js?v=1d852b1c'); } catch (e) { info = { st: 'absent', d: '' }; return report(); }
      /* cadence et freins : message à part, qui ne dit rien de l'état. Un Worker relancé repart de zéro, pas les totaux */
      const deja = freins; wk.addEventListener('message', e => { if (e.data.cad) { e.stopImmediatePropagation(); cadence(e.data.cad, deja); } });
      wk.onmessage = e => { if (!run) return; if (e.data.prise) donne(e.data.prise); else if (e.data.lu) { const t = film ? heureLue() : e.data.t; if (t === null) return; HUD.large(e.data.sx || 1); lu(e.data.lu, t, e.data.bas, e.data.tab, e.data.hist); if (garde && film) garder('lue', e.data, suivi.T); } else { info = { st: e.data.st, d: e.data.d }; if (info.st !== 'ok') suivi.T.sur = false; report(); } };
      if (!veilleT) veilleT = setInterval(veille, 500);
      HUD.ready().then(() => { ready = true; });
      silence = -40; wk.addEventListener('message', () => { silence = 0; });
      wk.onerror = () => { if (silence < 0) silence = 14; };   // lecture.js n'a pas pu se charger : nouvel essai dans 3 s
      if (!VAPI.agents) agents();
    }
    const icons = Object.values(VAPI.agents || {}).map(a => ({ name: a.name, icon: a.icon }));
    wk.postMessage({ start: { port: film ? 0 : num(h.get('port')) || 4455, film: !!film, key: KEY, ancienne: h.get('cadence') === 'ancienne', icons, armes: ARMES } });
  }
  /* page Aperçu : une vidéo ou une capture de match (<video> ou <img>) tient la place d'OBS. La boucle de lecture.js demande chaque image ici au lieu de la demander à OBS ; cadence, relecture, confirmations et coupures sont les mêmes.
     delai : temps de réponse simulé, en ms. heure : l'horloge du match ; elle suit la vidéo, s'arrête avec elle et ne recule jamais */
  /* garde : « Améliorer la lecture » (ameliorer.js), seulement quand il est allumé. Il reçoit une copie de chaque image de la vidéo, puis ce qui y a été lu. Une erreur chez lui ne touche pas la lecture */
  let garde = null; const garder = (f, ...a) => { try { garde[f](...a); } catch (x) { console.error('PRIZM Cast, améliorer la lecture', x); } };
  let film = null, delai = 60, demande = '', prise = null, heure = 0, pos = 0, posA = 0, sauts = 0, lus = 0, joue = false, entier = false, trouve = false, cadFilm = null;
  function lire(el) {
    if (film) film.removeEventListener('seeking', saut);
    film = el; suivi = Suivi(); ev = null; prise = null; sauts = lus = 0; joue = entier = trouve = false; cadFilm = null; luAt = posA = performance.now(); sync(); if (!el) return HUD.large(1);
    el.addEventListener('seeking', saut);
  }
  /* on est ailleurs dans la vidéo (barre de position, retour au début) : ce qui a été suivi jusque-là ne vaut plus rien. L'overlay sort et revient avec le nouvel état, comme au lancement */
  function saut() { suivi = Suivi(); ev = null; coteR = 0; prise = null; sauts++; lus = 0; joue = false; show(); }
  async function donne(id) {
    const el = film, v = !!el && el.tagName === 'VIDEO'; demande = id; if (!el) return;
    while (v && el.seeking) await new Promise(r => el.addEventListener('seeked', r, { once: true }));
    if (id !== demande || film !== el || !wk) return; if (v && el.readyState < 2) return wk.postMessage({ prise: id, ms: delai });
    const now = performance.now(), c = v ? el.currentTime * 1000 : now; if (prise && c < pos) saut(); const d = prise ? c - pos : 0;
    // vidéo arrêtée : la même image ne prouve rien de plus, et le temps du match s'arrête. Juste après un saut, on la lit quand même : il faut de quoi afficher l'overlay
    if (d > 0) joue = true; const arret = v && d === 0 && (joue && suivi.T.sur || lus > 40); heure += arret ? 0 : d > 0 ? d : now - posA; pos = c; posA = now; prise = { n: sauts, t: heure, arret };
    // pas en 16:9 : soit le jeu a des bandes noires autour (on garde le centre en 16:9), soit il est étiré (on prend tout, comme OBS). On essaie l'un puis l'autre jusqu'à voir la barre
    const w = v ? el.videoWidth : el.naturalWidth, h = v ? el.videoHeight : el.naturalHeight, k = !entier && Math.abs(w / h - 16 / 9) > .02, cw = k ? Math.min(w, Math.round(h * 16 / 9)) : w, ch = k ? Math.min(h, Math.round(w * 9 / 16)) : h; el.style.objectFit = k ? 'cover' : 'fill';
    let b = null; try { b = await createImageBitmap(el, (w - cw) >> 1, (h - ch) >> 1, cw, ch); } catch (e) {}   // sans image : la boucle fait comme quand OBS refuse une capture
    if (garde && b && v) garder('image', b, c / 1000);
    if (wk && film === el) wk.postMessage({ prise: id, image: b, ms: delai }, b ? [b] : []); else if (b) b.close();
  }
  /* heure de l'image qui vient d'être lue ; null si elle ne compte pas : prise avant un saut, ou vidéo arrêtée */
  function heureLue() { if (!prise || prise.n !== sauts) return null; if (prise.arret) { luAt = performance.now(); return null; } trouve = trouve || suivi.T.vu; if (++lus % 12 === 0 && !trouve) entier = !entier; return prise.t; }
  let look = '';
  /* appelé à chaque changement d'état de la régie */
  function sync() {
    const w = want(), l = JSON.stringify([S.teamA.name, S.teamA.tag, S.teamA.color, logoId(S.teamA.logo || ''), S.teamB.name, S.teamB.tag, S.teamB.color, logoId(S.teamB.logo || ''), S.brand.lang, MAT.style, seriesScore(S)]);
    if (l !== look) { look = l; HUD.stale(); }
    if (w && !run) start(); else if (!w && run) { run = false; suivi.T.vu = suivi.T.la = suivi.T.sur = suivi.T.tab = false; if (wk) wk.postMessage({ stop: true }); info = { st: 'arret', d: '' }; }
    show(); report();
  }
  return { sync, report, lu, lire, get shown() { return shown; }, get suivi() { return suivi; }, get dernier() { return ev; }, get film() { return film && { cad: cadFilm, st: casse ? 'bug' : info.st, d: casse || info.d }; }, get delai() { return delai; }, set delai(ms) { delai = ms; }, set garde(g) { garde = g; } };
})();

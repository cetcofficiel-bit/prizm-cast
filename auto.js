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
  const run = {}; let seenAt = -1e9, seen = 0, anchor = null, scoreAt = -1e9, onAt = 0, said = {}, tabAt = -1e9, wasOn = -1; const bars = T.slots.map(() => []);
  /* vrai quand la même valeur revient n fois de suite, depuis au moins ms */
  let now = 0; const again = (k, v, n, ms) => { const r = run[k]; if (r && r.v === v) r.n++; else run[k] = { v, n: 1, t: now }; return run[k].n >= n && now - run[k].t >= (ms || 0); };
  /* preuves : chaque lecture pèse selon sa netteté, une lecture contraire en retire. Une lecture nette va vite, une lecture douteuse doit durer */
  const poids = {}, preuve = (k, x, seuil) => { const v = poids[k] = Math.max(0, (poids[k] || 0) + x); if (v < seuil) return false; poids[k] = 0; return true; };
  const sum = s => s.l + s.r, sec = t => +t[0] * 60 + +t.slice(2), txt = s => `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`;
  const other = k => k === 'l' ? 'r' : 'l';
  /* historique : T.hist[n - 1] = { s: côté gagnant, how: 'e' élimination, 'd' désamorcé, 't' temps écoulé, 'x' explosion, null pas su }.
     Vu en direct, on le déduit ; le tableau (Tab) donne tous les rounds, même ceux d'avant le lancement, et a le dernier mot. */
  let fin = null, plant = null, vus = [], avant = null;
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
    if (s !== null && s <= 105) {
      if (anchor && Math.abs(s - guess) <= 1.6) { anchor = { s, t: now }; T.time = txt(s); }
      else if (run.time && now - run.time.t < 1500 && Math.abs(run.time.s - (now - run.time.t) / 1000 - s) <= 1.6) { jump = guess === null || s > guess + 4; anchor = { s, t: now }; T.time = txt(s); run.time = null; if (jump) T.achat = s <= 46 && !T.planted; }
      else run.time = { s, t: now };
    } else if (anchor && now - anchor.t < 10000 && !T.planted) T.time = txt(Math.max(0, Math.ceil(guess)));

    // spike posé
    if (R.planted !== T.planted && again('planted', R.planted, R.planted ? 2 : 3, R.planted || tm ? 0 : 4000)) { T.planted = R.planted; if (T.planted) { plant = seen > 9 && T.live ? now : 0; anchor = null; T.achat = false; if (T.score) ev.push({ kind: 'spike' }); } }
    if (R.planted === T.planted) run.planted = null;

    // attaque : la barre rouge
    if (R.atk && R.atk !== T.atk && again('atk', R.atk, 4, 500)) T.atk = R.atk; else if (R.atk === T.atk) run.atk = null;

    // score : un round de plus est pris vite, tout autre saut doit durer
    // le score connu, ou un round de plus d'un côté : on compare ce que chacun explique de l'image. Deux rounds ne finissent pas à moins de 8 s d'écart
    let plus = null; const c = T.score, pl = R.l[2], pr = R.r[2];
    if (c && pl && pr) {
      const q = (l, r) => (pl[l] || 0) * (pr[r] || 0), q0 = q(c.l, c.r), ql = q(c.l + 1, c.r), qr = q(c.l, c.r + 1), libre = now - scoreAt > 8000;
      if (q0 > .5) T.sur = true;
      for (const [k, a, b] of [['l', ql, qr], ['r', qr, ql]]) if (preuve('plus' + k, Math.log((a + .02) / (Math.max(q0, b) + .02)), 5.5) && libre && T.sur) plus = { l: c.l + (k === 'l'), r: c.r + (k === 'r') };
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
    if (bar) R.slots.forEach((r, i) => {
      const t = T.slots[i];
      if (r.agent && r.agent !== t.agent) { if (again('ag' + i, r.agent, r.sim > .78 ? 3 : 4, r.sim > .78 ? 0 : 3000)) t.agent = r.agent; } else run['ag' + i] = null;   // portrait noyé dans le décor : on attend 3 s de lectures d'accord
      if (r.alive !== t.alive) { if (again('al' + i, r.alive, r.sur === false ? 4 : 2, r.sur === false ? 350 : 0)) { t.alive = r.alive; t.hp = t.alive ? r.hp : 0; if (!t.alive && t.kda && t.d0 !== null) t.kda = [t.kda[0], Math.max(t.kda[1], t.d0 + 1), t.kda[2]]; } } else run['al' + i] = null;
      // vie : deux lectures d'accord, sinon la valeur du milieu des trois dernières ; rien si la barre se confond avec le décor
      const L = bars[i]; if (!r.alive) L.length = 0; else if (r.hp !== null) { L.push(r.hp); if (L.length > 3) L.shift(); }
      if (t.alive && L.length > 1) { const u = L[L.length - 1], v = L[L.length - 2], h = Math.abs(u - v) < .04 ? u : L.length > 2 ? L.slice().sort((a, b) => a - b)[1] : t.hp; if (Math.abs(h - t.hp) >= .03 || h === 1) t.hp = h; }
      t.soin = r.alive && r.col === 'vert';
      if (!r.ult && r.ok) { if (t.faux && again('fx' + i, 1, 4)) t.faux = false; } else run['fx' + i] = null;
      const uv = r.ultv === undefined ? 1 : Math.max(-1, Math.min(1, (r.ultv - 10) / 110)) * (t.ult ? -1 : 1);   // boîte jaune nette : 3 lectures ; à peine visible : plus longtemps
      if (r.ok && !t.faux && (uv > 0 ? r.ult !== t.ult : poids['ul' + i] > 0)) { if (preuve('ul' + i, uv, 3)) { t.ult = r.ult; const m = tot[t.agent]; t.pts = m ? [t.ult ? m : 0, m] : null; } }   // prêt : plein ; utilisé : zéro
      else if (r.ok) poids['ul' + i] = 0;
    });
    const on = R.slots.findIndex(x => x.on), porte = T.slots.findIndex(x => x.spike), vu = R.slots.findIndex(x => x.spike), sp = vu < 0 && porte >= 0 && R.slots[porte].alive && R.slots[porte].spv > .25 ? porte : vu;   // sur un décor blanc le spike se devine : on ne l'enlève que s'il a vraiment disparu
    if (on >= 0 && (T.slots[on].on || !(R.slots[on].onv < .6) || again('on', on, 2))) { onAt = now; run.on = null; T.slots.forEach((t, i) => t.on = i === on); } else if (now - onAt > 1500) T.slots.forEach(t => t.on = false);
    // joueur observé : le bas de l'écran donne sa vie exacte, son argent et ses compétences
    if (bas && on >= 0 && on === wasOn) {
      const t = T.slots[on];
      if (bas.hp !== null && t.alive) { t.hp = bas.hp / 100; bars[on].length = 0; }
      if (bas.cr !== null && again('cr' + on, bas.cr, 2)) t.cr = bas.cr;
      if (bas.ab && again('ab' + on, bas.ab.join(), 2)) t.ab = bas.ab;
      // points d'ultime : on n'en perd qu'en l'utilisant, une baisse doit donc durer 2 s
      if (bas.ult && t.agent && !t.ult && (!tot[t.agent] || tot[t.agent] === bas.ult[1])) { if (again('up' + on, bas.ult.join(), 3, !t.pts || bas.ult[0] >= t.pts[0] ? 0 : 2000)) { t.pts = bas.ult.slice(); tot[t.agent] = bas.ult[1]; } }
    }
    wasOn = on;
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
    if (T.achat && T.slots.some(t => !t.alive || t.hp < .9)) T.achat = false;   // overlay lancé en plein round
    // changement de côté, dit pendant les achats : au round 13 c'est la règle, sans attendre la barre ; en prolongation, dès que la barre change de couleur
    const chg = T.live && T.achat && avant && avant.atk && avant.n === T.round && half(T.round) !== half(T.round - 1);
    T.cote = chg ? T.round === 13 ? other(avant.atk) : T.atk !== avant.atk ? T.atk : T.cote : null;
    T.tab = now - tabAt < 600;
    if (T.planted || again('sp', sp, 2, sp < 0 ? 500 : 0)) T.slots.forEach((t, i) => t.spike = !T.planted && i === sp);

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
  let wk = null, run = false, ready = false, suivi = Suivi(), left = 'A', shown = false, info = { st: 'arret', d: '' }, ev = null, evT = 0, coteR = 0, sent = '', sentAt = 0, sentT = 0, luAt = -1e9, luT = 0, film = null, filmT = 0, envoi = 0;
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
  function lu(R, t, bas, tab, hist) {
    luAt = performance.now(); luT = t; const { T, ev: list } = suivi.push(R, t, bas, tab, hist);
    sides(T); const l = S.jeu.swap ? other(seen) : seen; if (l !== left) { left = l; T.sur = false; }
    if (T.score) {
      let d = state(T); list.forEach(e => event(e, d));
      if (d.cote && d.round !== coteR && ev) { if (ev.kind === 'round') ev = null; else evT = performance.now() + HUD.COTE * 1000; }   // la balle de match attend la fin du changement de côté
      coteR = d.cote ? d.round : 0; if (ev && performance.now() - evT > (ev.kind === 'round' ? 6500 : 4500)) ev = null; d.event = ev;
      if (ready) HUD.set(d, !shown);
    }
    show(); report();
  }
  /* plus d'image du tout (jeu réduit, OBS relancé) : le temps passe quand même */
  function veille() { if (film) return; const d = performance.now() - luAt; if (!run || d < 1500) return; const T = suivi.T; suivi.absent(luT + d); if (T.score && T.vu && ready && shown) { if (ev && performance.now() - evT > (ev.kind === 'round' ? 6500 : 4500)) ev = null; HUD.set(Object.assign(state(T), { event: ev }), false); } show(); report(); }
  const want = () => S.screen === 'none' && (film || S.jeu.on && !PREVIEW && !DEBUG);
  function show() {
    const on = !!(run && ready && want() && suivi.T.vu && (shown || suivi.T.sur));
    if (on === shown) return; shown = on; HUD.show(on);
  }
  /* ce que la régie doit savoir : état d'OBS, score lu, pistols, mi-temps, K/D/A (dans l'ordre des joueurs de la régie) */
  function status() {
    const T = suivi.T, o = { st: info.st, d: info.d, vu: run && info.st === 'ok' && T.la, garde: shown && !(info.st === 'ok' && T.la) };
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
  function start() {
    run = true; if (KEY === null && !film) { info = { st: 'fichier', d: '' }; return report(); }
    if (!wk) {
      try { wk = new Worker('lecture.js?v=e39fca8d'); } catch (e) { info = { st: 'absent', d: '' }; return report(); }
      wk.onmessage = e => { envoi = 0; if (!run) return; if (e.data.lu) lu(e.data.lu, e.data.t, e.data.bas, e.data.tab, e.data.hist); else { info = { st: e.data.st, d: e.data.d }; if (info.st !== 'ok') suivi.T.sur = false; report(); } };
      setInterval(veille, 500);
      HUD.ready().then(() => { ready = true; });
    }
    const icons = Object.values(VAPI.agents || {}).map(a => ({ name: a.name, icon: a.icon }));
    wk.postMessage({ start: { port: film ? 0 : num(h.get('port')) || 4455, key: KEY, icons, armes: ARMES } });
  }
  /* page Aperçu : l'overlay lit une vidéo ou une capture de match (<video> ou <img>) au lieu d'OBS */
  function lire(el) {
    clearInterval(filmT); film = el; suivi = Suivi(); ev = null; envoi = 0; sync(); if (!el) return;
    const video = el.tagName === 'VIDEO'; let last = null;
    filmT = setInterval(async () => {
      if (envoi && performance.now() - envoi < 3000) return; const t = video ? el.currentTime * 1000 : performance.now();
      if (video && (el.readyState < 2 || el.seeking || t === last)) return;
      if (last !== null && (t < last || t - last > 5000)) suivi = Suivi();   // on a sauté ailleurs dans la vidéo
      last = t; envoi = performance.now(); try { const b = await createImageBitmap(el, { resizeWidth: 1280, resizeHeight: 720, resizeQuality: 'medium' }); if (film === el) wk.postMessage({ image: b, t }, [b]); else b.close(); } catch (e) { envoi = 0; }
    }, 100);
  }
  let look = '';
  /* appelé à chaque changement d'état de la régie */
  function sync() {
    const w = want(), l = JSON.stringify([S.teamA.name, S.teamA.tag, S.teamA.color, logoId(S.teamA.logo || ''), S.teamB.name, S.teamB.tag, S.teamB.color, logoId(S.teamB.logo || ''), S.brand.lang, MAT.style, seriesScore(S)]);
    if (l !== look) { look = l; HUD.stale(); }
    if (w && !run) start(); else if (!w && run) { run = false; suivi.T.vu = suivi.T.la = suivi.T.sur = suivi.T.tab = false; if (wk) wk.postMessage({ stop: true }); info = { st: 'arret', d: '' }; }
    show(); report();
  }
  return { sync, report, lu, lire, get shown() { return shown; }, get suivi() { return suivi; }, get dernier() { return ev; } };
})();

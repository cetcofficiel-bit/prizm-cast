'use strict';
/* PRIZM Cast : overlay de jeu. HUD.set(d) reçoit l'état lu sur l'image du jeu et n'anime que ce qui change.
   d = { left:'A', atk:'A'|'B'|null (équipe en attaque), round, time:'1:12', spike, score:{A,B}, players:{A:[{agent,name,hp:0..1,dead,spike,on}],B:[…]}, event:{kind,team,name,n} } */
const HUD = (() => {
  const FACE = { w: 104, h: 72, W: 560, L: -228, T: -58 };
  const SPIKE = '<svg viewBox="0 0 58 54" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="miter"><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M0 0H58L29 54ZM29 10L17 17V30L29 38L41 30V17Z"/><path d="M29 17L35 21V27L29 31L23 27V21Z" fill="currentColor" stroke="none"/></svg>';
  Object.assign(FR, { 'Spike planted': 'Spike posé', 'Match point': 'Balle de match', 'Map point': 'Balle de map', 'Round won': 'Round gagné', 'Round': 'Round', 'Attacking': 'Attaque' });
  let el, cur = null, evKey = '', evTl = null;
  const q = s => el.querySelector(s);
  const varsOf = k => `--c:var(--t${k.toLowerCase()});--c-rgb:var(--t${k.toLowerCase()}-rgb)`;
  const other = k => k === 'A' ? 'B' : 'A';
  function onColor(hex) { const [r, g, b] = hexRgb(hex); return (.2126 * r + .7152 * g + .0722 * b) > 105 ? '#07080b' : '#fff'; }

  function build(left) {
    if (!el) { el = document.createElement('div'); el.id = 'jeu'; document.getElementById('stage').insertBefore(el, document.getElementById('stg')); }
    const ss = seriesScore(S), need = Math.ceil(ss.format / 2), wins = { A: ss.a, B: ss.b };
    const team = (k, c) => { const t = teamOf(S, k);
      return `<div class="jx-tm ${c}" style="${varsOf(k)}">${safeLogo(t.logo) ? `<div class="lg">${logo(t)}</div>` : ''}<div class="tx"><div class="nm">${esc(t.name || t.tag)}</div>
        <div class="pp">${Array.from({ length: need }, (_, i) => `<i class="${i < wins[k] ? 'w' : ''}"></i>`).join('')}</div></div></div>
        <div class="jx-sc ${c}" style="${varsOf(k)}"><b class="n" data-sc="${k}" style="color:${onColor(t.color)}"></b></div>`; };
    const col = (k, c) => `<div class="jx-col ${c}" style="${varsOf(k)}">${[0, 1, 2, 3, 4].map(i => `<div class="jx-p" data-p="${k}${i}"></div>`).join('')}</div>`;
    el.innerHTML = `<div class="jx-ev"><div class="bx"></div></div>${['l', 'r'].map((c, i) => { const k = i ? other(left) : left; return `<div class="jx-atk ${c}" data-atk="${k}" style="${varsOf(k)}">${SPIKE}<span>${T('Attacking')}</span></div>`; }).join('')}
      <div class="jx-top">${team(left, 'l')}${team(other(left), 'r')}
        <div class="jx-mid"><div class="rd"></div><div class="tm n"></div><div class="sp">${SPIKE}</div></div><i class="jx-ln"></i></div>
      ${col(left, 'l')}${col(other(left), 'r')}`;
    [left, other(left)].forEach((k, i) => {   // nom complet s'il tient, sinon le tag
      const n = $$(el, '.jx-tm .nm')[i], t = teamOf(S, k), w = safeLogo(t.logo) ? 216 : 290;
      if (fit(n, w, 46, 34) && n.textContent.endsWith('…') && t.tag) { n.textContent = t.tag; fit(n, w, 46, 26); }
    });
  }
  function card(box, p) {
    const who = p.name || p.agent;
    box.innerHTML = `<div class="fo"></div><div class="fc">${agentTag(p.agent, FACE, 'ag')}</div><div class="tx"><div class="pn">${esc(who)}</div><div class="pa">${p.name ? esc(p.agent) : ''}</div></div><div class="sk">${SPIKE}</div><div class="hp"><i></i></div>`;
    fit(box.querySelector('.pn'), 150, 31, 20); paint(box);
  }
  function event(ev, still) {   // un bandeau déjà sorti rentre sous la barre avant le suivant
    const key = ev ? JSON.stringify(ev) : ''; if (key === evKey) return;
    const bx = q('.jx-ev .bx');
    if (ev && evKey && !still) { evKey = key; if (evTl) evTl.kill(); evTl = gsap.timeline().to(bx, { yPercent: -110, duration: .2, ease: OUT }).call(() => { evKey = ''; event(ev); }); return; }
    drawEvent(ev, still);
  }
  function drawEvent(ev, still) {
    const key = ev ? JSON.stringify(ev) : ''; if (key === evKey) return; evKey = key;
    const bx = q('.jx-ev .bx'); if (evTl) evTl.kill();
    if (!ev) { evTl = gsap.timeline().to(bx, { yPercent: -110, duration: .3, ease: OUT }).set(bx, { visibility: 'hidden' }); return; }
    const t = ev.team && teamOf(S, ev.team), tx = { spike: ['Spike planted'], match: ['Match point', t && t.name], map: ['Map point', t && t.name], round: [null, 'Round won'], clutch: [null, null] }[ev.kind];
    bx.innerHTML = ev.kind === 'clutch' ? `<b>1v${ev.n}</b><span>${esc(ev.name || '')}</span>`
      : ev.kind === 'round' ? `<b>${esc(t.name)}</b><span>${T('Round won')}</span>` : `<b>${T(tx[0])}</b>${tx[1] ? `<span>${esc(tx[1])}</span>` : ''}`;
    const c = ev.kind === 'spike' ? '#ff4655' : t ? t.color : S.brand.accent;
    bx.style.setProperty('--e', c); bx.style.setProperty('--eo', onColor(c));
    bx.classList.toggle('big', ev.kind !== 'match' && ev.kind !== 'map');   // balle de match : fine, pour laisser voir « Buy phase »
    const w = bx.offsetWidth, h = bx.offsetHeight, o = Math.round(h * T20); bx.style.clipPath = `polygon(${o}px 0,${w}px 0,${w - o}px ${h}px,0 ${h}px)`;
    gsap.set(bx, { xPercent: -50, visibility: 'visible' });
    evTl = gsap.timeline().fromTo(bx, { yPercent: -110 }, { yPercent: 0, duration: .5, ease: IN });
    if (still) evTl.progress(1);
  }
  function set(d, still) {
    if (!cur || cur.left !== d.left) { build(d.left); cur = null; evKey = ''; }
    const z = still ? 0 : 1;
    for (const k of ['A', 'B']) {
      const b = q(`[data-sc="${k}"]`), v = String(d.score[k]);
      if (b.textContent !== v) {
        const first = !cur; b.textContent = v;
        if (!first && z) gsap.fromTo(b, { yPercent: 100, xPercent: -28 }, { yPercent: 0, xPercent: 0, duration: .6, ease: IN });
      }
      d.players[k].forEach((p, i) => {
        const box = q(`[data-p="${k}${i}"]`), o = cur && cur.players[k][i], out = d.left === k ? -1 : 1;
        if (!o || o.agent !== p.agent || o.name !== p.name) card(box, p);
        box.classList.toggle('on', !!p.on && !p.dead); box.classList.toggle('spk', !!p.spike && !p.dead);
        if (!o || o.hp !== p.hp) gsap.to(box.querySelector('.hp i'), { scaleX: p.dead ? 0 : p.hp, duration: .35 * z, ease: IN });
        if (!o || !!o.dead !== !!p.dead) { box.classList.toggle('ko', !!p.dead); gsap.to(box, { x: p.dead ? out * 56 : 0, duration: .5 * z, ease: IN }); }
      });
    }
    $$(el, '.jx-atk').forEach(b => { const on = b.dataset.atk === d.atk, was = cur ? cur.atk === b.dataset.atk : null; if (on !== was) gsap.to(b, { yPercent: on ? 0 : -110, autoAlpha: on ? 1 : 0, duration: .4 * z, ease: IN }); });
    q('.jx-mid .rd').textContent = `${T('Round')} ${d.round}`;
    const tm = q('.jx-mid .tm'), sp = q('.jx-mid .sp');
    tm.textContent = d.spike ? '' : d.time; tm.classList.toggle('low', !d.spike && /^0:0\d$/.test(d.time || ''));
    if (!!d.spike !== !!(cur && cur.spike)) d.spike ? gsap.fromTo(sp, { autoAlpha: 0, scale: 1.6 }, { autoAlpha: 1, scale: 1, duration: .4 * z, ease: IN }) : gsap.set(sp, { autoAlpha: 0 });
    event(d.event, still); cur = JSON.parse(JSON.stringify(d));
  }
  function show(on, still) {
    if (!el) return; const L = $$(el, '.jx-col.l .jx-p'), R = $$(el, '.jx-col.r .jx-p');
    if (!on) return gsap.to(el, { autoAlpha: 0, duration: still ? 0 : .25 });
    gsap.set(el, { autoAlpha: 1 }); if (still) return;
    return gsap.timeline().fromTo(q('.jx-top'), { yPercent: -105 }, { yPercent: 0, duration: .7, ease: IN })
      .from($$(el, '.jx-atk'), { y: -140, duration: .7, ease: IN }, 0)
      .fromTo(q('.jx-col.l'), { x: -350 }, { x: 0, duration: .6, ease: IN }, .15).fromTo(q('.jx-col.r'), { x: 350 }, { x: 0, duration: .6, ease: IN }, .15)
      .fromTo(L.map(b => b.querySelector('.tx')), { x: -70, opacity: 0 }, { x: 0, opacity: 1, duration: .5, ease: IN, stagger: .05 }, .3)
      .fromTo(R.map(b => b.querySelector('.tx')), { x: 70, opacity: 0 }, { x: 0, opacity: 1, duration: .5, ease: IN, stagger: .05 }, .3);
  }
  /* exemples pour régler le design : overlay.html?debug=jeu&cas=achat|duel|spike|clutch|match|round */
  function demo(cas) {
    const pl = k => S.players[k].map((p, i) => ({ agent: p.agent, name: p.name, hp: 1, dead: false, spike: false, on: false }));
    const A = pl('A'), B = pl('B'), d = { left: 'A', atk: 'B', round: 12, time: '1:12', spike: false, score: { A: 6, B: 5 }, players: { A, B }, event: null };
    const ko = (t, ...i) => i.forEach(n => { t[n].dead = true; t[n].hp = 0; });
    if (cas === 'achat') { d.time = '0:06'; B[0].spike = B[4].on = true; }
    if (cas === 'duel') { d.time = '0:41'; ko(A, 3); ko(B, 1); A[0].on = true; A[0].hp = .62; A[4].hp = .35; B[2].hp = .8; B[0].spike = true; }
    if (cas === 'spike') { d.spike = true; ko(A, 1, 3); ko(B, 1, 4); B[0].on = true; B[0].hp = .45; A[2].hp = .7; d.event = { kind: 'spike' }; }
    if (cas === 'clutch') { d.spike = true; ko(A, 1, 2, 3, 4); ko(B, 1, 4); A[0].on = true; A[0].hp = .81; d.event = { kind: 'clutch', team: 'A', name: A[0].name, n: 3 }; }
    if (cas === 'match') { d.time = '0:28'; d.round = 20; d.score = { A: 12, B: 7 }; A[2].on = true; d.event = { kind: 'match', team: 'A' }; }
    if (cas === 'round') { d.time = '0:07'; d.score = { A: 7, B: 5 }; ko(B, 0, 1, 2, 3, 4); ko(A, 4); A[0].on = true; A[1].hp = .3; d.event = { kind: 'round', team: 'A' }; }
    return d;
  }
  return { set, show, demo, get el() { return el; } };
})();

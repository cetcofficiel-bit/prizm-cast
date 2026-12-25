'use strict';
/* PRIZM Cast : overlay de jeu. HUD.set(d) reçoit l'état lu sur l'image du jeu et n'anime que ce qui change.
   d = { left:'A', atk:'A'|'B'|null (équipe en attaque), round, time:'1:12', spike, score:{A,B},
         cote:'A'|'B'|null (les camps viennent de changer, cette équipe attaque), players:{A:[{agent,name,hp:0..1,dead,spike,on,ult}],B:[…]}, hist:[{ k:'A'|'B', how:'e'|'d'|'t'|'x'|null }], event:{kind,team,name,n} } */
const HUD = (() => {
  const SPIKE = '<svg viewBox="8 12 234 220" fill="currentColor"><path fill-rule="evenodd" d="M22 25H80L96 52 68 68V105H42L36 101 10 57V49L18 28ZM40.5 36 26 63H55ZM228 25H170L154 52 182 68V105H208L214 101 240 57V49L232 28ZM209.5 36 195 63H224ZM96 151 125 167 154 151 170 178 144 225 138 229H112L106 225 80 178ZM125 183 110 210H140Z"/><path opacity=".6" fill-rule="evenodd" d="M96 14H154L141 39H109ZM125 66 158 85V121L125 140 92 121V85ZM125 84 108.5 93.5V112.5L125 122 141.5 112.5V93.5ZM34 122H61L77 150 63.5 174ZM216 122H189L173 150 186.5 174Z"/></svg>';
  const EYE = '<svg viewBox="0 0 28 20" fill="currentColor"><path fill-rule="evenodd" d="M14 1C8 1 3 5 0 10c3 5 8 9 14 9s11-4 14-9C25 5 20 1 14 1ZM14 15.5a5.5 5.5 0 1 1 0-11 5.5 5.5 0 0 1 0 11Z"/><circle cx="14" cy="10" r="2.8"/></svg>';
  const ECU = '<svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M12 1 21.5 4.3v7.2c0 5.6-3.9 9.3-9.5 11.5-5.6-2.2-9.5-5.9-9.5-11.5V4.3ZM12 4.5v15c3.7-1.7 6.2-4.3 6.2-8V6.6Z"/></svg>';
  const RED = '#ee2f3c', INK = '#0b0c11';
  Object.assign(FR, { 'Spike planted': 'Spike posé', 'Match point': 'Balle de match', 'Map point': 'Balle de map', 'Round won': 'Round gagné', 'Attack': 'Attaque', 'Buy phase': 'Phase d\'achat', ', buy phase': ', achats', 'Economy': 'Économie', 'Defense': 'Défense', 'Current': 'En cours', 'Next': 'Suivante', 'Switching sides': 'Changement de côté', 'maps won': 'maps gagnées', 'map won': 'map gagnée' });
  let el, cur = null, evKey = '', evTl = null, ready = null;
  const q = s => el.querySelector(s);
  const other = k => k === 'A' ? 'B' : 'A';
  const onDark = hex => { const [r, g, b] = hexRgb(hex); return (.2126 * r + .7152 * g + .0722 * b) < 165; };

  /* ---------- matière : papier déchiré et aplats de couleur ---------- */
  const X = { light: null, dark: null, wear: '', faces: {} };
  const { mk, hash, tear, teinte } = MAT;
  function load() {
    if (ready) return ready;
    const im = n => loadImg(`assets/affiche/${n}.webp`);
    return ready = Promise.all([im('fond-match'), im('fond-defeat'), im('usure')]).then(([l, d, u]) => {
      const half = (i, y) => { const c = mk(540, 560); c.getContext('2d').drawImage(i, 0, y, 1080, 1120, 0, 0, 540, 560); return c; };
      X.light = half(l, 800); X.dark = half(d, 700);
      const w = mk(700, 420), wg = w.getContext('2d'); wg.drawImage(u, 0, 0); const wd = wg.getImageData(0, 0, 700, 420);
      for (let i = 0; i < wd.data.length; i += 4) wd.data[i + 3] = wd.data[i]; wg.putImageData(wd, 0, 0); X.wear = w; X.wearUrl = w.toDataURL();
    });
  }
  function sheet(g, P, tone, seed, amp, rim, over) {
    const t = tear(P, seed, amp, rim), ox = -hash(seed, 91) * 90, oy = -hash(seed, 92) * 300;
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 11; g.shadowOffsetY = 5; g.fillStyle = '#e6e4de'; g.fill(t.o); g.restore();
    g.save(); g.clip(t.o); g.clip(t.i); for (let y = oy; y < g.canvas.height; y += X[tone].height) for (let x = ox; x < g.canvas.width; x += 540) g.drawImage(X[tone], x, y);
    if (tone === 'dark') { g.fillStyle = 'rgba(8,9,14,.28)'; g.fillRect(0, 0, g.canvas.width, g.canvas.height); }
    if (over) over(g); g.restore();
    g.save(); g.clip(t.o); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1; g.stroke(t.i); g.restore(); return t;
  }
  /* aplat à la couleur de l'équipe, au bord incliné comme le logo ; un peu assombri sous le texte blanc */
  function aplat(z, hex, len, h) {
    z.fillStyle = onDark(hex) ? '#' + hexRgb(hex).map(v => Math.round(v * .84).toString(16).padStart(2, '0')).join('') : hex;
    z.beginPath(); z.moveTo(0, -40); z.lineTo(len + (h + 40) * .36, -40); z.lineTo(len, h); z.lineTo(0, h); z.fill();
  }
  /* la couleur d'une équipe est une coulée de peinture, calmée par un voile de la même couleur pour que le texte reste net ; sans WebGL 2, un aplat */
  function coulee(z, hex, len, w, h, seed, t, voile) {
    if (!FLU.init()) return aplat(z, hex, len, h);
    const c = onDark(hex) ? '#' + hexRgb(hex).map(v => Math.round(v * .86).toString(16).padStart(2, '0')).join('') : hex;
    FLU.coulee(z, c, len, w, h, seed, t); z.save(); z.globalCompositeOperation = 'source-atop'; z.globalAlpha = voile; aplat(z, hex, len - h * .3, h); z.restore();
  }
  /* bandeau : les deux coulées bougent lentement (25 images par seconde), et celle du vainqueur déferle à la fin du round */
  const BANDE = [], onde = () => {
    const now = performance.now(), dt = (now - onde.last) / 1000; if (dt < .038) return; onde.last = now; if (!el || getComputedStyle(el).visibility === 'hidden') return;
    if (dt > .08) { if (++onde.slow > 24) return gsap.ticker.remove(onde); } else onde.slow = Math.max(0, onde.slow - 1);   // machine trop lente : la peinture se fige
    BANDE.forEach(b => { b.t += Math.min(.1, dt) * (.28 + 2.4 * b.e); b.draw(); });
  };
  onde.last = onde.slow = 0;
  const flip = (c, r) => { if (!r) return c; const o = mk(c.width, c.height), g = o.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); return o; };
  const put = (box, c, cls) => { c.className = cls || ''; box.appendChild(c); return c; };

  /* ---------- montage ---------- */
  function build(left) {
    if (!el) { el = document.createElement('div'); el.id = 'jeu'; document.getElementById('stage').insertBefore(el, document.getElementById('stg')); }
    X.faces = {};
    const right = other(left), ss = seriesScore(S), wins = { A: ss.a, B: ss.b }, col = k => teamOf(S, k).color;
    const team = (k, c) => { const t = teamOf(S, k), lg = safeLogo(t.logo);
      return `<div class="jx-tm ${c} ${onDark(t.color) ? '' : 'dk'}">${lg ? `<div class="lg">${logo(t)}</div>` : ''}<div class="tx"><div class="nm">${esc(t.name || t.tag)}</div>
        <div class="rl"><span data-ro="${k}"></span>${ss.format > 1 ? `<i>${wins[k]} ${T(wins[k] > 1 ? 'maps won' : 'map won')}</i>` : ''}</div></div></div>`; };
    coin.key = null;
    el.innerHTML = `<div class="jx-ser"></div><div class="jx-evt"></div><div class="jx-spo"></div><div class="jx-ev"></div><div class="jx-cote"></div>
      <div class="jx-top">${team(left, 'l')}${team(right, 'r')}<div class="jx-mid"><div class="rd"></div><div class="tm n"></div><div class="sp">${SPIKE}</div></div>
        ${[left, right].map((k, i) => `<div class="jx-sc ${i ? 'r' : 'l'}" data-sc="${k}"></div>`).join('')}</div>
      ${[left, right].map((k, i) => `<div class="jx-col ${i ? 'r' : 'l'}" style="--c:var(--t${k.toLowerCase()})">${[0, 1, 2, 3, 4].map(n => `<div class="jx-p" data-p="${k}${n}" style="top:${n * 106}px"></div>`).join('')}</div>`).join('')}<div class="jx-eco"></div>`; ecoOn = false; ecoBuild(left); coteKey = ''; coteFin = 0; if (coteTl) coteTl.kill(); coteTl = null;
    // barre : papier noir, puis la couleur de chaque équipe. Au plus juste : les vies de Valorant vont jusqu'à y 82, son triangle du spike posé jusqu'à y 90 au centre
    const bar = mk(1160, 120), g = bar.getContext('2d');
    sheet(g, [[10, -40], [1150, -40], [1142, 85], [716, 85], [690, 93], [470, 93], [444, 85], [18, 84]], 'dark', 5, .3, 6);
    BANDE.length = 0; const bandes = [left, right].map((k, i) => {
      const c = mk(430, 100), z = c.getContext('2d'), bord = tear([[8, -30], [430, -30], [424, 90], [16, 82]], 40 + i, .4, 2).o, b = { t: 0, e: 0, draw() {
        z.save(); z.clearRect(0, 0, 430, 100); if (i) { z.translate(430, 0); z.scale(-1, 1); }
        coulee(z, col(k), 318 + 70 * b.e, 430, 100, 11 + i * 23, b.t, .5); z.globalCompositeOperation = 'destination-in'; z.fill(bord); z.restore(); } };
      b.draw(); b.k = k; BANDE.push(b); c.className = i ? 'r' : ''; return c; });
    gsap.ticker.remove(onde); if (!LITE && FLU.init() && !FLU.lent) gsap.ticker.add(onde);
    q('.jx-top').prepend(bar, ...bandes); ailes();
    $$(el, '.jx-tm .lg').forEach((b, i) => { const c = mk(80, 80); sheet(c.getContext('2d'), [[7, 6], [72, 5], [74, 72], [6, 74]], 'light', 70 + i, .3, 4); b.prepend(c); });
    [left, right].forEach((k, i) => {   // nom complet s'il tient, sinon le tag
      const n = $$(el, '.jx-tm .nm')[i], t = teamOf(S, k), w = safeLogo(t.logo) ? 236 : 320;
      if (fit(n, w, 30, 24) && n.textContent.endsWith('…') && t.tag) { n.textContent = t.tag; fit(n, w, 30, 21); }
    });
  }
  /* jeu en résolution étirée : sa barre est plus large que la nôtre. Un bout de papier de chaque côté cache les têtes qui dépassent */
  let etire = 1;
  function ailes() {
    $$(el, '.jx-aile').forEach(c => c.remove()); const w = Math.round(516 * etire - 551); if (w < 10) return;
    [0, 1].forEach(i => { const c = mk(w + 60, 100), g = c.getContext('2d'); if (i) { g.translate(w + 60, 0); g.scale(-1, 1); } sheet(g, [[8, -30], [w + 90, -30], [w + 90, 82], [14, 83]], 'dark', 61 + i, .3, 5); c.className = 'jx-aile'; c.style.left = (i ? 1100 : -w) + 'px'; q('.jx-top').prepend(c); });
  }
  const large = x => { if (Math.abs(x - etire) < .005) return; etire = x; if (el && q('.jx-top')) ailes(); };
  function scorePaper(k, v) {
    const c = mk(104, 104), i = k === cur?.left ? 0 : 1, d = document.createElement('div'); d.className = 'pc';
    sheet(c.getContext('2d'), [[13, -20], [91, -20], [89, 85], [15, 87]], 'light', 20 + i * 7 + num(v) * 3, .45, 6);
    d.appendChild(c); d.dataset.v = v; const b = document.createElement('b'); b.className = 'n'; b.textContent = v; b.style.webkitMaskImage = `url(${X.wearUrl})`; d.appendChild(b); return d;
  }
  /* tête de l'agent (celle de la barre de Valorant), avec son liseré blanc d'autocollant ; les deux équipes regardent vers le centre */
  function head(name, right, n = 72) {
    const i = agentInfo(name); if (!i || !i.icon) return Promise.resolve(null); const k = name + n + (right ? '<' : '>'), e = n / 72;
    return X.faces[k] || (X.faces[k] = getCrop(i.icon, { w: n, h: n, W: 64 * e, L: 4 * e, T: 6 * e }).then(src => {
      if (!src) return null; const a = mk(n, n), m = mk(n, n), g = a.getContext('2d'), z = m.getContext('2d');
      z.drawImage(src, 0, 0, n, n); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#f3f1ea'; z.fillRect(0, 0, n, n);
      for (let i = 0; i < 12; i++) g.drawImage(m, Math.cos(i * .5236) * 2, Math.sin(i * .5236) * 2);
      g.drawImage(src, 0, 0, n, n); return flip(a, right);
    }));
  }
  /* compétences C, Q, E : l'icône s'éteint quand il n'en reste plus, un trait par charge */
  const abil = p => {
    const i = agentInfo(p.agent), ic = (i && i.ab) || []; if (!p.ab) return '';
    const one = (k, on, bars) => ic[k] ? `<span class="${on ? '' : 'no'}"><img src="${esc(ic[k])}" alt="">${bars}</span>` : '';
    return `<div class="ab">${p.ab.map(([n, m], k) => one(k, n > 0, `<u>${Array.from({ length: m }, (_, j) => `<s class="${j < n ? 'o' : ''}"></s>`).join('')}</u>`)).join('')}</div>`;
  };
  /* ultime : un rond coupé en autant de segments que de points à gagner, l'icône au centre ; tout jaune quand il est prêt */
  const ult = p => {
    const ok = !!p.ult || !!p.pts && p.pts[0] >= p.pts[1]; if (!ok && !p.pts) return '';
    const i = agentInfo(p.agent), ic = i && i.ab && i.ab[3], n = p.pts ? p.pts[1] : 1, a = 2 * Math.PI / n, e = n > 1 ? .13 : 0, xy = t => `${(20 + 16.5 * Math.sin(t)).toFixed(2)} ${(20 - 16.5 * Math.cos(t)).toFixed(2)}`;
    const seg = n > 1 ? Array.from({ length: n }, (_, k) => `<path class="${ok || k < p.pts[0] ? 'o' : ''}" d="M${xy(k * a + e)}A16.5 16.5 0 0 1 ${xy((k + 1) * a - e)}"/>`).join('') : '<circle class="o" cx="20" cy="20" r="16.5"/>';
    return `<div class="ro ${ok ? 'ok' : ''}"><svg viewBox="0 0 40 40" fill="none"><circle class="f" cx="20" cy="20" r="20"/>${ok ? '<circle class="p" cx="20" cy="20" r="12.5"/>' : ''}${seg}</svg>${ic ? `<img src="${esc(ic)}" alt="">` : ''}</div>`;
  };
  const SHIELD = ['', '<svg viewBox="0 0 20 22" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M10 2l7 2.6v6C17 15.5 14 18.6 10 20.4 6 18.6 3 15.5 3 10.600v-6Z"/></svg>', '<svg viewBox="0 0 20 22" fill="currentColor"><path d="M10 1l8 3v6.600c0 5.4-3.4 8.8-8 10.8-4.6-2-8-5.4-8-10.800V4Z"/></svg>'];
  const gun = p => `${p.arme ? `<img src="assets/armes/${esc(p.arme)}.webp" alt="">` : ''}${p.sh ? SHIELD[p.sh] : ''}`;
  const money = v => v === null || v === undefined ? '' : String(v).replace(/(\d)(\d{3})$/, S.brand.lang === 'fr' ? '$1\u202f$2' : '$1,$2');
  function cross() {   // visage barré
    const c = mk(100, 94), g = c.getContext('2d'); g.strokeStyle = '#ff3b48'; g.lineWidth = 9;
    g.beginPath(); g.moveTo(18, 16); g.lineTo(82, 78); g.moveTo(82, 16); g.lineTo(18, 78); g.stroke(); return c;
  }
  function card(box, p) {
    const r = !!box.closest('.jx-col.r'), k = box.dataset.p[0], n = +box.dataset.p[1], seed = 100 + n * 11 + (r ? 60 : 0);
    box.innerHTML = '';
    ['dark', 'light'].forEach(tone => { const c = mk(372, 112), w = tone === 'light' ? 364 : 322; sheet(c.getContext('2d'), [[6, 9], [w, 7], [w - 12, 103], [9, 105]], tone, seed, .26, 5); put(box, flip(c, r), 'pl ' + tone.slice(0, 2)); });
    const pt = mk(180, 112), z = pt.getContext('2d');
    z.translate(12, 14); z.beginPath(); z.rect(0, 0, 160, 85); z.clip(); coulee(z, teamOf(S, k).color, 94, 160, 85, seed, 0, .25);
    put(box, flip(pt, r), 'pt');
    const slot = put(box, mk(96, 96), 'ag');
    head(p.agent, r, 96).then(a => { if (a && slot.isConnected) slot.getContext('2d').drawImage(a, 0, 0); });
    put(box, flip(cross(), r), 'xx');
    box.insertAdjacentHTML('beforeend', `<div class="tx"><div class="r1"><div class="pn">${esc(p.name || p.agent)}</div><div class="cr n"></div></div><div class="r2"><div class="ql"></div><div class="gu"></div></div></div><div class="ul"></div><div class="sk"><div>${SPIKE}Spike</div></div><div class="ey">${EYE}</div><div class="hp"><i></i></div>`);
  }
  /* argent, compétences, arme : seulement ce qui a été lu depuis le début du round. Joueur mort : ses kills, morts et assists s'ils ont été lus, sinon son agent */
  const kitKey = p => JSON.stringify([p.cr, p.ab, p.pts, p.ult, p.arme, p.sh, p.dead, p.kda]);
  function kit(box, p) {
    const q = c => box.querySelector(c), ab = abil(p); q('.cr').textContent = p.dead ? '' : money(p.cr); q('.gu').innerHTML = p.dead ? '' : gun(p); q('.ul').innerHTML = p.dead ? '' : ult(p);
    q('.ql').innerHTML = p.dead || !ab ? `<div class="pa n">${p.kda ? p.kda.join('<i>/</i>') : p.name ? esc(p.agent) : ''}</div>` : ab;
    fit(q('.pn'), 164 - (q('.cr').textContent ? q('.cr').offsetWidth + 8 : 0), 28, 17);
  }

  /* ---------- tout en haut, dans les coins : les maps de la série à gauche, le tournoi à droite, le sponsor dessous ----------
     Un sponsor à la fois, il change toutes les 20 s */
  const coin = { key: null, i: 0, t: 0 };
  function bande(w, h, right, seed) {
    const c = mk(w + 16, h + 14), g = c.getContext('2d'); if (right) { g.translate(w + 16, 0); g.scale(-1, 1); }
    sheet(g, [[-30, -30], [w + 8, -30], [w, h], [-30, h + 1]], 'dark', seed, .28, 3); return c;
  }
  function infos() {
    const f = seriesScore(S).format, n = num(S.map.num) || 1, sp = S.sponsor.on ? sponsors(S) : [];
    const L = S.maps.slice(0, f).map((m, i) => ({ name: m.name, a: num(m.a), b: num(m.b), done: mapDone(m) && i !== n - 1, on: i === n - 1, dec: m.pick === 'D', pick: m.pick })).filter(m => m.name);
    const key = JSON.stringify([L.map(m => m.done ? m : [m.name, m.on, m.pick]), ['A', 'B'].map(k => { const t = teamOf(S, k); return [t.tag, t.color, safeLogo(t.logo) && logoId(t.logo)]; }), S.brand.event, S.brand.stage, S.brand.lang, sp.map(d => logoId(d) + tonLogo(d))]); if (key === coin.key) return; coin.key = key;
    const l = q('.jx-ser'), r = q('.jx-evt'), b = q('.jx-spo');
    // jouée : nom, score, logo du gagnant ; en cours et à venir : l'étiquette, le nom, le logo de l'équipe qui l'a choisie. trop long (Bo5) : on enlève d'abord les étiquettes répétées, puis toutes sauf celle en cours, puis les scores
    const sig = k => { const t = k === 'A' || k === 'B' ? teamOf(S, k) : null; return !t ? '' : safeLogo(t.logo) ? `<em>${logo(t)}</em>` : `<em class="tg" style="background:${esc(t.color)};color:${onDark(t.color) ? '#fff' : INK}">${esc(t.tag)}</em>`; };
    const maps = n => { let dit = false; l.innerHTML = L.map(m => { const et = m.done ? '' : m.on ? 'Current' : n > 1 ? '' : m.dec ? 'Decider' : dit && n ? '' : 'Next'; if (et === 'Next') dit = true;
      return `<span class="${m.on ? 'on' : m.done ? 'fini' : ''}">${et ? `<i>${T(et)}${S.brand.lang === 'fr' ? '\u202f' : ''}:</i>` : ''}<b>${esc(m.name)}</b>${m.done ? `${n > 2 ? '' : `<s>${m.a}–${m.b}</s>`}${sig(m.a > m.b ? 'A' : 'B')}` : sig(m.pick)}</span>`; }).join(''); };
    l.style.fontSize = '15px'; for (let n = 0; n < 4; n++) { maps(n); if (l.offsetWidth <= 384) break; }
    r.innerHTML = [S.brand.event, S.brand.stage].filter(Boolean).map((t, i) => `<span class="${i ? '' : 'e'}">${esc(t)}</span>`).join('');
    [l, r].forEach((e, i) => { if (!e.textContent.trim()) return; let fs = i ? 17 : 20; e.style.fontSize = fs + 'px'; while (e.offsetWidth > 384 && fs > 11) e.style.fontSize = --fs + 'px'; e.prepend(bande(e.offsetWidth, 25, i, 401 + i)); });
    clearInterval(coin.t); coin.i = 0; b.innerHTML = ''; if (!sp.length) return;
    sp.forEach((d, i) => {
      const e = document.createElement('div'), c = mk(200, 72), m = new Image(); sheet(c.getContext('2d'), [[9, 6], [192, 4], [189, 60], [11, 62]], tonLogo(d), 411 + i, .3, 4);
      m.src = d; m.alt = ''; e.append(c, m); if (i) gsap.set(e, { autoAlpha: 0 }); b.appendChild(e);
    });
    if (sp.length > 1) coin.t = setInterval(() => {
      const I = b.children; if (I.length < 2) return; const o = I[coin.i % I.length], n = I[++coin.i % I.length];
      gsap.to(o, { autoAlpha: 0, duration: .4 }); gsap.fromTo(n, { autoAlpha: 0, y: -10 }, { autoAlpha: 1, y: 0, duration: .5, delay: .3, ease: IN });
    }, 20000);
  }

  /* ---------- panneau d'achat : il recouvre le tableau de Valorant (x 571-1349, y 307-757) quand l'observateur l'ouvre avec Tab ---------- */
  function ecoBuild(left) {
    const bx = q('.jx-eco'), c = mk(1040, 600), g = c.getContext('2d');
    sheet(g, [[8, 10], [1032, 6], [1028, 588], [12, 592]], 'dark', 301, .5, 7);
    [left, other(left)].forEach((k, i) => { const h = mk(492, 60), z = h.getContext('2d'); coulee(z, teamOf(S, k).color, 340, 492, 60, 310 + i * 9, 0, .5); z.globalCompositeOperation = 'destination-in'; z.fill(tear([[4, 6], [482, 4], [478, 52], [7, 54]], 310 + i, .4, 2).o); g.drawImage(flip(h, i), i ? 540 : 8, 58); });
    bx.innerHTML = `<div class="ti"></div>${[left, other(left)].map((k, i) => { const t = teamOf(S, k); return `<div class="et ${i ? 'r' : 'l'} ${onDark(t.color) ? '' : 'dk'}"><div class="eh"><b>${esc(t.name || t.tag)}</b><span class="n" data-sum="${k}"></span></div>${[0, 1, 2, 3, 4].map(n => `<div class="er" data-e="${k}${n}"><div class="hh"></div><div class="mi"><div class="en"></div><div class="ql"></div></div><div class="kd n"></div><div class="ul"></div><div class="gu"></div><div class="cr n"></div></div>`).join('')}</div>`; }).join('')}<div class="fr"></div>`; friseKey = '';
    bx.prepend(c); $$(bx, '.eh b').forEach(n => fit(n, 310, 26, 16));
  }
  /* rounds joués : une ligne par équipe, une case par round gagné ; l'icône dit comment */
  const HOW = {
    e: 'M12 2C6.5 2 3 5.7 3 10.300c0 2.9 1.3 5 3.3 6.200V21h2.800v-2.600h1.700V21h2.400v-2.600h1.700V21h2.800v-4.500c2-1.2 3.3-3.3 3.3-6.200C21 5.7 17.5 2 12 2ZM8.2 8.600a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.600Zm7.6 0a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.600Z',
    d: 'M7.6 1.5h2.9v6.2h3V1.5h2.9v8.6l1.6 2.6 3.5 9.8h-4.6L12 15.2l-4.9 7.3H2.5L6 12.7l1.6-2.6Z',
    t: 'M4.5 2h15v3.200c0 3.2-2.3 5.2-4.7 6.8 2.4 1.6 4.7 3.6 4.7 6.800V22h-15v-3.200c0-3.2 2.3-5.2 4.7-6.8-2.4-1.6-4.7-3.6-4.7-6.800Z',
    x: 'M12 .5 14.3 7 20.1 3.9 17 9.7 23.5 12 17 14.3 20.1 20.1 14.3 17 12 23.5 9.7 17 3.9 20.1 7 14.3 .5 12 7 9.7 3.9 3.9 9.7 7Z'
  };
  let friseKey = '';
  function frise(d) {
    const H = d.hist || [], key = JSON.stringify([H, d.round, d.left]); if (key === friseKey) return; friseKey = key;
    const from = d.round > 24 ? Math.floor((d.round - 13) / 12) * 12 : 0;   // prolongation : on garde les 24 cases, à partir du round 13
    q('.jx-eco .fr').innerHTML = [d.left, other(d.left)].map(k => `<div class="fl" style="--c:${esc(teamOf(S, k).color)};--i:${onDark(teamOf(S, k).color) ? '#fff' : INK}">${Array.from({ length: 24 }, (_, i) => { const n = from + i + 1, h = H[n - 1]; return `<i class="${h && h.k === k ? 'w' : ''}${n === d.round ? ' now' : ''}">${h && h.k === k && h.how ? `<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${HOW[h.how]}"/></svg>` : ''}</i>`; }).join('')}</div>`).join('');
  }
  let ecoOn = false;
  function eco(d, still) {
    const bx = q('.jx-eco'); if (d.tab) {
      frise(d); q('.jx-eco .ti').textContent = d.achat ? T('Buy phase') : T('Economy');
      for (const k of ['A', 'B']) {
        // comme dans Valorant : le plus de kills en haut ; à égalité, le moins de morts puis le plus d'assists. Pas encore lu : en bas
        const P = d.players[k], ordre = [0, 1, 2, 3, 4].sort((a, b) => { const x = P[a].kda, y = P[b].kda; return !x || !y ? !x - !y || a - b : y[0] - x[0] || x[1] - y[1] || y[2] - x[2] || a - b; });
        ordre.forEach((i, n) => { const r = q(`[data-e="${k}${i}"]`), y = (n - i) * 74; if (r._y === y) return; const saute = still || !ecoOn || r._y === undefined; r._y = y; r.classList.toggle('un', !n); gsap.to(r, { y, duration: saute ? 0 : .3, ease: 'power3.out', overwrite: true }); });
        const known = d.players[k].filter(p => p.cr !== null && p.cr !== undefined); q(`[data-sum="${k}"]`).textContent = known.length === 5 ? money(known.reduce((s, p) => s + p.cr, 0)) : '';
        d.players[k].forEach((p, i) => {
          const r = q(`[data-e="${k}${i}"]`), key = kitKey(p) + p.name + p.agent; if (r.dataset.k === key) return; const ag = r.dataset.a; r.dataset.k = key; r.dataset.a = p.agent; r.classList.toggle('ko', !!p.dead);
          if (ag !== p.agent) { const h = r.querySelector('.hh'); h.innerHTML = ''; head(p.agent, k !== d.left).then(a => { if (a && r.dataset.a === p.agent) { const o = mk(72, 72); o.getContext('2d').drawImage(a, 0, 0); h.replaceChildren(o); } }); }
          const n = r.querySelector('.en'); n.textContent = p.name || p.agent; fit(n, 108, 22, 14); r.querySelector('.kd').innerHTML = p.kda ? `<b>${p.kda[0]}</b><i>/</i>${p.kda[1]}<i>/</i>${p.kda[2]}` : '';
          r.querySelector('.ql').innerHTML = abil(p); r.querySelector('.ul').innerHTML = ult(p) + (p.pts ? `<b class="n">${p.ult ? p.pts[1] : p.pts[0]}/${p.pts[1]}</b>` : ''); r.querySelector('.gu').innerHTML = gun(p); r.querySelector('.cr').textContent = money(p.cr);
        });
      }
    }
    if (!!d.tab === ecoOn) return; ecoOn = !!d.tab; gsap.killTweensOf(bx);
    if (ecoOn) gsap.fromTo(bx, { autoAlpha: 1, scale: 1.06, rotation: -1.2 }, { scale: 1, rotation: 0, duration: still ? 0 : .16, ease: 'power3.out' }); else gsap.to(bx, { autoAlpha: 0, y: 0, duration: still ? 0 : .14 });
  }

  /* ---------- grand papier d'événement : une bande déchirée collée sur un papier de couleur ---------- */
  function eventArt(ev) {
    const t = ev.team && teamOf(S, ev.team), thin = ev.kind === 'match' || ev.kind === 'map';
    const [big, sub] = { spike: [T('Spike planted'), ''], match: [T('Match point'), t && t.name], map: [T('Map point'), t && t.name], round: [T('Round won'), t && t.name], clutch: [`1 vs ${ev.n}`, ev.name || ''] }[ev.kind];
    if (ev.kind === 'round') {   // Valorant affiche le sien de 690 à 1230 × 135 à 278 : cette affiche le couvre en entier
      const c = mk(700, 230), g = c.getContext('2d'), W = 610, x = 350 - W / 2, col = teinte(t.color); c.style.left = '-350px'; c.style.top = '6px';
      c.jet = { hex: t.color, x: 350, y: 90, w: W + 190, h: 300 }; if (!FLU.init()) sheet(g, [[x - 14, 38], [x + W + 8, 30], [x + W + 14, 204], [x - 4, 208]], 'light', 101, .4, 5, col); sheet(g, [[x, 26], [x + W, 22], [x + W - 6, 192], [x + 7, 195]], 'light', 211, .35, 5);
      const m = mk(700, 230), z = m.getContext('2d'); z.fillStyle = INK; z.textAlign = 'center'; z.textBaseline = 'middle'; z.font = '400 82px Anton'; z.fillText(big.toUpperCase(), 350, 92, W - 50);
      g.globalAlpha = .55; g.drawImage(m, 0, 0); g.globalAlpha = 1; z.globalCompositeOperation = 'destination-in'; z.drawImage(X.wear, -30, -150, 760, 456); z.globalCompositeOperation = 'source-over';
      z.font = '600 30px "Saira Semi Condensed",sans-serif'; z.fillText(sub || '', 350, 164, W - 60); g.drawImage(m, 0, 0); return c;
    }
    const c = mk(700, 170), g = c.getContext('2d'), fs = thin ? 26 : 42, B = big.toUpperCase();
    g.font = `400 ${fs}px Anton`; const bw = g.measureText(B).width; g.font = '600 22px "Saira Semi Condensed",sans-serif'; const sw = sub ? g.measureText(sub).width + 18 : 0;
    const w = Math.min(640, Math.max(thin ? 240 : 280, bw + sw + 48)), h = thin ? 38 : 66, x0 = 350 - w / 2, y0 = thin ? 6 : 16, cy = y0 + h / 2;
    if (!thin) c.jet = { hex: ev.kind === 'spike' ? RED : t.color, x: 350, y: cy + 4, w: w + 120, h: 150 };
    if (!thin && !FLU.init()) sheet(g, [[x0 - 14, y0 + 14], [x0 + w + 6, y0 + 8], [x0 + w + 12, y0 + h + 12], [x0 - 4, y0 + h + 15]], 'light', 90 + B.length, .4, 5, teinte(ev.kind === 'spike' ? RED : t.color));
    sheet(g, [[x0, y0 + 3], [x0 + w, y0], [x0 + w - 5, y0 + h - 2], [x0 + 6, y0 + h]], 'light', 200 + B.length, .35, 5);
    const m = mk(700, 170), z = m.getContext('2d'); z.fillStyle = INK; z.textBaseline = 'middle'; z.font = `400 ${fs}px Anton`; z.fillText(B, 350 - (bw + sw) / 2, cy + 2);
    if (!thin) { g.globalAlpha = .55; g.drawImage(m, 0, 0); g.globalAlpha = 1; z.globalCompositeOperation = 'destination-in'; z.drawImage(X.wear, sub ? -60 : 0, sub ? -10 : -120, 760, 456); z.globalCompositeOperation = 'source-over'; }
    if (sub) { z.font = '600 22px "Saira Semi Condensed",sans-serif'; z.fillText(sub, 350 - (bw + sw) / 2 + bw + 18, cy + 2, 640 - bw - 80); }
    g.drawImage(m, 0, 0); c.style.left = '-350px'; c.style.top = '0'; return c;
  }
  /* ---------- changement de côté, au début des achats ----------
     Chaque camp part de son ancienne équipe et traverse vers la nouvelle. COTE secondes plus tard, l'affiche tombe et les deux étiquettes vont se poser sous le nom des équipes, jusqu'au début du round */
  const COTE = 6; let coteKey = '', coteTl = null, coteFin = 0;
  /* sons de l'overlay de jeu (« Son » de la régie sur « Écrans et jeu ») ; un seul bruit de carte par image, même si deux joueurs tombent ensemble */
  const bruit = (k, o) => { if (typeof sfx === 'function') sfx(k, { jeu: true, ...o }); };
  const EVSON = { round: ['round-gagne', 0], clutch: ['clutch', 0], match: ['balle-de-match', 0], map: ['balle-de-match', 0] };
  function cote(d, still) {
    const key = d.cote ? d.round + d.cote : '', bx = q('.jx-cote'); if (key === coteKey) return; coteKey = key; if (coteTl) coteTl.kill(); coteFin = 0;
    const vide = () => { bx.innerHTML = ''; gsap.set(bx, { visibility: 'hidden' }); };
    if (!d.cote) { if (still || !bx.firstChild) return vide(); coteTl = gsap.timeline({ onComplete: vide }).to($$(bx, '.af,.et'), { y: '-=170', opacity: 0, duration: .3, ease: 'power2.in', stagger: .04 }); return; }
    vide(); if (evKey) event(null, still); const L = [d.left, other(d.left)], c = mk(800, 206), g = c.getContext('2d');
    sheet(g, [[12, 8], [790, 5], [782, 194], [18, 198]], 'light', 233, .35, 6);
    L.forEach((k, i) => { const h = mk(356, 100), z = h.getContext('2d'); coulee(z, teamOf(S, k).color, 420, 356, 100, 330 + i * 9, 0, .5); z.globalCompositeOperation = 'destination-in'; z.fill(tear([[5, 6], [351, 4], [347, 92], [8, 95]], 330 + i, .4, 2).o); g.drawImage(flip(h, i), i ? 410 : 34, 82); });
    bx.innerHTML = `<div class="af"><h2>${T('Switching sides')}</h2>${L.map((k, i) => { const t = teamOf(S, k); return `<b class="${i ? 'r' : 'l'} ${onDark(t.color) ? '' : 'dk'}">${esc(t.name || t.tag)}</b>`; }).join('')}</div>` +
      L.map(k => `<div class="et ${k === d.cote ? 'at' : 'de'}">${k === d.cote ? SPIKE : ECU}<span>${T(k === d.cote ? 'Attack' : 'Defense')}</span></div>`).join('');
    const af = q('.jx-cote .af'), E = $$(bx, '.et'); af.prepend(c); $$(af, 'b').forEach(n => fit(n, 330, 25, 15)); fit(q('.jx-cote h2'), 730, 54, 34);
    E.forEach((e, i) => { const s = mk(270, 84); sheet(s.getContext('2d'), [[11, 9], [259, 7], [255, 72], [14, 75]], 'light', 341 + i, .35, 4); e.prepend(s); });
    const X0 = [560 + 34 + 53, 560 + 410 + 53], Y0 = 92 + 122, bas = [[470, 91], [1200, 91]];   // sur l'affiche ; puis sous chaque équipe
    gsap.set(bx, { visibility: 'inherit' }); if (still) { E.forEach((e, i) => gsap.set(e, { x: X0[i], y: Y0, rotation: i ? 1 : -1 })); return; }
    coteFin = performance.now() + COTE * 1000; E.forEach((e, i) => gsap.set(e, { x: X0[1 - i], y: Y0, rotation: i ? -1 : 1, opacity: 0, scale: 1.5 }));
    if (!still) bruit('cote'); coteTl = gsap.timeline().fromTo(af, { scale: 1.45, rotation: -7, opacity: 0 }, { scale: 1, rotation: -.4, opacity: 1, duration: .28, ease: 'power3.in' }, 0).to(E, { scale: 1, opacity: 1, duration: .22, ease: 'power3.in', stagger: .08 }, .3)
      .to(E, { x: i => X0[i], duration: .8, ease: 'power3.inOut' }, 1.25).to(E, { y: i => Y0 + (i ? 44 : -44), scale: i => i ? 1.14 : 1.06, rotation: i => i ? 5 : -5, duration: .4, ease: 'sine.out' }, 1.25).to(E, { y: Y0, scale: 1, rotation: i => i ? 1 : -1, duration: .4, ease: 'power3.in' }, 1.65)
      .fromTo(af, { y: 0 }, { y: 5, duration: .06, yoyo: true, repeat: 1, immediateRender: false }, 2.05)
      .to(af, { y: 110, x: 30, rotation: 8, opacity: 0, duration: .3, ease: 'power2.in' }, COTE - .6).to(E, { x: i => bas[i][0], y: i => bas[i][1], scale: .82, duration: .5, ease: 'power3.inOut' }, COTE - .55);
  }
  function event(ev, still) {   // l'ancien papier est arraché avant le suivant
    if (ev && !still && performance.now() < coteFin) return;   // après le changement de côté
    const key = ev ? JSON.stringify(ev) : ''; if (key === evKey) return; evKey = key; if (evTl) evTl.kill();
    const bx = q('.jx-ev'), old = $$(bx, 'canvas'); evTl = gsap.timeline();
    if (old.length) evTl.to(old, { y: 90, x: 30, rotation: 9, opacity: 0, duration: still ? 0 : .28, ease: OUT, onComplete: () => old.forEach(o => { o.width = 0; o.remove(); }) });
    if (!ev) return;
    const c = eventArt(ev), J = FLU.init() && c.jet; let p = null; if (J) { p = mk(860, 330); p.style.left = '-430px'; p.style.top = parseFloat(c.style.top) - 40 + 'px'; bx.appendChild(p); } bx.appendChild(c); gsap.set(bx, { visibility: 'inherit' });
    const sn = !still && EVSON[ev.kind]; if (sn) bruit(sn[0], { at: sn[1] + (old.length ? .18 : 0) });
    const rot = ev.kind === 'match' || ev.kind === 'map' ? 0 : ev.kind === 'round' ? .5 : -1.6;
    evTl.fromTo(c, { scale: 1.55, rotation: rot - 9, opacity: 0 }, { scale: 1, rotation: rot, opacity: 1, duration: .28, ease: 'power3.in' }, old.length ? '-=.1' : 0).fromTo(c, { y: 0 }, { y: 4, duration: .06, yoyo: true, repeat: 1 });
    if (p) { const o = { k: 0 }, z = p.getContext('2d'); evTl.to(o, { k: 1, duration: .85, ease: 'none', onUpdate: () => { z.clearRect(0, 0, 860, 330); FLU.burst(z, J.hex, 430 + J.x - 350, 40 + J.y, J.w, J.h, 19, o.k, 0, 14); } }, '-=.16'); }
    const w = ev.kind === 'round' && BANDE.find(b => b.k === ev.team); if (w && !still) gsap.timeline().to(w, { e: 1, duration: .5, ease: 'power2.out' }).to(w, { e: 0, duration: 1.8, ease: 'sine.inOut' }, 1.1);
    if (still) evTl.progress(1); else evTl.to(p ? [p, c] : c, { y: 90, x: 30, rotation: 9, opacity: 0, duration: .28, ease: OUT, onComplete: () => { c.remove(); if (p) p.remove(); } }, ev.kind === 'round' ? '+=6' : '+=4');   // l'info reste 4 s ; round gagné : aussi longtemps que dans Valorant
  }

  /* noms, couleurs ou logos changés : tout est redessiné au prochain set */
  const stale = () => { cur = null; };
  function set(d, still) {
    if (!cur) still = true;
    if (!cur || cur.left !== d.left) { build(d.left); cur = null; evKey = ''; }
    infos();
    const z = still ? 0 : 1, was = cur; cur = JSON.parse(JSON.stringify(d));
    for (const k of ['A', 'B']) {
      const b = q(`[data-sc="${k}"]`), v = String(d.score[k]);
      if (!was || String(was.score[k]) !== v) {   // le score change : l'ancien papier s'arrache, le nouveau se colle
        const old = b.firstElementChild, n = scorePaper(k, v); b.prepend(n);
        if (old && z) { if (+v) bruit('score'); gsap.to(old, { y: 170, x: 36, rotation: 28, opacity: 0, duration: .5, ease: 'power2.in', onComplete: () => old.remove() }); gsap.fromTo(n, { scale: 1.5, rotation: -12, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: .26, delay: .2, ease: 'power3.in' }); }
        else if (old) old.remove();
      }
      // porteur du spike : carte surlignée, étiquette au-dessus ; les cartes d'au-dessus montent pour lui faire la place
      const spk = d.spike ? -1 : d.players[k].findIndex(p => p.spike && !p.dead), av = !was || was.spike ? -1 : was.players[k].findIndex(p => p.spike && !p.dead);
      if (!was || spk !== av) d.players[k].forEach((_, i) => { const b = q(`[data-p="${k}${i}"]`); gsap.to(b, { y: i < spk ? -28 : 0, duration: .25 * z, ease: IN, overwrite: 'auto' }); if (i === spk) gsap.fromTo(b.querySelector('.sk div'), { yPercent: 105 }, { yPercent: 0, duration: .25 * z, ease: IN }); });
      d.players[k].forEach((p, i) => {
        const box = q(`[data-p="${k}${i}"]`), o = was && was.players[k][i];
        const neuve = !o || o.agent !== p.agent || o.name !== p.name; if (neuve) card(box, p); if (neuve || kitKey(o) !== kitKey(p)) kit(box, p);
        const on = !!p.on && !p.dead; box.classList.toggle('on', on); box.classList.toggle('spk', i === spk); box.classList.toggle('ult', !!p.ult && !p.dead); box.querySelector('.hp').classList.toggle('low', p.hp <= .3); box.querySelector('.hp').classList.toggle('up', !!p.soin);
        if (!o || o.hp !== p.hp) gsap.to(box.querySelector('.hp i'), { scaleX: p.dead ? 0 : p.hp, duration: .35 * z, ease: IN });
        if (!o || !!o.dead !== !!p.dead) {
          box.classList.toggle('ko', !!p.dead);
          if (p.dead && z) gsap.fromTo(box.querySelector('.xx'), { scale: 1.7, opacity: 0 }, { scale: 1, opacity: 1, duration: .22, ease: 'power3.in' });
        }
      });
    }
    if (z && was && ['A', 'B'].some(k => d.players[k].some((p, i) => p.dead && was.players[k][i] && !was.players[k][i].dead))) bruit('elimine', { at: .2 });
    for (const k of ['A', 'B']) q(`[data-ro="${k}"]`).textContent = d.atk ? T(k === d.atk ? 'Attack' : 'Defense') : '';
    q('.jx-mid .rd').textContent = d.spike ? T('Spike planted') : `Round ${d.round}${d.achat ? T(', buy phase') : ''}`; eco(d, still); cote(d, still);
    const tm = q('.jx-mid .tm'), sp = q('.jx-mid .sp');
    tm.textContent = d.spike ? '' : d.time; tm.classList.toggle('low', !d.spike && /^0:0\d$/.test(d.time || ''));
    if (!!d.spike !== !!(was && was.spike)) d.spike ? gsap.fromTo(sp, { autoAlpha: 0, scale: 1.8, rotation: -14 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: .3 * z, ease: 'power3.in' }) : gsap.set(sp, { autoAlpha: 0 });
    event(d.event, still);
  }
  function show(on, still) {
    if (!el) return; gsap.killTweensOf(el);
    if (!on) return gsap.to(el, { autoAlpha: 0, duration: still ? 0 : .25 });
    gsap.set(el, { autoAlpha: 1 }); if (still) return; bruit('jeu-entree');
    const tl = gsap.timeline().fromTo(q('.jx-top'), { y: -170 }, { y: 0, duration: .6, ease: IN }, 0)
      .fromTo([q('.jx-ser'), q('.jx-evt')], { y: -40 }, { y: 0, duration: .5, ease: IN }, .3).fromTo(q('.jx-spo'), { opacity: 0 }, { opacity: 1, duration: .5 }, .6)
      .from($$(el, '.jx-sc .pc'), { scale: 1.6, opacity: 0, rotation: -14, duration: .26, ease: 'power3.in', stagger: .09 }, .42);
    [['l', -1], ['r', 1]].forEach(([c, s]) => { tl.fromTo(q(`.jx-col.${c}`), { x: s * 320 }, { x: 0, duration: .5, ease: IN }, .15); $$(el, `.jx-col.${c} .jx-p`).forEach((b, i) => tl.from(b, { x: s * 90, duration: .45, ease: IN }, .2 + i * .05)); });
    return tl;
  }
  /* exemples pour régler le design : overlay.html?debug=jeu&cas=achat|cote|duel|spike|clutch|map|match|round|tab */
  function demo(cas) {
    const pl = k => S.players[k].map(p => ({ agent: p.agent, name: p.name, hp: 1, dead: false, spike: false, on: false, ult: false, kda: num(p.k) + num(p.d) + num(p.a) ? [p.k, p.d, p.a].map(num) : null }));
    const A = pl('A'), B = pl('B'), d = { left: 'A', atk: 'B', round: 12, time: '1:12', spike: false, achat: false, tab: false, score: { A: 6, B: 5 }, players: { A, B }, event: null, hist: [...'AABBABBAABA'].map((k, i) => ({ k, how: 'edextxeedxe'[i] })) };
    const ko = (t, ...i) => i.forEach(n => { t[n].dead = true; t[n].hp = 0; });
    [...A, ...B].forEach((p, i) => { const G = ['operator', 'vandal', 'phantom', 'vandal', 'spectre', 'phantom', 'vandal', 'sheriff', 'vandal', 'ghost'];
      Object.assign(p, { cr: [4300, 3800, 350, 950, 600, 3300, 5100, 2700, 9000, 1050][i], ab: [[i % 3, 2], [1, 1], [i % 4 ? 1 : 0, 1]], pts: [[8, 2, 7, 5, 3, 4, 6, 1, 0, 6][i], [8, 7, 7, 8, 6, 8, 6, 8, 7, 7][i]], arme: G[i], sh: i % 4 ? 2 : 1 }); });
    if (cas === 'achat' || cas === 'tab') { d.time = '0:16'; d.achat = true; d.tab = cas === 'tab'; B[0].spike = B[4].on = A[2].ult = true; }
    if (cas === 'cote') { d.time = '0:41'; d.round = 13; d.achat = true; d.atk = d.cote = 'B'; d.score = { A: 7, B: 5 }; B[1].spike = B[4].on = A[2].ult = true; d.hist.push({ k: 'A', how: 'e' }); }
    if (cas === 'duel') { d.time = '0:41'; A[0].ult = A[2].ult = B[3].ult = true; ko(A, 3); ko(B, 1); A[0].on = true; A[0].hp = .62; A[4].hp = .35; B[2].hp = .8; B[0].spike = true; }
    if (cas === 'spike') { d.spike = true; ko(A, 1, 3); ko(B, 1, 4); B[0].on = true; B[0].hp = .45; A[2].hp = .7; d.event = { kind: 'spike' }; }
    if (cas === 'clutch') { d.spike = true; ko(A, 1, 2, 3, 4); ko(B, 1, 4); A[0].on = true; A[0].hp = .81; d.event = { kind: 'clutch', team: 'A', name: A[0].name, n: 3 }; }
    if (cas === 'match' || cas === 'map') { d.time = '0:28'; d.round = 20; d.score = { A: 12, B: 7 }; A[2].on = true; d.event = { kind: cas, team: 'A' }; }
    if (cas === 'round') { d.time = '0:07'; d.score = { A: 7, B: 5 }; ko(B, 0, 1, 2, 3, 4); ko(A, 4); A[0].on = true; A[1].hp = .3; d.event = { kind: 'round', team: 'A' }; }
    return d;
  }
  return { set, show, stale, large, demo, COTE, ready: load, coins: () => { if (cur) infos(); } };
})();

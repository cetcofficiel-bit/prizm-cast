'use strict';
/* PRIZM Cast : overlay de jeu. HUD.set(d) reçoit l'état lu sur l'image du jeu et n'anime que ce qui change.
   d = { left:'A', atk:'A'|'B'|null (équipe en attaque), round, time:'1:12', spike, score:{A,B},
         players:{A:[{agent,name,hp:0..1,dead,spike,on,ult}],B:[…]}, event:{kind,team,name,n} } */
const HUD = (() => {
  const SPIKE = '<svg viewBox="0 0 58 54" fill="currentColor"><path fill-rule="evenodd" d="M0 0H58L29 54ZM29 10L17 17V30L29 38L41 30V17Z"/><path d="M29 17L35 21V27L29 31L23 27V21Z"/></svg>';
  const EYE = '<svg viewBox="0 0 28 20" fill="currentColor"><path fill-rule="evenodd" d="M14 1C8 1 3 5 0 10c3 5 8 9 14 9s11-4 14-9C25 5 20 1 14 1ZM14 15.5a5.5 5.5 0 1 1 0-11 5.5 5.5 0 0 1 0 11Z"/><circle cx="14" cy="10" r="2.8"/></svg>';
  const SLOT = { l: [465, 531, 597, 663, 729], r: [1191, 1257, 1323, 1389, 1455] };   // centre des portraits dans la barre de Valorant
  const RED = '#ee2f3c', INK = '#0b0c11';
  Object.assign(FR, { 'Spike planted': 'Spike posé', 'Match point': 'Balle de match', 'Map point': 'Balle de map', 'Round won': 'Round gagné', 'Attack': 'Attaque', 'Defense': 'Défense', 'maps won': 'maps gagnées', 'map won': 'map gagnée' });
  let el, cur = null, evKey = '', evTl = null, ready = null;
  const q = s => el.querySelector(s);
  const other = k => k === 'A' ? 'B' : 'A';
  const onDark = hex => { const [r, g, b] = hexRgb(hex); return (.2126 * r + .7152 * g + .0722 * b) < 165; };

  /* ---------- matière : papier, déchirures, peinture ---------- */
  const X = { light: null, dark: null, relief: null, wear: '', paint: {}, faces: {} };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const hash = (x, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, s) => { const i = Math.floor(x), t = x - i, u = t * t * (3 - 2 * t); return hash(i, s) * (1 - u) + hash(i + 1, s) * u; };
  function load() {
    if (ready) return ready;
    const im = n => loadImg(`assets/affiche/${n}.webp`);
    return ready = Promise.all([im('fond-match'), im('fond-defeat'), im('peinture-match'), im('usure')]).then(([l, d, p, u]) => {
      const half = (i, y) => { const c = mk(540, 560); c.getContext('2d').drawImage(i, 0, y, 1080, 1120, 0, 0, 540, 560); return c; };
      X.light = half(l, 800); X.dark = half(d, 700);
      const r = mk(1620, 960), g = r.getContext('2d', { willReadFrequently: true }); g.drawImage(p, 0, 0, 1620, 960); X.relief = g.getImageData(0, 0, 1620, 960).data; r.width = 0;
      const w = mk(700, 420), wg = w.getContext('2d'); wg.drawImage(u, 0, 0); const wd = wg.getImageData(0, 0, 700, 420);
      for (let i = 0; i < wd.data.length; i += 4) wd.data[i + 3] = wd.data[i]; wg.putImageData(wd, 0, 0); X.wear = w; X.wearUrl = w.toDataURL();
    });
  }
  /* bande de peinture à la couleur voulue, redressée à l'horizontale (relief | reflet | masse dans la carte) */
  function paintOf(hex) {
    if (X.paint[hex]) return X.paint[hex];
    const C = hexRgb(hex), c = mk(540, 960), g = c.getContext('2d'), d = g.createImageData(540, 960), p = d.data, s = X.relief;
    for (let y = 0, i = 0; y < 960; y++) for (let x = 0; x < 540; x++, i += 4) {
      const j = (y * 1620 + x) * 4, m = s[j + 4320]; if (m < 6) continue;
      const k = Math.pow(s[j] / 170, 1.9) * .96, sp = Math.max(0, s[j + 2160] - 4) / 251 * .85;
      for (let n = 0; n < 3; n++) { const z = Math.min(255, C[n] * k); p[i + n] = z + (255 - z) * sp; } p[i + 3] = m;
    }
    g.putImageData(d, 0, 0);
    const o = mk(620, 520), og = o.getContext('2d'); og.translate(310, 260); og.rotate(.3); og.drawImage(c, -270, -560); c.width = 0;
    return X.paint[hex] = o;
  }
  /* contour déchiré : bord du papier (o) et bord de l'impression (i) */
  function tear(P, seed, amp, rim) {
    const O = [], I = []; let area = 0, s = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; }); const sg = area > 0 ? 1 : -1;
    P.forEach((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l * sg, ny = -(b[0] - a[0]) / l * sg;
      for (let t = 0; t < l; t += 2, s += 2) {
        const x = a[0] + (b[0] - a[0]) * t / l, y = a[1] + (b[1] - a[1]) * t / l, e = Math.min(1, t / 14, (l - t) / 14);
        const d = e * amp * ((vn(s * .02, seed) - .5) * 26 + (vn(s * .09, seed + 1) - .5) * 11 + (vn(s * .4, seed + 2) - .5) * 5);
        const r = Math.max(1.5, rim * (.2 + 1.5 * Math.pow(vn(s * .045, seed + 3), 1.6)) + (vn(s * .4, seed + 4) - .5) * rim * .5);
        O.push([x + nx * d, y + ny * d]); I.push([x + nx * (d - r), y + ny * (d - r)]);
      } });
    const p = Q => { const z = new Path2D(); Q.forEach((v, i) => i ? z.lineTo(v[0], v[1]) : z.moveTo(v[0], v[1])); z.closePath(); return z; };
    return { o: p(O), i: p(I) };
  }
  function sheet(g, P, tone, seed, amp, rim, over) {
    const t = tear(P, seed, amp, rim), ox = -hash(seed, 91) * 90, oy = -hash(seed, 92) * 300;
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 11; g.shadowOffsetY = 5; g.fillStyle = '#e6e4de'; g.fill(t.o); g.restore();
    g.save(); g.clip(t.o); g.clip(t.i); for (let x = ox; x < g.canvas.width; x += 540) g.drawImage(X[tone], x, oy);
    if (tone === 'dark') { g.fillStyle = 'rgba(8,9,14,.28)'; g.fillRect(0, 0, g.canvas.width, g.canvas.height); }
    if (over) over(g); g.restore();
    g.save(); g.clip(t.o); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1; g.stroke(t.i); g.restore(); return t;
  }
  /* coulée de peinture : bord droit en langues irrégulières (long = longueur des langues) */
  function splash(x0, y0, x1, y1, long, seed) {
    const p = new Path2D(); p.moveTo(x0, y0);
    for (let y = y0; y <= y1; y += 1) { const u = y + 3 * vn(y * .11, seed + 5), a = vn(u * .1, seed), b = vn(u * .27, seed + 1), c = vn(u * .7, seed + 2);
      const e = Math.min(1, (y - y0) / 9, (y1 - y) / 9); p.lineTo(x1 - long * .5 * (1 - e) + long * (1.9 * Math.pow(a, 1.7) - .75) + long * .75 * Math.pow(b, 2) + long * .1 * c + (y1 - y) * .16, y); }
    p.lineTo(x0, y1); p.closePath(); return p;
  }
  const flip = (c, r) => { if (!r) return c; const o = mk(c.width, c.height), g = o.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); return o; };
  const put = (box, c, cls) => { c.className = cls || ''; box.appendChild(c); return c; };

  /* ---------- montage ---------- */
  function build(left) {
    if (!el) { el = document.createElement('div'); el.id = 'jeu'; document.getElementById('stage').insertBefore(el, document.getElementById('stg')); }
    X.faces = {};
    const right = other(left), ss = seriesScore(S), wins = { A: ss.a, B: ss.b }, col = k => teamOf(S, k).color;
    const team = (k, c) => { const t = teamOf(S, k), lg = safeLogo(t.logo);
      return `<div class="jx-tm ${c} ${onDark(t.color) ? '' : 'dk'}">${lg ? `<div class="lg">${logo(t)}</div>` : ''}<div class="tx"><div class="nm">${esc(t.name || t.tag)}</div>
        <div class="ro"><span data-ro="${k}"></span>${ss.format > 1 ? `<i>${wins[k]} ${T(wins[k] > 1 ? 'maps won' : 'map won')}</i>` : ''}</div></div></div>`; };
    el.innerHTML = `<div class="jx-ev"></div><div class="jx-car"><div>${SPIKE}<span></span></div></div>
      <div class="jx-top">${team(left, 'l')}${team(right, 'r')}<div class="jx-mid"><div class="rd"></div><div class="tm n"></div><div class="sp">${SPIKE}</div></div>
        ${[left, right].map((k, i) => `<div class="jx-sc ${i ? 'r' : 'l'}" data-sc="${k}"></div>`).join('')}</div>
      ${[left, right].map((k, i) => `<div class="jx-col ${i ? 'r' : 'l'}" style="--c:var(--t${k.toLowerCase()})">${[0, 1, 2, 3, 4].map(n => `<div class="jx-p" data-p="${k}${n}" style="top:${n * 65}px"></div>`).join('')}</div>`).join('')}`;
    // barre : papier noir, puis la peinture de chaque équipe
    const bar = mk(1160, 120), g = bar.getContext('2d');
    sheet(g, [[10, -40], [1150, -40], [1142, 91], [18, 89]], 'dark', 5, .3, 6);
    [left, right].forEach((k, i) => { const c = mk(430, 120), z = c.getContext('2d'); z.drawImage(paintOf(col(k)), 150, 210, 300, 60, 0, -8, 430, 100);   // couche pleine sous le nom
      z.drawImage(paintOf(col(k)), i ? -46 : -30, i ? -232 : -238, 540, 400);
      if (onDark(col(k))) { const sh = z.createLinearGradient(0, 30, 0, 88); sh.addColorStop(0, 'rgba(6,8,14,0)'); sh.addColorStop(1, 'rgba(6,8,14,.34)'); z.globalCompositeOperation = 'source-atop'; z.fillStyle = sh; z.fillRect(0, 0, 430, 120); z.fillStyle = '#000'; }
      z.globalCompositeOperation = 'destination-in'; const t = tear([[8, -30], [430, -30], [424, 96], [16, 88]], 40 + i, .7, 2); z.fill(t.o);
      g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 7; g.shadowOffsetY = 3; g.drawImage(flip(c, i), i ? 730 : 0, 0); g.restore(); });
    q('.jx-top').prepend(bar);
    const cr = mk(190, 46); sheet(cr.getContext('2d'), [[8, 4], [182, 3], [178, 41], [11, 42]], 'dark', 61, .25, 4); q('.jx-car').prepend(cr);
    $$(el, '.jx-tm .lg').forEach((b, i) => { const c = mk(88, 88); sheet(c.getContext('2d'), [[7, 6], [80, 5], [82, 80], [6, 82]], 'light', 70 + i, .3, 4); b.prepend(c); });
    [left, right].forEach((k, i) => {   // nom complet s'il tient, sinon le tag
      const n = $$(el, '.jx-tm .nm')[i], t = teamOf(S, k), w = safeLogo(t.logo) ? 236 : 320;
      if (fit(n, w, 34, 26) && n.textContent.endsWith('…') && t.tag) { n.textContent = t.tag; fit(n, w, 34, 22); }
    });
  }
  function scorePaper(k, v) {
    const c = mk(104, 104), i = k === cur?.left ? 0 : 1, d = document.createElement('div'); d.className = 'pc';
    sheet(c.getContext('2d'), [[8, -20], [96, -20], [94, 94], [10, 96]], 'light', 20 + i * 7 + num(v) * 3, .45, 6);
    d.appendChild(c); d.dataset.v = v; const b = document.createElement('b'); b.className = 'n'; b.textContent = v; b.style.webkitMaskImage = `url(${X.wearUrl})`; d.appendChild(b); return d;
  }
  /* agent découpé, avec son liseré blanc d'autocollant */
  function agentCut(name) {
    const u = portraitOf(name); if (!u) return Promise.resolve(null);
    return X.faces[name] || (X.faces[name] = getCrop(u, { w: 104, h: 64, ...(() => { const f = AF_FACE[normName(name)] || [1024, 340], W = 330; return { W, L: 52 - f[0] * W / 2048, T: 30 - f[1] * W / 2048 }; })() }).then(src => {
      if (!src) return null;
      const a = mk(104, 64), m = mk(104, 64), g = a.getContext('2d'), z = m.getContext('2d');
      // découpe aux ciseaux : pas de bord droit quand l'image de l'agent est plus large que la carte
      const s = mk(104, 64), sg = s.getContext('2d'); sg.drawImage(src, 0, 0, 104, 64); sg.globalCompositeOperation = 'destination-in'; sg.fill(tear([[4, 4], [98, 4], [92, 34], [99, 80], [4, 80]], normName(name).length * 7, .4, 2).o); src = s;
      z.drawImage(src, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#f3f1ea'; z.fillRect(0, 0, 104, 64);
      for (let i = 0; i < 12; i++) g.drawImage(m, Math.cos(i * .5236) * 1.8, Math.sin(i * .5236) * 1.8);
      g.drawImage(src, 0, 0); g.clearRect(0, 61, 104, 3); return a;
    }));
  }
  function cross(seed) {   // visage barré au pinceau
    const c = mk(104, 70), g = c.getContext('2d'); g.fillStyle = '#ff3b48';
    [[[24, 12], [82, 58]], [[80, 13], [27, 57]]].forEach(([a, b], n) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, up = [], dn = [];
      for (let t = 0; t <= l; t += 2) { const w = 2.5 + 3.4 * vn(t * .06, seed + n) * (1 - t / l * .5) + (vn(t * .5, seed + 5) - .5) * 1.5, x = a[0] + (b[0] - a[0]) * t / l, y = a[1] + (b[1] - a[1]) * t / l; up.push([x + nx * w, y + ny * w]); dn.unshift([x - nx * w, y - ny * w]); }
      g.beginPath(); [...up, ...dn].forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.fill(); });
    return c;
  }
  function card(box, p) {
    const r = !!box.closest('.jx-col.r'), k = box.dataset.p[0], n = +box.dataset.p[1], seed = 100 + n * 11 + (r ? 60 : 0);
    box.innerHTML = '';
    ['dark', 'light'].forEach(tone => { const c = mk(300, 72), w = tone === 'light' ? 292 : 262; sheet(c.getContext('2d'), [[-30, 7], [w, 6], [w - 10, 63], [-30, 64]], tone, seed, .22, 4); put(box, flip(c, r), 'pl ' + tone.slice(0, 2)); });
    const pt = mk(150, 72), z = pt.getContext('2d'); z.drawImage(paintOf(teamOf(S, k).color), 30 + n * 22, 84 + n * 8, 400, 240, 0, 2, 150, 66);
    z.globalCompositeOperation = 'destination-in'; z.fill(splash(-10, 9, 84, 62, 16, seed)); put(box, flip(pt, r), 'pt');
    const slot = put(box, mk(104, 64), 'ag');
    agentCut(p.agent).then(a => { if (a && slot.isConnected) slot.getContext('2d').drawImage(a, 0, 0); });
    put(box, flip(cross(seed), r), 'xx');
    box.insertAdjacentHTML('beforeend', `<div class="tx"><div class="pn">${esc(p.name || p.agent)}</div><div class="pa">${p.name ? esc(p.agent) : ''}<b>Ult</b></div></div><div class="sk">${SPIKE}</div><div class="ey">${EYE}</div><div class="hp"><i></i></div>`);
    fit(box.querySelector('.pn'), 116, 22, 15);
  }

  /* ---------- grand papier d'événement : une bande déchirée collée sur de la peinture ---------- */
  function eventArt(ev) {
    const t = ev.team && teamOf(S, ev.team), thin = ev.kind === 'match' || ev.kind === 'map';
    const [big, sub] = { spike: [T('Spike planted'), ''], match: [T('Match point'), t && t.name], map: [T('Map point'), t && t.name], round: [T('Round won'), t && t.name], clutch: [`1 vs ${ev.n}`, ev.name || ''] }[ev.kind];
    const c = mk(700, 170), g = c.getContext('2d'), fs = thin ? 26 : 42, B = big.toUpperCase();
    g.font = `400 ${fs}px Anton`; const bw = g.measureText(B).width; g.font = '600 22px "Saira Semi Condensed",sans-serif'; const sw = sub ? g.measureText(sub).width + 18 : 0;
    const w = Math.min(640, Math.max(thin ? 240 : 280, bw + sw + 48)), h = thin ? 38 : 66, x0 = 350 - w / 2, y0 = thin ? 6 : 16, cy = y0 + h / 2;
    if (!thin) { g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 10; g.shadowOffsetY = 5; const pc = mk(700, 170), pz = pc.getContext('2d'); pz.drawImage(paintOf(ev.kind === 'spike' ? RED : t.color), 60, 90, 480, 300, x0 - 50, -10, w + 100, 130);
      pz.globalCompositeOperation = 'destination-in'; const mm = mk(700, 170), mz = mm.getContext('2d'); mz.fill(splash(350, 8, x0 + w + 4, 92, 30, 31)); mz.save(); mz.translate(700, 0); mz.scale(-1, 1); mz.fill(splash(340, 8, 350 + w / 2 + 4, 92, 30, 47)); mz.restore(); pz.drawImage(mm, 0, 0); g.drawImage(pc, 0, 0); g.restore(); }
    sheet(g, [[x0, y0 + 3], [x0 + w, y0], [x0 + w - 5, y0 + h - 2], [x0 + 6, y0 + h]], 'light', 200 + B.length, .35, 5);
    const m = mk(700, 170), z = m.getContext('2d'); z.fillStyle = INK; z.textBaseline = 'middle'; z.font = `400 ${fs}px Anton`; z.fillText(B, 350 - (bw + sw) / 2, cy + 2);
    if (!thin) { g.globalAlpha = .55; g.drawImage(m, 0, 0); g.globalAlpha = 1; z.globalCompositeOperation = 'destination-in'; z.drawImage(X.wear, sub ? -60 : 0, sub ? -10 : -120, 760, 456); z.globalCompositeOperation = 'source-over'; }
    if (sub) { z.font = '600 22px "Saira Semi Condensed",sans-serif'; z.fillText(sub, 350 - (bw + sw) / 2 + bw + 18, cy + 2, 640 - bw - 80); }
    g.drawImage(m, 0, 0); c.style.left = '-350px'; c.style.top = '0'; return c;
  }
  function event(ev, still) {   // l'ancien papier est arraché avant le suivant
    const key = ev ? JSON.stringify(ev) : ''; if (key === evKey) return; evKey = key; if (evTl) evTl.kill();
    const bx = q('.jx-ev'), old = $$(bx, 'canvas'); evTl = gsap.timeline();
    if (old.length) evTl.to(old, { y: 90, x: 30, rotation: 9, opacity: 0, duration: still ? 0 : .28, ease: OUT, onComplete: () => old.forEach(o => { o.width = 0; o.remove(); }) });
    if (!ev) return;
    const c = eventArt(ev); bx.appendChild(c); gsap.set(bx, { visibility: 'inherit' });
    const rot = ev.kind === 'match' || ev.kind === 'map' ? 0 : ev.kind === 'round' ? 1.2 : -1.6;
    evTl.fromTo(c, { scale: 1.55, rotation: rot - 9, opacity: 0 }, { scale: 1, rotation: rot, opacity: 1, duration: .28, ease: 'power3.in' }, old.length ? '-=.1' : 0).fromTo(c, { y: 0 }, { y: 4, duration: .06, yoyo: true, repeat: 1 });
    if (still) evTl.progress(1); else evTl.to(c, { y: 90, x: 30, rotation: 9, opacity: 0, duration: .28, ease: OUT, onComplete: () => c.remove() }, '+=4');   // l'info reste 4 s
  }

  /* noms, couleurs ou logos changés : tout est redessiné au prochain set */
  const stale = () => { cur = null; };
  function set(d, still) {
    if (!cur) still = true;
    if (!cur || cur.left !== d.left) { build(d.left); cur = null; evKey = ''; }
    const z = still ? 0 : 1, was = cur; cur = JSON.parse(JSON.stringify(d));
    for (const k of ['A', 'B']) {
      const b = q(`[data-sc="${k}"]`), v = String(d.score[k]);
      if (!was || String(was.score[k]) !== v) {   // le score change : l'ancien papier s'arrache, le nouveau se colle
        const old = b.firstElementChild, n = scorePaper(k, v); b.prepend(n);
        if (old && z) { gsap.to(old, { y: 170, x: 36, rotation: 28, opacity: 0, duration: .5, ease: 'power2.in', onComplete: () => old.remove() }); gsap.fromTo(n, { scale: 1.5, rotation: -12, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: .26, delay: .2, ease: 'power3.in' }); }
        else if (old) old.remove();
      }
      d.players[k].forEach((p, i) => {
        const box = q(`[data-p="${k}${i}"]`), o = was && was.players[k][i];
        if (!o || o.agent !== p.agent || o.name !== p.name) card(box, p);
        const on = !!p.on && !p.dead; box.classList.toggle('on', on); box.classList.toggle('spk', !!p.spike && !p.dead); box.classList.toggle('ult', !!p.ult && !p.dead); box.querySelector('.hp').classList.toggle('low', p.hp <= .3);
        if (!o || o.hp !== p.hp) gsap.to(box.querySelector('.hp i'), { scaleX: p.dead ? 0 : p.hp, duration: .35 * z, ease: IN });
        if (!o || !!o.dead !== !!p.dead) {
          box.classList.toggle('ko', !!p.dead);
          if (p.dead && z) gsap.fromTo(box.querySelector('.xx'), { scale: 1.7, opacity: 0 }, { scale: 1, opacity: 1, duration: .22, ease: 'power3.in' });
        }
      });
    }
    for (const k of ['A', 'B']) q(`[data-ro="${k}"]`).textContent = d.atk ? T(k === d.atk ? 'Attack' : 'Defense') : '';
    // porteur du spike : l'étiquette suit la place de son portrait
    const who = d.spike ? null : ['A', 'B'].flatMap(k => d.players[k].map((p, i) => p.spike && !p.dead ? { n: p.name || p.agent, x: SLOT[k === d.left ? 'l' : 'r'][i] } : null)).find(Boolean), car = q('.jx-car');
    if (who) { const n = car.querySelector('span'); n.textContent = `${S.brand.lang === 'fr' ? 'Spike :' : 'Spike:'} ${who.n}`; fit(n, 136, 18, 13); car.style.left = who.x + 'px'; }
    gsap.to(car, { autoAlpha: who ? 1 : 0, y: who ? 0 : -46, duration: .3 * z, ease: IN });
    q('.jx-mid .rd').textContent = d.spike ? T('Spike planted') : `Round ${d.round}`;
    const tm = q('.jx-mid .tm'), sp = q('.jx-mid .sp');
    tm.textContent = d.spike ? '' : d.time; tm.classList.toggle('low', !d.spike && /^0:0\d$/.test(d.time || ''));
    if (!!d.spike !== !!(was && was.spike)) d.spike ? gsap.fromTo(sp, { autoAlpha: 0, scale: 1.8, rotation: -14 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: .3 * z, ease: 'power3.in' }) : gsap.set(sp, { autoAlpha: 0 });
    event(d.event, still);
  }
  function show(on, still) {
    if (!el) return; gsap.killTweensOf(el);
    if (!on) return gsap.to(el, { autoAlpha: 0, duration: still ? 0 : .25 });
    gsap.set(el, { autoAlpha: 1 }); if (still) return;
    const tl = gsap.timeline().fromTo(q('.jx-top'), { y: -170 }, { y: 0, duration: .6, ease: IN }, 0).from(q('.jx-car'), { y: -170, duration: .6, ease: IN }, .06)
      .from($$(el, '.jx-sc .pc'), { scale: 1.6, opacity: 0, rotation: -14, duration: .26, ease: 'power3.in', stagger: .09 }, .42);
    [['l', -1], ['r', 1]].forEach(([c, s]) => { tl.fromTo(q(`.jx-col.${c}`), { x: s * 320 }, { x: 0, duration: .5, ease: IN }, .15); $$(el, `.jx-col.${c} .jx-p`).forEach((b, i) => tl.from(b, { x: s * 90, duration: .45, ease: IN }, .2 + i * .05)); });
    return tl;
  }
  /* exemples pour régler le design : overlay.html?debug=jeu&cas=achat|duel|spike|clutch|match|round */
  function demo(cas) {
    const pl = k => S.players[k].map(p => ({ agent: p.agent, name: p.name, hp: 1, dead: false, spike: false, on: false, ult: false }));
    const A = pl('A'), B = pl('B'), d = { left: 'A', atk: 'B', round: 12, time: '1:12', spike: false, score: { A: 6, B: 5 }, players: { A, B }, event: null };
    const ko = (t, ...i) => i.forEach(n => { t[n].dead = true; t[n].hp = 0; });
    if (cas === 'achat') { d.time = '0:06'; B[0].spike = B[4].on = true; }
    if (cas === 'duel') { d.time = '0:41'; A[0].ult = A[2].ult = B[3].ult = true; ko(A, 3); ko(B, 1); A[0].on = true; A[0].hp = .62; A[4].hp = .35; B[2].hp = .8; B[0].spike = true; }
    if (cas === 'spike') { d.spike = true; ko(A, 1, 3); ko(B, 1, 4); B[0].on = true; B[0].hp = .45; A[2].hp = .7; d.event = { kind: 'spike' }; }
    if (cas === 'clutch') { d.spike = true; ko(A, 1, 2, 3, 4); ko(B, 1, 4); A[0].on = true; A[0].hp = .81; d.event = { kind: 'clutch', team: 'A', name: A[0].name, n: 3 }; }
    if (cas === 'match') { d.time = '0:28'; d.round = 20; d.score = { A: 12, B: 7 }; A[2].on = true; d.event = { kind: 'match', team: 'A' }; }
    if (cas === 'round') { d.time = '0:07'; d.score = { A: 7, B: 5 }; ko(B, 0, 1, 2, 3, 4); ko(A, 4); A[0].on = true; A[1].hp = .3; d.event = { kind: 'round', team: 'A' }; }
    return d;
  }
  return { set, show, stale, demo, ready: load };
})();

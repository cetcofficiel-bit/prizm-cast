'use strict';
/* PRIZM Cast : overlay de jeu. HUD.set(d) reçoit l'état lu sur l'image du jeu et n'anime que ce qui change.
   d = { left:'A', atk:'A'|'B'|null (équipe en attaque), round, time:'1:12', spike, score:{A,B},
         players:{A:[{agent,name,hp:0..1,dead,spike,on}],B:[…]}, event:{kind,team,name,n} } */
const HUD = (() => {
  const SPIKE = '<svg viewBox="0 0 58 54" fill="currentColor"><path fill-rule="evenodd" d="M0 0H58L29 54ZM29 10L17 17V30L29 38L41 30V17Z"/><path d="M29 17L35 21V27L29 31L23 27V21Z"/></svg>';
  const RED = '#ee2f3c', INK = '#0b0c11';
  Object.assign(FR, { 'Spike planted': 'Spike posé', 'Match point': 'Balle de match', 'Map point': 'Balle de map', 'Round won': 'Round gagné', 'Attacking': 'Attaque' });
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
    const right = other(left), ss = seriesScore(S), need = Math.ceil(ss.format / 2), wins = { A: ss.a, B: ss.b }, col = k => teamOf(S, k).color;
    const team = (k, c) => { const t = teamOf(S, k), lg = safeLogo(t.logo);
      return `<div class="jx-tm ${c} ${onDark(t.color) ? '' : 'dk'}">${lg ? `<div class="lg">${logo(t)}</div>` : ''}<div class="tx"><div class="nm">${esc(t.name || t.tag)}</div>
        <div class="pp">${Array.from({ length: need }, (_, i) => `<i class="${i < wins[k] ? 'w' : ''}"></i>`).join('')}</div></div></div>`; };
    el.innerHTML = `<div class="jx-ev"></div>${[left, right].map((k, i) => `<div class="jx-atk ${i ? 'r' : 'l'}" data-atk="${k}"><div>${SPIKE}<span>${T('Attacking')}</span></div></div>`).join('')}
      <div class="jx-top">${team(left, 'l')}${team(right, 'r')}<div class="jx-mid"><div class="rd"></div><div class="tm n"></div><div class="sp">${SPIKE}</div></div>
        ${[left, right].map((k, i) => `<div class="jx-sc ${i ? 'r' : 'l'}" data-sc="${k}"></div>`).join('')}</div>
      ${[left, right].map((k, i) => `<div class="jx-col ${i ? 'r' : 'l'}" style="--c:var(--t${k.toLowerCase()})">${[0, 1, 2, 3, 4].map(n => `<div class="jx-p" data-p="${k}${n}" style="top:${n * 76}px"></div>`).join('')}</div>`).join('')}`;
    // barre : papier noir, puis la peinture de chaque équipe qui déborde en bas
    const bar = mk(1290, 150), g = bar.getContext('2d');
    sheet(g, [[24, -40], [1268, -40], [1254, 98], [36, 94]], 'dark', 5, .5, 8);
    [left, right].forEach((k, i) => { const c = mk(540, 150), z = c.getContext('2d'); z.drawImage(paintOf(col(k)), 150, 210, 300, 60, 0, -8, 480, 92);   // couche pleine sous le nom
      z.drawImage(paintOf(col(k)), i ? -46 : -30, i ? -262 : -270, 620, 460);
      z.globalCompositeOperation = 'destination-in'; const t = tear([[10, -30], [470, -30], [452, 122], [170, 118], [120, 88], [22, 90]], 40 + i, 1, 2); z.fill(t.o);   // plus court au bord : la liste des kills commence là
      g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 8; g.shadowOffsetY = 4; g.drawImage(flip(c, i), i ? 750 : 0, 0); g.restore(); });
    q('.jx-top').prepend(bar);
    $$(el, '.jx-atk').forEach((b, i) => { const c = mk(360, 64); sheet(c.getContext('2d'), [[14, 2], [344, 0], [350, 54], [10, 50]], 'dark', 60 + i, .35, 6); b.prepend(c); b.querySelector('svg').style.color = col(b.dataset.atk); });
    $$(el, '.jx-tm .lg').forEach((b, i) => { const c = mk(120, 120); sheet(c.getContext('2d'), [[12, 10], [106, 8], [110, 108], [9, 110]], 'light', 70 + i, .4, 6); b.prepend(c); });
    [left, right].forEach((k, i) => {   // nom complet s'il tient, sinon le tag
      const n = $$(el, '.jx-tm .nm')[i], t = teamOf(S, k), w = safeLogo(t.logo) ? 236 : 330;
      if (fit(n, w, 40, 30) && n.textContent.endsWith('…') && t.tag) { n.textContent = t.tag; fit(n, w, 40, 24); }
      const c = q(`.jx-col.${i ? 'r' : 'l'}`), bk = mk(262, 410); sheet(bk.getContext('2d'), [[-30, 12], [248, 10], [240, 384], [-30, 382]], 'dark', 80 + i, .6, 7); c.prepend(flip(bk, i));
    });
  }
  function scorePaper(k, v) {
    const c = mk(140, 140), i = k === cur?.left ? 0 : 1, d = document.createElement('div'); d.className = 'pc';
    sheet(c.getContext('2d'), [[12, -20], [128, -20], [124, 122], [16, 126]], 'light', 20 + i * 7 + num(v) * 3, .7, 8);
    d.appendChild(c); d.dataset.v = v; const b = document.createElement('b'); b.className = 'n'; b.textContent = v; b.style.webkitMaskImage = `url(${X.wearUrl})`; d.appendChild(b); return d;
  }
  /* agent découpé, avec son liseré blanc d'autocollant */
  function agentCut(name) {
    const u = portraitOf(name); if (!u) return Promise.resolve(null);
    return X.faces[name] || (X.faces[name] = getCrop(u, { w: 150, h: 112, ...(() => { const f = AF_FACE[normName(name)] || [1024, 340], W = 470; return { W, L: 74 - f[0] * W / 2048, T: 50 - f[1] * W / 2048 }; })() }).then(src => {
      if (!src) return null;
      const a = mk(150, 112), m = mk(150, 112), g = a.getContext('2d'), z = m.getContext('2d');
      // découpe aux ciseaux : pas de bord droit quand l'image de l'agent est plus large que la carte
      const s = mk(150, 112), sg = s.getContext('2d'); sg.drawImage(src, 0, 0, 150, 112); sg.globalCompositeOperation = 'destination-in'; sg.fill(tear([[5, -20], [139, -20], [126, 60], [140, 130], [5, 130]], normName(name).length * 7, .9, 2).o); src = s;
      z.drawImage(src, 0, 0, 150, 112); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#f3f1ea'; z.fillRect(0, 0, 150, 112);
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 5; g.shadowOffsetX = 2; for (let i = 0; i < 12; i++) g.drawImage(m, Math.cos(i * .5236) * 2.6, Math.sin(i * .5236) * 2.6); g.restore();
      g.drawImage(src, 0, 0, 150, 112);
      g.globalCompositeOperation = 'destination-out'; g.fillRect(0, 107, 150, 6); return a;
    }));
  }
  function cross(seed) {   // visage barré au pinceau
    const c = mk(150, 120), g = c.getContext('2d'); g.fillStyle = '#f3f1ea';
    [[[34, 34], [112, 100]], [[110, 36], [38, 98]]].forEach(([a, b], n) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, up = [], dn = [];
      for (let t = 0; t <= l; t += 2) { const w = 4 + 5 * vn(t * .06, seed + n) * (1 - t / l * .5) + (vn(t * .5, seed + 5) - .5) * 3, x = a[0] + (b[0] - a[0]) * t / l, y = a[1] + (b[1] - a[1]) * t / l; up.push([x + nx * w, y + ny * w]); dn.unshift([x - nx * w, y - ny * w]); }
      g.beginPath(); [...up, ...dn].forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.fill(); });
    return c;
  }
  function card(box, p) {
    const r = !!box.closest('.jx-col.r'), k = box.dataset.p[0], n = +box.dataset.p[1], seed = 100 + n * 11 + (r ? 60 : 0);
    box.innerHTML = '';
    ['dark', 'light'].forEach(tone => { const c = mk(380, 120), w = tone === 'light' ? 362 : 338; sheet(c.getContext('2d'), [[-30, 36], [w, 33], [w - 22, 110], [-30, 109]], tone, seed, .55, tone === 'light' ? 6 : 8); put(box, flip(c, r), 'pl ' + tone.slice(0, 2)); });
    const pt = mk(190, 120), g = pt.getContext('2d'); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 5; g.shadowOffsetY = 2;
    const pc = mk(190, 120), z = pc.getContext('2d'); z.drawImage(paintOf(teamOf(S, k).color), 30 + n * 22, 84 + n * 8, 470, 300, 0, 10, 190, 108);
    z.globalCompositeOperation = 'destination-in'; z.fill(splash(-10, 12 + (n % 2) * 3, 116, 106, 32, seed)); g.drawImage(pc, 0, 0); put(box, flip(pt, r), 'pt');
    const slot = put(box, mk(150, 112), 'ag');
    agentCut(p.agent).then(a => { if (a && slot.isConnected) slot.getContext('2d').drawImage(a, 0, 0); });
    put(box, flip(cross(seed), r), 'xx');
    box.insertAdjacentHTML('beforeend', `<div class="tx"><div class="pn">${esc(p.name || p.agent)}</div><div class="pa">${p.name ? esc(p.agent) : ''}</div></div><div class="sk">${SPIKE}</div><div class="hp"><i></i></div>`);
    fit(box.querySelector('.pn'), 134, 27, 18);
  }

  /* ---------- grand papier d'événement : une bande déchirée collée sur de la peinture ---------- */
  function eventArt(ev) {
    const t = ev.team && teamOf(S, ev.team), thin = ev.kind === 'match' || ev.kind === 'map';
    const [big, sub] = { spike: [T('Spike planted'), ''], match: [T('Match point'), t && t.name], map: [T('Map point'), t && t.name], round: [T('Round won'), t && t.name], clutch: [`1v${ev.n}`, ev.name || ''] }[ev.kind];
    const c = mk(700, 170), g = c.getContext('2d'), fs = thin ? 30 : sub ? 54 : 58, B = big.toUpperCase();
    g.font = `400 ${fs}px Anton`; const bw = g.measureText(B).width; g.font = '700 24px "Saira Semi Condensed",sans-serif'; const sw = sub ? g.measureText(sub).width + 18 : 0;
    const w = Math.min(640, Math.max(thin ? 260 : 290, bw + sw + 64)), h = thin ? 44 : 86, x0 = 350 - w / 2, y0 = thin ? 8 : 14, cy = y0 + h / 2;
    if (!thin) { g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 10; g.shadowOffsetY = 5; const pc = mk(700, 170), pz = pc.getContext('2d'); pz.drawImage(paintOf(ev.kind === 'spike' ? RED : t.color), 60, 90, 480, 300, x0 - 70, -10, w + 140, 160);
      pz.globalCompositeOperation = 'destination-in'; const mm = mk(700, 170), mz = mm.getContext('2d'); mz.fill(splash(350, 2, x0 + w + 12, 128, 44, 31)); mz.save(); mz.translate(700, 0); mz.scale(-1, 1); mz.fill(splash(340, 2, 350 + w / 2 + 12, 128, 44, 47)); mz.restore(); pz.drawImage(mm, 0, 0); g.drawImage(pc, 0, 0); g.restore(); }
    sheet(g, [[x0, y0 + 3], [x0 + w, y0], [x0 + w - 5, y0 + h - 2], [x0 + 6, y0 + h]], 'light', 200 + B.length, thin ? .35 : .6, thin ? 5 : 9);
    const m = mk(700, 170), z = m.getContext('2d'); z.fillStyle = INK; z.textBaseline = 'middle'; z.font = `400 ${fs}px Anton`; z.fillText(B, 350 - (bw + sw) / 2, cy + 2);
    if (!thin) { g.globalAlpha = .55; g.drawImage(m, 0, 0); g.globalAlpha = 1; z.globalCompositeOperation = 'destination-in'; z.drawImage(X.wear, sub ? -60 : 0, sub ? -10 : -120, 760, 456); z.globalCompositeOperation = 'source-over'; }
    if (sub) { z.font = '700 24px "Saira Semi Condensed",sans-serif'; z.fillText(sub, 350 - (bw + sw) / 2 + bw + 18, cy + 2, 640 - bw - 80); }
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
    if (still) evTl.progress(1);
  }

  function set(d, still) {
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
        const box = q(`[data-p="${k}${i}"]`), o = was && was.players[k][i], out = d.left === k ? -1 : 1;
        if (!o || o.agent !== p.agent || o.name !== p.name) card(box, p);
        const on = !!p.on && !p.dead; box.classList.toggle('on', on); box.classList.toggle('spk', !!p.spike && !p.dead);
        if (!o || o.hp !== p.hp) gsap.to(box.querySelector('.hp i'), { scaleX: p.dead ? 0 : p.hp, duration: .35 * z, ease: IN });
        if (!o || !!o.dead !== !!p.dead) {
          box.classList.toggle('ko', !!p.dead);
          gsap.to(box, { x: p.dead ? out * 34 : 0, duration: .45 * z, ease: IN });
          if (p.dead && z) gsap.fromTo(box.querySelector('.xx'), { scale: 1.7, opacity: 0 }, { scale: 1, opacity: 1, duration: .22, ease: 'power3.in' });
        }
      });
    }
    $$(el, '.jx-atk').forEach(b => { const on = b.dataset.atk === d.atk, w = was ? was.atk === b.dataset.atk : null; if (on !== w) gsap.to(b, { y: on ? 0 : -70, autoAlpha: on ? 1 : 0, duration: .4 * z, ease: IN }); });
    q('.jx-mid .rd').textContent = `Round ${d.round}`;
    const tm = q('.jx-mid .tm'), sp = q('.jx-mid .sp');
    tm.textContent = d.spike ? '' : d.time; tm.classList.toggle('low', !d.spike && /^0:0\d$/.test(d.time || ''));
    if (!!d.spike !== !!(was && was.spike)) d.spike ? gsap.fromTo(sp, { autoAlpha: 0, scale: 1.8, rotation: -14 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: .3 * z, ease: 'power3.in' }) : gsap.set(sp, { autoAlpha: 0 });
    event(d.event, still);
  }
  function show(on, still) {
    if (!el) return;
    if (!on) return gsap.to(el, { autoAlpha: 0, duration: still ? 0 : .25 });
    gsap.set(el, { autoAlpha: 1 }); if (still) return;
    const tl = gsap.timeline().fromTo(q('.jx-top'), { y: -170 }, { y: 0, duration: .6, ease: IN }, 0).from($$(el, '.jx-atk'), { y: -190, duration: .7, ease: IN }, 0)
      .from($$(el, '.jx-sc .pc'), { scale: 1.6, opacity: 0, rotation: -14, duration: .26, ease: 'power3.in', stagger: .09 }, .42);
    [['l', -1], ['r', 1]].forEach(([c, s]) => { tl.fromTo(q(`.jx-col.${c}>canvas`), { x: s * 300 }, { x: 0, duration: .5, ease: IN }, .15); $$(el, `.jx-col.${c} .jx-p`).forEach((b, i) => tl.from(b, { x: s * 400, rotation: s * 5, duration: .5, ease: IN }, .2 + i * .06)); });
    return tl;
  }
  /* exemples pour régler le design : overlay.html?debug=jeu&cas=achat|duel|spike|clutch|match|round */
  function demo(cas) {
    const pl = k => S.players[k].map(p => ({ agent: p.agent, name: p.name, hp: 1, dead: false, spike: false, on: false }));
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
  return { set, show, demo, ready: load };
})();

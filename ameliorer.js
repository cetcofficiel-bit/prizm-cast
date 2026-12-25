'use strict';
/* Page Aperçu, « Améliorer la lecture » : fabrique des images de test à partir d'une vidéo ouverte sur le PC. Chargé seulement au premier clic, jamais dans OBS.
   1. collecte : pendant la lecture, garde quelques images par information, surtout douteuses ou contradictoires, plus quelques-unes tirées au hasard ;
   2. vérification : une image, ce qui a été lu, trois boutons ;
   3. export : des zips de moins de 25 Mo (images PNG et lectures.json), que relit outils/banc/relire.js.
   Rien ne quitte le PC : aucune requête, aucun stockage. Les images sont noircies partout où la lecture ne regarde pas (ameliorer-images.js), les noms des joueurs et du fichier ne sont écrits nulle part. */
window.AMELIORER = (() => {
  const INFOS = { score: 'Score', chrono: 'Chrono', spike: 'Spike posé', porteur: 'Porteur du spike', morts: 'Morts', vie: 'Vie', ultimes: 'Ultimes prêts', agents: 'Agents', observe: 'Joueur observé', bas: "Bas de l'écran", tab: 'Tableau (Tab)' };
  /* images gardées par information et par vidéo, selon la raison. « hasard » : chaque lecture de la vidéo a la même chance d'être tirée, sûre ou pas. C'est lui qui donne un taux d'erreur honnête */
  const QUOTA = { 'pas lu': 3, 'peu sûr': 4, contradiction: 4, changement: 2, hasard: 4 }, ECART = 3;   // secondes de vidéo entre deux cas douteux de la même sorte
  const o = { max: 24.5e6 };   // octets par zip : sous 25 Mo

  /* ---------- zones gardées, dans l'image 1280×720 que lit lecture.js ----------
     Bords sur des multiples de 16, la taille des blocs du JPEG, plus un pixel pour la réduction en 1280×720 : sinon le noir déborde sur ce qui est lu, et l'image de test ne donne plus la même lecture que la vidéo */
  const X = [310, 354, 398, 442, 486, 794, 838, 882, 926, 970], TY = [33.3, 55.8, 78.6, 101, 123.7, 186.3, 209, 231.7, 254.3, 277], Z = (x, y, w, h) => ({ x: x - 1, y: y - 1, w: w + 2, h: h + 2 });
  const G = Z(288, 0, 224, 80), D = Z(768, 0, 224, 64), CENTRE = Z(496, 0, 288, 48), CHRONO = Z(592, 0, 96, 80), BAS = Z(368, 656, 416, 64), ARGENT = Z(1168, 672, 96, 48), ligne = k => [Z(376, 192 + TY[k], 32, 24), Z(560, 192 + TY[k], 304, 24)];
  /* le nom des équipes, sous la barre, reste noir, comme le portrait en bas à gauche du joueur observé : le chat s'écrit au même endroit.
     La liste des kills passe sous les trois derniers portraits de droite. Icône du spike lue : elle est gardée. Pas lue sous le porteur connu : gardée pour la vérifier à l'œil, juste à sa largeur (trois lettres au plus). Sinon on ne garde que le haut, où il n'y a pas de texte.
     coupes : les joueurs dont l'icône n'est pas entière ; relire.js n'y lit rien, comme pendant la vidéo */
  const lueSp = (R, i) => (R.slots[i].spv || 0) > .5, coupes = R => R.planted ? [] : [7, 8, 9].filter(i => !lueSp(R, i));
  const zones = (R, T) => { const k = coupes(R); return [G, D, CENTRE, CHRONO, BAS, ARGENT, ...(R.planted ? [] : [Z(768, 64, 92, 16), ...[7, 8, 9].map(i => !k.includes(i) ? Z(X[i] - 18, 64, 36, 16) : T.slots[i].spike ? Z(X[i] - 11, 64, 22, 16) : Z(X[i] - 17, 64, 34, 4))])]; };
  /* tableau (Tab) : il est à moitié transparent, un pseudo du décor peut se lire à travers. Une image à part, avec les portraits et la seule ligne à vérifier, au plus près du texte */
  const tableau = k => [...TY.map(y => Z(376, 192 + y, 32, 24)), Z(560, 197 + TY[k], 304, 14), Z(692, 193 + TY[k], 116, 22)];
  /* la même zone en pixels de l'image d'origine ; cadre : résolution étirée, donné par lecture.js */
  const pixels = (q, { cadre: c, w, h }) => { const { sx, sy, dx, dy } = c || { sx: 1, sy: 1, dx: 0, dy: 0 }, a = Math.max(0, Math.floor((640 + dx + sx * (q.x - 640)) * w / 1280)), b = Math.max(0, Math.floor((dy + sy * q.y) * h / 720)); return { x: a, y: b, w: Math.min(w, Math.ceil((640 + dx + sx * (q.x + q.w - 640)) * w / 1280)) - a, h: Math.min(h, Math.ceil((dy + sy * (q.y + q.h)) * h / 720)) - b }; };

  /* ---------- 1. ce qui a été lu, information par information ----------
     lu : la lecture de cette image, null si le code ne s'y fie pas ; propose : la même avec la valeur la plus probable, celle qu'on montre ; affiche : ce que montrait l'overlay ;
     genre : « pas lu » ou « peu sûr », d'après les seuils de lecture.js et d'auto.js ; pareil : lecture et overlay d'accord ; cible : joueurs en cause */
  const sec = t => { const [m, s] = t.split(':'); return +m * 60 + +s; }, deux = (R, k) => { const L = R.slots.map(s => s[k] || 0).sort((a, b) => b - a); return L; }, qui = (L, f) => L.map((x, i) => f(x, i) ? i : -1).filter(i => i >= 0), rang = (L, k) => L.findIndex(s => s[k]);
  const VOIT = {
    score(R, T) { const s = Math.min(R.l[1], R.r[1]), p = [R.l[0], R.r[0]], a = T.score && [T.score.l, T.score.r], lu = s > .85 ? p : null; return { lu, propose: p, affiche: a, sur: s, genre: !lu ? 'pas lu' : s < .97 ? 'peu sûr' : '', pareil: !lu || !a || lu.join() === a.join() }; },
    chrono(R, T) { if (R.planted || T.planted) return null; const [p, s] = R.time, lu = s > .8 ? p : null; return { lu, propose: p, affiche: T.time, sur: s, genre: !lu ? 'pas lu' : s < .95 ? 'peu sûr' : '', pareil: !lu || !T.time || Math.abs(sec(lu) - sec(T.time)) <= 1 }; },
    spike(R, T) { const s = R.plv[0]; return { lu: R.planted, propose: R.planted, affiche: T.planted, sur: s, genre: R.planted ? s < 1.2 ? 'peu sûr' : '' : s > .4 ? 'peu sûr' : '', pareil: R.planted === T.planted }; },
    porteur(R, T) { if (R.planted || T.planted) return null; const i = rang(R.slots, 'spike'), a = rang(T.slots, 'spike'), [s, b] = deux(R, 'spv'); return { lu: i, propose: i < 0 ? a : i, affiche: a, sur: s, genre: i < 0 && a >= 0 ? 'pas lu' : s > .42 && s < .6 || i >= 0 && s - b < .15 ? 'peu sûr' : '', pareil: i < 0 || a < 0 || i === a, cible: [...new Set([i, a])].filter(k => k >= 0) }; },
    morts(R, T) { const lu = R.slots.map(s => s.alive), a = T.slots.map(s => s.alive), d = qui(lu, (x, i) => x !== a[i]), f = qui(R.slots, s => s.sur === false); return { lu, propose: lu, affiche: a, genre: f.length ? 'peu sûr' : '', pareil: !d.length, cible: [...new Set([...d, ...f])] }; },
    vie(R, T) { const v = (s, h) => s.alive ? h === null ? null : Math.round(h * 100) : 'mort', lu = R.slots.map(s => v(s, s.hp)), a = T.slots.map(s => v(s, s.hp)), n = qui(lu, x => x === null), f = qui(R.slots, s => s.alive && s.hp !== null && s.q < 1.5), d = qui(lu, (x, i) => +x === x && +a[i] === a[i] && Math.abs(x - a[i]) > 6); return { lu, propose: lu.map((x, i) => x === null ? a[i] === 'mort' ? null : a[i] : x), affiche: a, genre: n.length ? 'pas lu' : f.length ? 'peu sûr' : '', pareil: !d.length, cible: [...new Set([...n, ...f, ...d])] }; },
    ultimes(R, T) { const lu = R.slots.map(s => s.alive ? s.ok ? s.ult : null : 'mort'), a = T.slots.map(s => s.alive ? s.ult : 'mort'), n = qui(lu, x => x === null), f = qui(R.slots, s => s.alive && s.ok && Math.abs(s.ultv - 3) < 25), d = qui(lu, (x, i) => typeof x === 'boolean' && typeof a[i] === 'boolean' && x !== a[i]); return { lu, propose: lu.map((x, i) => x === null ? a[i] === true : x), affiche: a, genre: n.length ? 'pas lu' : f.length ? 'peu sûr' : '', pareil: !d.length, cible: [...new Set([...n, ...f, ...d])] }; },
    agents(R, T) { const lu = R.slots.map(s => s.alive ? s.agent || null : 'mort'), a = T.slots.map(s => s.agent), n = qui(lu, x => x === null), f = qui(R.slots, s => s.alive && s.agent && s.sim < .78), d = qui(lu, (x, i) => x && x !== 'mort' && a[i] && x !== a[i]); return { lu, propose: lu.map((x, i) => x === null ? a[i] || R.slots[i].near || null : x), affiche: a, genre: n.length ? 'pas lu' : f.length ? 'peu sûr' : '', pareil: !d.length, cible: [...new Set([...n, ...f, ...d])] }; },
    observe(R, T) { const i = rang(R.slots, 'on'), a = rang(T.slots, 'on'), [s] = deux(R, 'onv'); return { lu: i, propose: i < 0 ? a : i, affiche: a, sur: s, genre: i < 0 && a >= 0 ? 'pas lu' : s > .28 && s < .5 ? 'peu sûr' : '', pareil: i < 0 || a < 0 || i === a, cible: [...new Set([i, a])].filter(k => k >= 0) }; },
    bas(R, T, { bas: b }) { const s = T.slots.find(x => x.on); if (!b || b.hp === null && b.cr === null && !s) return null; const lu = { vie: b.hp, argent: b.cr, comp: b.ab, ult: b.ult }, a = s ? { vie: s.alive ? Math.round(s.hp * 100) : 0, argent: s.cr, comp: s.ab, ult: s.pts } : null; return { lu, propose: lu, affiche: a, genre: s && Object.values(lu).includes(null) ? 'pas lu' : '', pareil: !a || ['vie', 'argent'].every(k => lu[k] === null || a[k] === null || lu[k] === a[k]) }; },
    tab(R, T, { tab }, k) {
      if (!tab) return null; const L = tab.map(r => ({ agent: r.agent || null, argent: r.cr, arme: r.arme || null, bouclier: r.sh, ult: r.ult, kda: r.kda })), trou = qui(L, r => !r.agent || r.argent === null || !r.arme || r.kda.includes(null)), faux = qui(L, r => r.agent && T.slots.every(s => s.agent) && !T.slots.some(s => s.agent === r.agent)), un = K => K[Math.random() * K.length | 0];
      const v = k => ({ ligne: k, lu: L[k], propose: { ...L[k], ult: L[k].ult || 'prêt' }, affiche: null }), au = k === undefined ? un([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) : k; if (k !== undefined) return v(k); return { ...v(faux.length ? un(faux) : trou.length ? un(trou) : au), genre: faux.length ? 'peu sûr' : trou.length ? 'pas lu' : '', pareil: true, hasard: v(au) };   // le tirage au hasard prend une ligne au hasard, douteuse ou pas
    }
  };

  /* pour outils/banc/relire.js : la même traduction d'une lecture brute, sans suivi */
  const VIDE = { score: null, time: '', planted: false, slots: X.map(() => ({ agent: '', alive: true, hp: 1, ult: false, on: false, spike: false })) };
  const relu = (info, d, k) => info === 'tab' ? d.tab ? VOIT.tab(d.lu, VIDE, d, k).lu : null : (VOIT[info](d.lu, VIDE, d) || { lu: info === 'bas' ? { vie: null, argent: null, comp: null, ult: null } : null }).lu;

  /* ---------- collecte ---------- */
  const IM = new Map(), CAS = new Set(), MATCHS = new Map(); let num = 0, lots = {}, copie = null, match = null, suiviT = null, nb = 0, passage = 0, contra = {}, ouvrier = null, actif = false, sale = false;
  const jette = () => { if (copie) copie.p.then(x => x.close(), () => {}); copie = null; };
  function image(b, t) { jette(); copie = { p: createImageBitmap(b), t, w: b.width, h: b.height, prises: {} }; }   // la copie est faite avant que l'image parte vers la lecture, qui n'attend rien
  const net = v => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : Array.isArray(v) ? v.map(net) : v && typeof v === 'object' && !(v instanceof Float32Array) ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'pr').map(([k, x]) => [k, net(x)])) : v;
  function prends(d, T, k = 'barre') {
    if (copie.prises[k]) return copie.prises[k]; const R = d.lu, i = copie.prises[k] = { n: ++num, m: match.id, t: copie.t, w: copie.w, h: copie.h, vue: k === 'barre' ? k : 'tab ' + (k + 1), cadre: d.cadre || null, coupes: coupes(R), blob: null, cas: 0, lu: net({ l: R.l.slice(0, 2), r: R.r.slice(0, 2), time: R.time.slice(0, 2), planted: R.planted, plv: R.plv, tc: R.tc, side: R.side, atk: R.atk, slots: R.slots, bas: d.bas, tab: d.tab }) }, z = (k === 'barre' ? zones(R, T) : tableau(k)).map(q => pixels(q, i));
    IM.set(i.n, i); i.pret = new Promise(ok => { i.fini = ok; }); if (!ouvrier) { ouvrier = new Worker('ameliorer-images.js?v=0b40e30b'); ouvrier.onmessage = ({ data: { n, blob } }) => { const i = IM.get(n); if (!i) return; i.blob = blob; i.fini(); if (!blob) { for (const c of CAS) if (c.n === n) CAS.delete(c); IM.delete(n); } }; }
    copie.p.then(b => createImageBitmap(b)).then(b => ouvrier.postMessage({ n: i.n, image: b, zones: z }, [b])).catch(() => ouvrier.onmessage({ data: { n: i.n, blob: null } })); return i;
  }
  const lache = i => { if (i && !--i.cas) IM.delete(i.n); };
  /* un cas de plus pour cette information et cette raison ; une fois le quota atteint, il en remplace un au hasard, de moins en moins souvent : la fin de la vidéo compte autant que le début */
  function tire(info, genre, v, t, im, ecart) {
    const e = lots[info + genre] = lots[info + genre] || { n: 0, t: -1e9, L: [] }; if (ecart && Math.abs(t - e.t) < ecart) return; e.t = t; e.n++;
    let k = e.L.length; if (k >= QUOTA[genre]) { if (Math.random() * e.n >= QUOTA[genre]) return; k = Math.random() * k | 0; const c = e.L[k]; CAS.delete(c); lache(IM.get(c.n)); }
    const i = im(v.ligne), { lu, propose, affiche, sur, cible, ligne: l } = v; i.cas++; const c = e.L[k] = { n: i.n, m: match.id, t, info, genre, lu, propose, affiche, rep: null, vrai: null }; if (sur !== undefined) c.sur = net(sur); if (cible) c.cible = cible; if (l !== undefined) c.ligne = l; CAS.add(c);
  }
  /* appelé après chaque lecture, une fois le suivi à jour */
  function lue(d, T) {
    if (!copie || dia && dia.open) return; const t = copie.t, R = d.lu, im = k => prends(d, T, k); if (T !== suiviT) { suiviT = T; nb = 0; passage++; for (const k in contra) if (contra[k].im) lache(contra[k].im); contra = {}; }   // vidéo déplacée ou revenue au début : le suivi repart de zéro
    const s = Math.floor(t * 2), p = match.vus.get(s); if (p !== undefined && p !== passage) return; match.vus.set(s, passage);   // passage déjà regardé
    if (++nb < 15 || !T.vu || !T.la || !T.score) return;   // le temps que le suivi se cale, et seulement quand la barre est là : sinon on ne sait pas où sont les zones
    for (const info in INFOS) {
      const v = VOIT[info](R, T, d), c = contra[info]; if (!v) { if (c && c.im) lache(c.im); delete contra[info]; continue; }
      tire(info, 'hasard', v.hasard || v, t, im); if (v.genre) tire(info, v.genre, v, t, im, ECART);
      /* la lecture et l'overlay ne disent pas la même chose. Si l'overlay suit, c'était un vrai changement ; s'il reste sur sa valeur, ou si ça dure, l'un des deux se trompe */
      const range = g => { const { v, t, im } = c; tire(info, g, v, t, () => im, ECART); lache(im); c.im = null; };
      if (v.pareil) { if (c && c.im) range(JSON.stringify(v.affiche) === c.a ? 'contradiction' : 'changement'); if (c) delete contra[info]; }
      else if (!c) { const i = im(); i.cas++; contra[info] = { v, t, im: i, a: JSON.stringify(v.affiche), n: 1 }; }
      else if (++c.n > 7 && t - c.t > .6 && c.im) range('contradiction');
    }
  }
  const cle = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(16).padStart(8, '0'); };
  /* allume ou éteint. La vidéo est reconnue par une empreinte de sa taille, sa date et sa durée : son nom n'est pas gardé */
  function marche(on, video, file) {
    jette(); suiviT = null; actif = on; Auto.garde = on ? { image, lue } : null; if (!on) return;
    const id = cle([file.size, file.lastModified, Math.round(video.duration * 10)].join()); if (!match || match.id !== id) lots = {}; match = MATCHS.get(id) || { id, n: MATCHS.size + 1, map: '', vus: new Map() }; MATCHS.set(id, match);
  }

  /* ---------- 2. vérification ---------- */
  const h = (t, p = {}, ...L) => { const e = document.createElement(t); for (const k in p) k === 'data' ? Object.assign(e.dataset, p.data) : k in e ? e[k] = p[k] : e.setAttribute(k, p[k]); e.append(...L.filter(x => x !== null && x !== undefined)); return e; };
  const CSS = `#am{position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#0e1014;color:#f2f4f7;font:500 16px/1.4 system-ui,sans-serif}
#am:focus{outline:none}#am[open]{display:grid;grid-template-rows:auto minmax(0,1fr) auto}
#am header{display:flex;align-items:center;gap:12px;padding:12px 16px}#am h2{margin:0;font-size:20px;line-height:1.2}#am header span{color:#aab0bb;font-variant-numeric:tabular-nums}#am header span:nth-of-type(1){margin-right:auto}
#am main{display:grid;align-content:center;justify-items:center;gap:20px;padding:8px 16px;overflow:auto}#am footer{display:flex;justify-content:center;flex-wrap:wrap;gap:10px;padding:16px}
#am button{min-height:44px;padding:0 16px;border:0;border-radius:8px;background:#23262e;color:inherit;font:600 16px/1 system-ui,sans-serif;cursor:pointer}#am button:hover{background:#30343e}#am button[aria-pressed=true]{background:#f2f4f7;color:#0e1014}
#am button:disabled{opacity:.45;cursor:default}#am footer button{min-width:160px;min-height:56px;font-size:18px}#am :focus-visible{outline:2px solid #93adff;outline-offset:2px}#am kbd{margin-left:8px;font:inherit;font-weight:500;opacity:.6}@media(pointer:coarse){#am kbd{display:none}}
#am canvas{display:block;width:100%;border-radius:4px;background:#000}#am .am-v{display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start;gap:20px;width:min(1500px,100%)}
#am .am-lu{display:flex;flex-wrap:wrap;justify-content:center;gap:12px 28px;font-variant-numeric:tabular-nums}#am .am-lu>*{display:grid;gap:4px;text-align:center;font-size:24px;font-weight:700;line-height:1.2}#am .am-lu small,#am label small{font-size:14px;font-weight:500;color:#aab0bb}#am .am-lu .gr{font-size:44px}
#am .am-5{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));margin-top:6px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums}#am .am-5>*{display:grid;gap:6px;align-content:start;justify-items:center;min-width:0;padding:6px 2px;overflow-wrap:anywhere}#am .am-5 button{min-height:40px;width:calc(100% - 6px);padding:0 4px;font-size:15px}
#am .am-5 i{display:block;width:61%;height:6px;background:linear-gradient(#f2f4f7,#f2f4f7) 0/var(--v) 100% no-repeat #3a3f49}#am .no{color:#7d8490;font-weight:500}#am .ps{color:#ffd479}#am p{margin:0;color:#aab0bb;text-align:center;max-width:62ch}#am p.ps{color:#ffd479}
#am label{display:grid;gap:4px;text-align:left}#am input,#am select{height:44px;min-width:0;width:100%;padding:0 8px;border:1px solid #4a505c;border-radius:8px;background:#16191f;color:inherit;font:600 16px/1 system-ui,sans-serif;text-align:center}#am .am-lu label{width:112px}#am .am-lu label.l{width:150px}
#am .am-maps{display:grid;gap:12px;width:min(420px,100%)}`;
  let dia = null, liste = [], ici = 0, forme = null, bm = null, tour = 0;
  /* ordre de passage : par petits paquets, trois cas douteux et un au hasard de chaque information. Si on s'arrête en route, toutes les informations ont été vues */
  function ordre() {
    const L = [...CAS].filter(c => !c.rep), P = Object.keys(INFOS).map(k => { const m = L.filter(c => c.info === k), al = m.filter(c => c.genre === 'hasard'), f = Object.keys(QUOTA).slice(0, -1).map(g => m.filter(c => c.genre === g)), d = []; while (f.some(x => x.length)) f.forEach(x => { if (x.length) d.push(x.shift()); }); return [d, al]; }), S = [];
    while (P.some(([d, a]) => d.length || a.length)) for (const [d, a] of P) S.push(...d.splice(0, 3), ...a.splice(0, 1)); return S;
  }
  const nomMap = n => n[0].toUpperCase() + n.slice(1), temps = t => `${t / 60 | 0}:${String(Math.floor(t % 60)).padStart(2, '0')}`, mille = n => String(n).replace(/\B(?=(\d{3})+$)/g, ' '), frac = p => p ? p.join('/') : null, SH = ['aucun', 'léger', 'lourd'];
  const bouton = (t, k, f, p = {}) => h('button', { type: 'button', onclick: f, ...p }, t, k && h('kbd', {}, k));
  function morceau(i, z, l) { const q = pixels(z, i), c = h('canvas', { width: q.w * 2, height: q.h * 2 }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bm, q.x + 1, q.y + 1, q.w - 2, q.h - 2, 0, 0, c.width, c.height); return h('div', { style: `flex:0 1 ${l}px;min-width:0` }, c); }
  const JOUEURS = ['porteur', 'morts', 'vie', 'ultimes', 'agents', 'observe'], douteux = (c, k) => { const a = c.lu && c.lu[k]; return a === null; };
  /* dix cases sous les dix portraits : la lecture, ou de quoi la corriger */
  function equipes(c, i, V, edit) {
    const H = c.info === 'porteur' ? 80 : 60, un = c.info === 'porteur' || c.info === 'observe', ag = Object.values(VAPI.agents || {}).map(a => a.name).sort();
    const caseDe = k => {
      const v = un ? V.v === k : V.v[k], met = x => { if (un) V.v = V.v === k ? -1 : k; else V.v[k] = x; montre(); }, ps = !un && douteux(c, k) || un && c.lu < 0 && v ? ' ps' : '', mort = v === 'mort';
      if (edit) {
        if (un) return bouton(v ? c.info === 'porteur' ? 'Spike' : 'Observé' : '–', '', met, { 'aria-pressed': v }); if (c.info === 'morts') return bouton(v ? 'En vie' : 'Mort', '', () => met(!v), { 'aria-pressed': !v }); if (mort) return h('span', { className: 'no' }, 'mort');
        if (c.info === 'ultimes') return bouton(v ? 'Prêt' : '–', '', () => met(!v), { 'aria-pressed': !!v });
        if (c.info === 'vie') return h('input', { type: 'number', min: 1, max: 100, value: v === null ? '' : v, 'aria-label': `Vie du joueur ${k + 1}`, oninput: e => { V.v[k] = e.target.value === '' ? null : Math.max(1, Math.min(100, Math.round(+e.target.value))); } });
        return h('select', { 'aria-label': `Agent du joueur ${k + 1}`, onchange: e => { V.v[k] = e.target.value || null; } }, h('option', { value: '' }, '?'), ...ag.map(n => h('option', { value: n, selected: n === v }, n)));
      }
      if (un) return h('span', { className: v ? ps : 'no' }, v ? c.info === 'porteur' ? 'Spike' : 'Observé' : '–'); if (c.info === 'morts') return h('span', { className: v ? '' : 'no' }, v ? 'En vie' : 'Mort'); if (mort) return h('span', { className: 'no' }, 'mort');
      if (c.info === 'ultimes') return h('span', { className: ps || (v ? '' : 'no') }, v ? 'Prêt' : '–'); if (c.info === 'vie') return [h('i', { style: `--v:${v || 0}%` }), h('span', { className: ps }, v === null ? 'pas lu' : String(v))]; return h('span', { className: ps }, v || 'pas lu');
    };
    return h('div', { className: 'am-v' }, ...[[G, 0], [D, 5]].map(([z, d]) => { const m = morceau(i, { ...z, x: z.x - (d ? -2 : 0), w: 220, h: H }, 720); m.append(h('div', { className: 'am-5' }, ...[0, 1, 2, 3, 4].map(k => h('div', {}, ...[caseDe(d + k)].flat())))); return m; }));
  }
  /* les autres informations : [nom, valeur montrée, champ pour corriger, texte → valeur] */
  const nombre = (min, max) => ({ type: 'number', min, max }), entier = s => s === '' ? null : Math.round(+s), part = s => { const m = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(s); return m ? [+m[1], +m[2]] : null; };
  const CHAMPS = {
    score: v => [['À gauche', v[0], nombre(0, 30), entier, x => v[0] = x], ['À droite', v[1], nombre(0, 30), entier, x => v[1] = x]],
    chrono: (v, V) => [['Chrono', v || null, { placeholder: '1:23' }, s => { const m = /^\s*(\d)[:.,h ](\d\d)\s*$/.exec(s) || /^\s*()(\d{1,2})\s*$/.exec(s); return m ? `${+m[1]}:${m[2].padStart(2, '0')}` : null; }, x => V.v = x]],
    bas: v => [['Vie', v.vie, nombre(0, 150), entier, x => v.vie = x], ['Argent', v.argent, { ...nombre(0, 9000), step: 50 }, entier, x => v.argent = x], ...[0, 1, 2].map(k => [`Compétence ${k + 1}`, frac(v.comp && v.comp[k]), { placeholder: '1/2' }, part, x => { v.comp = v.comp || [null, null, null]; v.comp[k] = x; }]), ['Ultime', frac(v.ult), { placeholder: '3/7' }, part, x => v.ult = x]],
    tab: v => [['Agent', v.agent, Object.values(VAPI.agents || {}).map(a => a.name).sort().map(n => [n, n]), s => s || null, x => v.agent = x], ['Ultime', v.ult === 'prêt' ? 'prêt' : frac(v.ult), { placeholder: 'prêt ou 5/7' }, s => /pr/i.test(s) ? 'prêt' : part(s), x => v.ult = x], ...['Kills', 'Morts', 'Assists'].map((n, k) => [n, v.kda[k], nombre(0, 99), entier, x => v.kda[k] = x]), ['Arme', v.arme, ARMES.map(n => [n, nomMap(n)]), s => s || null, x => v.arme = x], ['Bouclier', v.bouclier, SH.map((n, k) => [String(k), n]), s => s === '' ? null : +s, x => v.bouclier = x], ['Argent', v.argent, { ...nombre(0, 9000), step: 50 }, entier, x => v.argent = x]]
  };
  function simples(c, V, edit) {
    if (c.info === 'spike') return h('div', { className: 'am-lu' }, h('span', { className: 'gr' }, V.v ? 'Spike posé' : 'Pas posé')); const L = CHAMPS[c.info](V.v, V), flou = c.lu === null;
    if (edit) return h('div', { className: 'am-lu' }, ...L.map(([n, v, f, lit, met]) => { const p = { onchange: e => met(lit(e.target.value)), oninput: e => met(lit(e.target.value)) }; return h('label', { className: Array.isArray(f) ? 'l' : '' }, h('small', {}, n), Array.isArray(f) ? h('select', p, h('option', { value: '' }, '?'), ...f.map(([k, t]) => h('option', { value: k, selected: k === String(v) }, t))) : h('input', { type: 'text', ...f, value: v === null ? '' : v, ...p })); }));
    if (c.info === 'score' || c.info === 'chrono') return h('div', { className: 'am-lu' }, h('span', { className: 'gr' + (flou ? ' ps' : '') }, c.info === 'score' ? V.v.join(' – ') : V.v || 'pas de chrono'));
    return h('div', { className: 'am-lu' }, ...L.map(([n, v, f]) => h('span', { className: v === null || n === 'Ultime' && c.info === 'tab' && !c.lu.ult ? 'ps' : '' }, h('small', {}, n), v === null ? 'pas lu' : Array.isArray(f) ? (f.find(x => x[0] === String(v)) || [0, v])[1] : n === 'Argent' ? mille(v) : String(v))));
  }
  const VUES = { score: [[CENTRE, 1100]], chrono: [[CHRONO, 460]], spike: [[CHRONO, 460]], bas: [[BAS, 1000], [ARGENT, 300]] };
  const incertain = c => trou(c.lu) || c.lu === -1 && c.propose >= 0;
  function montre() {
    const c = liste[ici]; if (!c) return bilan(); const i = IM.get(c.n), V = forme || { v: c.rep === 'corrige' ? c.vrai : c.propose }, edit = !!forme;
    const vue = JOUEURS.includes(c.info) ? equipes(c, i, V, edit) : h('div', { className: 'am-v' }, ...(c.info === 'tab' ? [[ligne(c.ligne)[0], 110], [ligne(c.ligne)[1], 1180]] : VUES[c.info]).map(([z, l]) => morceau(i, z, l)));
    const aide = c.info === 'tab' ? 'Un pseudo se lit à travers le tableau ? Choisis Illisible : cette image ne sera pas exportée.' : edit ? c.info === 'chrono' ? 'Laisse vide s\'il n\'y a pas de chrono.' : c.info === 'bas' ? 'Laisse vide ce qui ne se voit pas.' : JOUEURS.includes(c.info) && c.info !== 'vie' && c.info !== 'agents' ? 'Clique sur les cases à changer.' : '' : incertain(c) ? 'En orange : pas sûr. L\'image montre autre chose : Corriger. Elle ne permet pas de savoir : Illisible.' : '';
    dia.replaceChildren(h('header', {}, h('h2', {}, INFOS[c.info]), h('span', {}, `${ici + 1} sur ${liste.length}`), h('span', {}, temps(c.t)), bouton('Revenir', '←', () => aller(-1), { disabled: !ici }), bouton('Exporter', '', bilan), bouton('Fermer', '', () => dia.close())),
      h('main', {}, vue, JOUEURS.includes(c.info) ? (V.v === -1 ? h('div', { className: 'am-lu' }, h('span', {}, 'Personne')) : '') : simples(c, V, edit), aide ? h('p', { className: edit || c.info === 'tab' ? '' : 'ps' }, aide) : ''),
      h('footer', {}, ...(edit ? [bouton('Valider', 'Entrée', valide), bouton('Annuler', '', () => { forme = null; montre(); })] : [bouton('Juste', 'J', () => repond('juste')), bouton('Corriger', 'C', corrige), bouton('Illisible', 'I', () => repond('illisible'))])));
    if (!edit) dia.focus();
  }
  const copieDe = v => JSON.parse(JSON.stringify(v));
  function repond(rep, vrai = null) { const c = liste[ici]; c.rep = rep; c.vrai = rep === 'juste' ? copieDe(c.propose) : vrai; sale = true; forme = null; aller(1); }
  function corrige() { const c = liste[ici]; if (c.info === 'spike') return repond('corrige', !c.propose); forme = { v: copieDe(c.rep === 'corrige' ? c.vrai : c.propose) }; montre(); const e = dia.querySelector('main input, main select, main button'); if (e) e.focus(); }
  const trou = v => v === null || typeof v === 'object' && Object.values(v).some(trou);
  function valide() { const v = forme.v; repond(!trou(v) && JSON.stringify(v) === JSON.stringify(liste[ici].propose) ? 'juste' : 'corrige', v); }
  async function aller(n) {
    const k = ++tour; ici = Math.max(0, Math.min(liste.length, ici + n)); forme = null; const c = liste[ici]; if (!c) return bilan(); const i = IM.get(c.n); if (i) await i.pret; const b = i && i.blob && await createImageBitmap(i.blob); if (k !== tour) return b && b.close();
    if (!b) { liste.splice(ici, 1); return aller(0); } if (bm) bm.close(); bm = b; montre();
  }
  /* fin, ou bouton « Exporter » : la map de chaque vidéo, puis les fichiers */
  function bilan() {
    tour++; const tous = [...CAS], fait = tous.filter(c => c.rep).length, M = [...MATCHS.values()].filter(m => tous.some(c => c.m === m.id)), pret = () => M.every(m => m.map), etat = h('p', { role: 'status' }), va = bouton('Télécharger', '', async () => { va.disabled = true; try { const L = await zips(); for (const f of L) { const a = h('a', { href: URL.createObjectURL(f.blob), download: f.nom }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); await new Promise(r => setTimeout(r, 400)); } sale = false; etat.textContent = L.length > 1 ? `${L.length} fichiers dans tes téléchargements. Si le navigateur demande la permission d'en télécharger plusieurs, accepte.` : 'Le fichier est dans tes téléchargements.'; } catch (x) { console.error('PRIZM Cast, export', x); etat.textContent = `L'export n'a pas marché : ${x.message}`; } va.disabled = !pret(); }, { disabled: !pret() });
    dia.replaceChildren(h('header', {}, h('h2', {}, 'Exporter'), h('span', {}, `${fait} vérifié${fait > 1 ? 's' : ''} sur ${tous.length}`), liste.length ? bouton('Revenir', '←', () => aller(ici < liste.length ? 0 : -1)) : '', bouton('Fermer', '', () => dia.close())),
      h('main', {}, h('p', {}, fait < tous.length ? 'Tu peux exporter maintenant : ce qui n\'est pas vérifié est noté comme tel, sauf les tableaux (Tab), qui restent ici.' : 'Tout est vérifié.'), h('div', { className: 'am-maps' }, ...M.map(m => h('label', {}, h('small', {}, M.length > 1 ? `Map de la vidéo ${m.n}` : 'Map de la vidéo'), h('select', { onchange: e => { m.map = e.target.value; va.disabled = !pret(); } }, h('option', { value: '' }, 'Choisis la map'), ...[...MAPS_LOCAL].map(nomMap).concat('Autre').map(n => h('option', { value: n, selected: n === m.map }, n)))))), h('p', {}, 'Pseudos et chat sont noircis sur les images. Rien n\'est envoyé : les fichiers vont dans tes téléchargements.'), etat),
      h('footer', {}, va));
  }
  function verifie() {
    if (!dia) {
      document.head.append(h('style', {}, CSS)); dia = h('dialog', { id: 'am', tabIndex: -1, 'aria-label': 'Améliorer la lecture' }); document.body.append(dia);
      addEventListener('keydown', e => { if (!dia.open) return; e.stopPropagation(); if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), champ = !!e.target.matches && e.target.matches('input,select'), c = liste[ici], quiz = c && !!dia.querySelector('footer kbd');   // les touches de la page Aperçu changeraient d'écran
        if (forme) { if (k === 'escape') { e.preventDefault(); forme = null; montre(); } if (k === 'enter' && !e.target.matches('button')) { e.preventDefault(); if (champ) e.target.dispatchEvent(new Event('change')); valide(); } return; } if (champ || e.repeat) return;
        if (k === 'arrowleft' && ici) { e.preventDefault(); aller(quiz || !c ? -1 : 0); } else if (quiz && 'jci'.includes(k) && k.length === 1) { e.preventDefault(); k === 'j' ? repond('juste') : k === 'c' ? corrige() : repond('illisible'); } }, true);
      /* des cas ont été vérifiés : la suite de la vidéo repart sur de nouveaux quotas, sans toucher à ceux-là */
      dia.addEventListener('close', () => { tour++; if (bm) bm.close(); bm = null; for (const k in lots) if (lots[k].L.some(c => c.rep)) delete lots[k]; });
      addEventListener('beforeunload', e => { if (sale) e.preventDefault(); });
    }
    liste = ordre(); ici = 0; dia.showModal(); aller(0);
  }

  /* ---------- 3. export ---------- */
  const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xEDB88320 : n >>> 1; return n; }), crc = b => { let c = -1; for (let i = 0; i < b.length; i++) c = c >>> 8 ^ TABLE[(c ^ b[i]) & 255]; return (c ^ -1) >>> 0; };
  /* zip sans compression : les PNG le sont déjà. L = [[nom, octets]] */
  function zip(L) {
    const T = [], C = []; let pos = 0; const tete = (sig, n, ...x) => { const b = new DataView(new ArrayBuffer(n)); b.setUint32(0, sig, true); let p = 4; for (const [v, k] of x) { k === 2 ? b.setUint16(p, v, true) : b.setUint32(p, v, true); p += k; } return new Uint8Array(b.buffer); }, d = new Date(), H = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, J = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate();
    for (const [nom, o] of L) { const n = new TextEncoder().encode(nom), c = crc(o), q = [[0x800, 2], [0, 2], [H, 2], [J, 2], [c, 4], [o.length, 4], [o.length, 4], [n.length, 2], [0, 2]]; T.push(tete(0x04034b50, 30, [20, 2], ...q), n, o); C.push(tete(0x02014b50, 46, [20, 2], [20, 2], ...q, [0, 2], [0, 2], [0, 2], [0, 4], [pos, 4]), n); pos += 30 + n.length + o.length; }
    const t = C.reduce((s, x) => s + x.length, 0); return new Blob([...T, ...C, tete(0x06054b50, 22, [0, 2], [0, 2], [L.length, 2], [L.length, 2], [t, 4], [pos, 4], [0, 2])], { type: 'application/zip' });
  }
  /* un zip se suffit à lui-même : ses images, et leurs lectures dans lectures.json. Une image de plus ferait dépasser la limite : elle ouvre le suivant */
  async function zips() {
    const part = c => c.info !== 'tab' || c.rep === 'juste' || c.rep === 'corrige', C = [...CAS].filter(part), F = [], code = (/\?v=(\w+)/.exec((document.querySelector('script[src^="auto.js"]') || {}).src) || [])[1] || '';   // la version du code qui a lu
    for (const m of MATCHS.values()) {
      const L = [...IM.values()].filter(i => i.m === m.id && C.some(c => c.n === i.n)).sort((a, b) => a.t - b.t), P = [[]]; await Promise.all(L.map(i => i.pret)); let poids = 0;
      for (const i of L) { if (!i.blob) continue; const e = { fichier: `images/${String(i.n).padStart(5, '0')}.png`, moment: Math.round(i.t * 100) / 100, vue: i.vue, taille: [i.w, i.h], cadre: i.cadre, coupes: i.coupes, cas: C.filter(c => c.n === i.n).map(({ info, genre, ligne, lu, propose, affiche, sur, cible, rep, vrai }) => ({ info, genre, ligne, lu, propose, affiche, sur, cible, reponse: rep, vrai })), lectures: i.lu }, n = i.blob.size + new TextEncoder().encode(JSON.stringify(e)).length + 300; if (poids && poids + n > o.max - 2000) { P.push([]); poids = 0; } poids += n; P[P.length - 1].push([e, i.blob]); }
      const Q = P.filter(p => p.length); for (const [k, p] of Q.entries()) { const J = { outil: 'PRIZM Cast, améliorer la lecture', format: 1, match: m.id, map: m.map, partie: [k + 1, Q.length], code, images: p.map(x => x[0]) }, f = [['lectures.json', new TextEncoder().encode(JSON.stringify(J))]]; for (const [e, b] of p) f.push([e.fichier, new Uint8Array(await b.arrayBuffer())]); F.push({ nom: `lecture-${m.map.toLowerCase()}-${m.id}${Q.length > 1 ? `-${k + 1}sur${Q.length}` : ''}.zip`, blob: zip(f) }); }
    }
    return F;
  }
  return { marche, verifie, zips, relu, zones, tableau, pixels, INFOS, QUOTA, reglages: o, get actif() { return actif; }, get cas() { return [...CAS]; }, get images() { return IM; }, get reste() { return [...CAS].filter(c => !c.rep).length; }, get liste() { return liste; } };
})();

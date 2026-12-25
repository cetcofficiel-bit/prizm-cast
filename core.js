/* PRIZM Cast : code commun à l'overlay et à la régie
   - état par défaut et sauvegarde locale
   - liaison overlay ⇄ régie : BroadcastChannel (même navigateur) + Supabase Realtime (téléphone)
   - images d'agents et de cartes depuis valorant-api.com (mises en cache) */
'use strict';

const PRIZM_KEY = 'prizm.post.v1';
const PRIZM_BC = 'prizm-post';

const AGENT_NAMES = ['Astra','Breach','Brimstone','Chamber','Clove','Cypher','Deadlock','Fade','Gekko','Harbor','Hush','Iso','Jett','KAY/O','Killjoy','Miks','Neon','Omen','Phoenix','Raze','Reyna','Sage','Skye','Sova','Tejo','Veto','Viper','Vyse','Waylay','Yoru'];
const MAP_NAMES = ['Abyss','Ascent','Bind','Breeze','Corrode','Fracture','Haven','Icebox','Lotus','Pearl','Split','Summit','Sunset'];

function P(name, agent, k, d, a, acs, fb, pl, df) { return { name, agent, k, d, a, acs, fb, pl, df }; }
/* une map : score, pick (A, B, D pour decider), et en option la mi-temps (h1a, h1b), l'équipe en attaque en 1re mi-temps (atk) et les pistols gagnés (pa, pb) ; '' = pas saisi */
function M(name, a, b, pick, h1a, h1b, atk, pa, pb) { return { name, a, b, pick, h1a: h1a ?? '', h1b: h1b ?? '', atk: atk || '', pa: pa ?? '', pb: pb ?? '' }; }

const vide = () => Array.from({ length: 5 }, () => P('', '', 0, 0, 0, 0, 0, 0, 0));
const DEFAULT_STATE = {
  ts: 0,
  screen: 'none',          // avant : soon | intro | veto | rosters | casters | pause · après : winner | scoreboard | mvp | teamstats | leaders | maps | series | next | arbre
  replay: 0,
  /* bg : fond des écrans sans map · lang : langue des écrans (en, fr) · sound : sons des écrans, soundJeu : et de l'overlay de jeu · scope : stats du MVP et des meilleurs joueurs (map, series) */
  brand: { event: '', stage: '', tagline: '', accent: '#3a6cff', style: 'papier', bg: 'prism', bgAgent: 'Jett', lang: 'en', sound: false, soundJeu: true, scope: 'map' },
  teamA: { name: '', tag: '', logo: '', color: '#3fa2ff' },
  teamB: { name: '', tag: '', logo: '', color: '#ff4655' },
  series: { format: 3 },
  /* feuille de la série : une ligne par map (pick : A, B, D pour decider, ou vide). map.num = la map en cours */
  maps: Array.from({ length: 5 }, () => M('', 0, 0, '')),
  map: { num: 1 },
  next: { a: '', b: '', stage: '', date: '', time: '', logoA: '', logoB: '' },  // date : AAAA-MM-JJ
  /* overlay de jeu automatique : on, et swap si les deux équipes sont inversées */
  jeu: { on: false, swap: false },
  /* sponsors : quatre logos au plus (l0 à l3), montrés tour à tour en jeu (on) et tous ensemble sur Attente et Pause */
  sponsor: { on: true, l0: '', l1: '', l2: '', l3: '' },
  /* arbre du tournoi, élimination directe : 4 ou 8 équipes (n0 à n7 de haut en bas, logos l0 à l7) et les scores de chaque match, tour après tour */
  arbre: Object.assign({ size: 8, s: Array.from({ length: 7 }, () => ['', '']) }, ...Array.from({ length: 8 }, (_, i) => ({ ['n' + i]: '', ['l' + i]: '' }))),
  /* scènes OBS changées par l'overlay (page autorisée en « Accès avancé » dans OBS) */
  obs: { on: false, game: 'Jeu', wait: 'Attente', show: 'Présentation', screens: 'Casters', results: 'Résultats' },
  /* avant-match : heure de début (horodatage, 0 = pas de compte à rebours), message de pause, image de fond */
  pre: { at: 0, pause: 'We will be right back', bg: '' },
  /* veto : une map par étape, dans l'ordre de vetoSteps() ; first = l'équipe qui commence */
  veto: { first: 'A', maps: ['', '', '', '', '', '', ''] },
  casters: [{ name: '', handle: '' }, { name: '', handle: '' }],   // un, deux ou trois
  mvp: 'auto',             // auto | A0..A4 | B0..B4
  players: { A: vide(), B: vide() }
};

/* ---------- logo PRIZM (vectorisé depuis le logo officiel, une forme par lettre) ---------- */
const PRIZM_VB = '0 0 1559 441';
const PRIZM_LETTERS = [
  ['P', 'M2 430L227 244L394 244L454 203L541 88L82 88L365 158L399 159L386 176L188 176Z'],
  ['R', 'M695 334L722 334L735 302L684 245L742 204L825 90L560 90L426 333L540 267L553 246L590 246L668 334ZM578 205L603 156L691 156L674 184L612 184Z'],
  ['I', 'M741 333L789 308L815 332L902 90L818 122Z'],
  ['Z', 'M1049 334L1265 334L1138 288L1127 268L1019 268L1244 90L921 92L911 118L943 156L1053 156L832 334Z'],
  ['M', 'M1393 438L1558 0L1334 179L1279 90L1191 161L1148 261L1155 275L1207 292L1255 200L1305 292L1421 195Z']
];
/* logo en SVG ; split = une balise <path> par lettre (pour les animer une à une) */
function prizmLogo(cls, split) {
  const paths = split
    ? PRIZM_LETTERS.map(([k, d]) => `<path class="lt lt-${k}" fill-rule="evenodd" d="${d}"/>`).join('')
    : `<path fill-rule="evenodd" d="${PRIZM_LETTERS.map(x => x[1]).join('')}"/>`;
  return `<svg class="${cls || ''}" viewBox="${PRIZM_VB}" fill="currentColor" aria-label="PRIZM">${paths}</svg>`;
}

/* visage de chaque agent dans son image (2048×1860), et où le poser sur l'affiche si le réglage courant ne va pas : [x, y, X, Y, taille] */
const AF_FACE = {
  astra: [1005, 360, 500, 500, .97], breach: [1025, 310], brimstone: [1025, 310], chamber: [1015, 310], clove: [1035, 340], cypher: [1040, 340], deadlock: [905, 340], fade: [990, 370],
  gekko: [930, 340], harbor: [1075, 310], hush: [1145, 345], iso: [1030, 340], jett: [1065, 330], kayo: [1025, 290], killjoy: [1060, 370], miks: [995, 330], neon: [1030, 360],
  omen: [1010, 330, 520, 430, 1.1], phoenix: [1025, 282], raze: [1040, 360, 430, 468, 1.1], reyna: [1045, 370, 500, 505, 1], sage: [1020, 370], skye: [1005, 385], sova: [1019, 310],
  tejo: [1000, 335], veto: [1060, 225], viper: [1035, 350], vyse: [950, 305], waylay: [975, 460, 500, 450, 1.02], yoru: [1050, 330]
};

/* ---------- couleur d'accent ---------- */
const ACCENTS = [
  ['Cobalt', '#3a6cff'], ['Glace', '#27c8ff'], ['Volt', '#c4f82a'], ['Ambre', '#ffb21e'], ['Magenta', '#ff2e88'], ['Blanc', '#e9edf5']
];
function hexRgb(h) {
  h = String(h || '').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16); if (!/^[0-9a-f]{6}$/i.test(h)) return [58, 108, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/* pose --acc, --acc-rgb, --acc-hi (plus clair) et --on-acc (texte lisible sur l'accent) */
function setAccent(el, hex) {
  const [r, g, b] = hexRgb(hex), mix = (c, k) => Math.round(c + (255 - c) * k);
  const lum = (.2126 * r + .7152 * g + .0722 * b) / 255;
  el.style.setProperty('--acc', `rgb(${r},${g},${b})`);
  el.style.setProperty('--acc-rgb', `${r},${g},${b}`);
  el.style.setProperty('--acc-hi', `rgb(${mix(r, .45)},${mix(g, .45)},${mix(b, .45)})`);
  el.style.setProperty('--on-acc', lum > .6 ? '#07080b' : '#ffffff');
}

/* scènes OBS : une par moment. clé de S.obs, nom proposé, écrans concernés */
const OBS_SCENES = [
  { k: 'game', name: 'Jeu', of: ['none'] },
  { k: 'wait', name: 'Attente', of: ['soon', 'pause'] },
  { k: 'show', name: 'Présentation', of: ['veto', 'intro', 'rosters'] },
  { k: 'screens', name: 'Casters', of: ['casters'] },
  { k: 'results', name: 'Résultats', of: ['winner', 'teamstats', 'scoreboard', 'mvp', 'leaders', 'maps', 'series', 'next', 'arbre'] }
];
/* scène OBS d'un écran ; case vide : la scène du jeu */
function obsSceneOf(s, screen) { const d = OBS_SCENES.find(x => x.of.includes(screen)); return (d && s.obs[d.k].trim()) || s.obs.game.trim(); }

function prizmLoad() {
  try { const s = JSON.parse(localStorage.getItem(PRIZM_KEY)); if (s && s.teamA) return prizmMerge(s); } catch (e) {}
  return structuredClone(DEFAULT_STATE);
}
function prizmMerge(s) {
  const d = structuredClone(DEFAULT_STATE);
  const out = Object.assign(d, s); delete out.bug;   // bug : ancien bandeau en jeu
  ['brand', 'teamA', 'teamB', 'series', 'map', 'next', 'pre', 'jeu', 'sponsor', 'arbre', 'obs'].forEach(k => { out[k] = Object.assign(structuredClone(DEFAULT_STATE[k]), s[k] || {}); });
  // logos : uniquement de vraies images (data:image/…), jamais de texte qui finirait dans la page
  Object.keys(LOGO_SLOTS).forEach(k => setLogo(out, k, safeLogo(getLogo(out, k))));
  ['A', 'B'].forEach(k => { const t = teamOf(out, k); t.color = safeHex(t.color, DEFAULT_STATE['team' + k].color); });
  out.brand.accent = safeHex(out.brand.accent, DEFAULT_STATE.brand.accent);
  out.brand.style = out.brand.style === 'nuit' ? 'nuit' : 'papier';
  out.brand.lang = out.brand.lang === 'fr' ? 'fr' : 'en';
  out.brand.scope = out.brand.scope === 'series' ? 'series' : 'map';
  out.brand.sound = !!out.brand.sound; out.brand.soundJeu = out.brand.soundJeu !== false;
  out.jeu = { on: !!out.jeu.on, swap: !!out.jeu.swap };
  out.sponsor.on = !!out.sponsor.on;
  const ar = out.arbre; ar.size = num(ar.size) === 4 ? 4 : 8; for (let i = 0; i < 8; i++) ar['n' + i] = String(ar['n' + i] || '').slice(0, 40);
  ar.s = Array.from({ length: 7 }, (_, i) => [0, 1].map(j => { const v = Array.isArray(ar.s) && ar.s[i] ? ar.s[i][j] : ''; return v === '' || v == null ? '' : Math.min(99, Math.max(0, num(v))); }));
  // anciennes sauvegardes : deux scènes seulement. Déjà en service dans OBS : on n'en ajoute pas tant que le nouveau fichier n'est pas téléchargé (old)
  const obs = out.obs, two = !!s.obs && !('wait' in s.obs), old = two ? !!obs.on : !!obs.old;
  out.obs = { on: !!obs.on };
  OBS_SCENES.forEach(d => { const v = String(obs[d.k] || '').slice(0, 80); out.obs[d.k] = two ? (d.k in s.obs ? v || (obs.on ? '' : d.name) : obs.on ? '' : d.name) : v; });
  if (old) out.obs.old = true;
  // anciennes sauvegardes : une seule map (map.name/a/b) et un score de série saisi à la main
  let maps = Array.isArray(s.maps) ? s.maps : null;
  if (!maps) { maps = []; if (s.map && 'name' in s.map) maps[(num(s.map.num) || 1) - 1] = M(s.map.name, s.map.a, s.map.b, ''); }
  out.maps = Array.from({ length: 5 }, (_, i) => Object.assign(M('', 0, 0, ''), maps[i] || {}));
  out.map = { num: Math.min(5, Math.max(1, num(out.map.num) || 1)) };
  const v = s.veto || {};
  out.veto = { first: v.first === 'B' ? 'B' : 'A', maps: Array.from({ length: 7 }, (_, i) => String((Array.isArray(v.maps) && v.maps[i]) || '')) };
  const cs = Array.isArray(s.casters) ? s.casters.slice(0, 3) : []; out.casters = (cs.length ? cs : DEFAULT_STATE.casters).map(c => ({ name: '', handle: '', ...c }));
  out.series = { format: [1, 3, 5].includes(num(out.series.format)) ? num(out.series.format) : 3 };
  out.players = { A: fixRoster(s.players && s.players.A, 'A'), B: fixRoster(s.players && s.players.B, 'B') };
  return out;
}
function fixRoster(r, k) {
  return DEFAULT_STATE.players[k].map((p, i) => Object.assign({}, p, (r && r[i]) || {}));
}
/* renvoie false si le navigateur a refusé d'enregistrer (mémoire pleine, navigation privée…) */
function prizmSave(S) { try { localStorage.setItem(PRIZM_KEY, JSON.stringify(S)); return true; } catch (e) { return false; } }
/* horodatage d'une modification : jamais en arrière, même si l'horloge de cet appareil retarde sur celle d'un autre */
function stamp(S) { S.ts = Math.max(Date.now(), num(S.ts) + 1); return S.ts; }

/* ---------- logos : équipes du match et du match suivant ---------- */
const LOGO_SLOTS = { A: ['teamA', 'logo'], B: ['teamB', 'logo'], NA: ['next', 'logoA'], NB: ['next', 'logoB'] };
for (let i = 0; i < 8; i++) { LOGO_SLOTS['T' + i] = ['arbre', 'l' + i]; if (i < 4) LOGO_SLOTS['S' + i] = ['sponsor', 'l' + i]; }
const getLogo = (S, k) => { const [o, f] = LOGO_SLOTS[k]; return (S[o] && S[o][f]) || ''; };
const setLogo = (S, k, v) => { const [o, f] = LOGO_SLOTS[k]; if (S[o]) S[o][f] = v; };
const LOGO_RE = /^data:image\/(?:png|jpe?g|webp|gif|avif|svg\+xml);base64,[A-Za-z0-9+/]+=*$/;
function safeLogo(d) { return typeof d === 'string' && d.length < 3e6 && LOGO_RE.test(d) ? d : ''; }
function safeHex(h, def) { return /^#[0-9a-f]{6}$/i.test(String(h || '')) ? String(h).toLowerCase() : def; }

/* ---------- calculs ---------- */
const num = v => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };
/* map en cours : { num, name, a, b, pick } */
function curMap(S) { const n = num(S.map.num) || 1; return Object.assign({ num: n }, S.maps[n - 1] || M('', 0, 0, '')); }
/* une map compte dans la série quand elle est finie : 13 rounds (ou plus en prolongation) et pas d'égalité */
const mapDone = m => num(m.a) !== num(m.b) && Math.max(num(m.a), num(m.b)) >= 13;
function seriesScore(S) {
  const f = num(S.series.format) || 3, need = Math.ceil(f / 2); let a = 0, b = 0;
  S.maps.slice(0, f).forEach(m => { if (mapDone(m)) { if (num(m.a) > num(m.b)) a++; else b++; } });
  return { a, b, need, format: f, done: a >= need || b >= need };
}
function mapWinner(S) { const m = curMap(S); return num(m.a) >= num(m.b) ? 'A' : 'B'; }
function seriesWinner(S) { const r = seriesScore(S); return r.a >= r.b ? 'A' : 'B'; }
/* change de map : les stats de la map quittée restent rangées avec elle, celles de la map choisie reviennent (ou zéro) */
function changeMap(S, n) {
  const cur = num(S.map.num) || 1; if (n === cur) return;
  S.maps[cur - 1].ps = snapPlayers(S.players); const ps = S.maps[n - 1] && S.maps[n - 1].ps;
  ['A', 'B'].forEach(k => S.players[k].forEach((p, i) => {
    const o = ps && ps[k] && ps[k][i];
    STAT_F.forEach(f => { if (f === 'adr' || f === 'hs') { if (o && o[f] !== undefined) p[f] = o[f]; else delete p[f]; } else p[f] = o ? num(o[f]) : 0; });
    if (o && o.agent) p.agent = o.agent;
  }));
  S.map.num = n; S.mvp = 'auto';
}
/* score lu par l'overlay de jeu (p : voir status() dans auto.js), reporté dans la map en cours. Renvoie 'ok' s'il a changé quelque chose,
   'finie' si la map en cours a déjà un score final et qu'aucune map n'attend. Une map finie laisse la place à la suivante quand le compteur repart de zéro */
function jeuScore(S, p) {
  const a = num(p.score.A), b = num(p.score.B), f = num(S.series.format) || 3, n = num(S.map.num) || 1; let m = S.maps[n - 1], out = '';
  if (mapDone(m) && (num(m.a) !== a || num(m.b) !== b) && a + b < num(m.a) + num(m.b)) {
    const nx = S.maps[n]; if (a + b > 12 || n >= f || seriesScore(S).done || num(nx.a) + num(nx.b)) return 'finie';
    changeMap(S, n + 1); m = nx; out = 'ok';
  }
  const put = (k, v) => { if (String(m[k]) !== String(v)) { m[k] = v; out = 'ok'; } };
  put('a', a); put('b', b);
  if (a + b === 12) { put('h1a', a); put('h1b', b); }
  if (p.atk === 'A' || p.atk === 'B') put('atk', p.atk);
  const [x, y] = p.pist || [];
  if (x && (a + b < 13 || y)) { put('pa', (x === 'A') + (y === 'A')); put('pb', (x === 'B') + (y === 'B')); }
  return out;
}
/* K/D/A lus dans le tableau (Tab), reportés dans les stats des joueurs. Vrai si quelque chose a changé */
function jeuKda(S, kda) {
  let out = false; ['A', 'B'].forEach(k => S.players[k].forEach((p, i) => { const v = kda && kda[k] && kda[k][i]; if (!Array.isArray(v)) return; ['k', 'd', 'a'].forEach((f, j) => { const n = Math.min(99, num(v[j])); if (num(p[f]) !== n) { p[f] = n; out = true; } }); }));
  return out;
}
const sponsors = S => [0, 1, 2, 3].map(i => S.sponsor['l' + i]).filter(Boolean);
/* arbre du tournoi : une liste par tour, du premier à la finale. Chaque match : { i: rang dans arbre.s, t: [les deux équipes], s: [scores], w: 0, 1 ou -1 } ;
   une équipe { name, logo, i } ou null tant qu'elle n'est pas connue. Le vainqueur (score le plus haut) avance tout seul */
function arbreTours(S) {
  const a = S.arbre; let cur = Array.from({ length: a.size }, (_, i) => a['n' + i] ? { name: a['n' + i], logo: a['l' + i], i } : null), i = 0; const out = [];
  while (cur.length > 1) {
    const m = []; for (let j = 0; j < cur.length; j += 2, i++) { const s = a.s[i], w = s[0] === '' || s[1] === '' || s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1; m.push({ i, t: [cur[j], cur[j + 1]], s, w }); }
    out.push(m); cur = m.map(x => x.w < 0 ? null : x.t[x.w]);
  }
  return out;
}
/* cadres des webcams selon le nombre de casters : [x, y, largeur, hauteur], à reprendre tels quels dans OBS */
const CAMS_DE = { 1: [[480, 312, 960, 540]], 2: [[120, 332, 800, 450], [1000, 332, 800, 450]], 3: [[80, 372, 560, 315], [680, 372, 560, 315], [1280, 372, 560, 315]] };
const camsOf = S => CAMS_DE[S.casters.length];
/* veto de map (format Valorant) : 7 étapes ; t = équipe (A/B, selon qui commence) ou D pour la decider */
function vetoSteps(S) {
  const f = num(S.series.format) || 3, o = S.veto.first === 'B' ? ['B', 'A'] : ['A', 'B'];
  const acts = f === 1 ? ['ban', 'ban', 'ban', 'ban', 'ban', 'ban'] : f === 5 ? ['ban', 'ban', 'pick', 'pick', 'pick', 'pick'] : ['ban', 'ban', 'pick', 'pick', 'ban', 'ban'];
  return acts.map((act, i) => ({ t: o[i % 2], act, map: S.veto.maps[i] })).concat([{ t: 'D', act: 'decider', map: S.veto.maps[6] }]);
}
/* maps jouées d'après le veto : les picks dans l'ordre, puis la decider */
function vetoToSeries(S) {
  const st = vetoSteps(S), picks = st.filter(x => x.act === 'pick' || x.act === 'decider');
  return picks.map(x => ({ name: x.map, pick: x.act === 'decider' ? 'D' : x.t }));
}
/* compte à rebours « mm:ss » (ou « h:mm:ss ») ; '' quand l'heure est passée */
function countdown(at, now) {
  const ms = num(at) - (now || Date.now()); if (!at || ms <= 0) return '';
  const t = Math.ceil(ms / 1000), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60, p = n => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
}
/* manches par mi-temps, si la mi-temps est saisie ; au-delà de 24 manches, ce qui dépasse 12–12 est la prolongation */
function mapHalves(m) {
  if (m.h1a === '' || m.h1b === '' || m.h1a == null || m.h1b == null) return null;
  const a = num(m.a), b = num(m.b), ot = a + b > 24, ra = ot ? 12 : a, rb = ot ? 12 : b;
  return { h1: [num(m.h1a), num(m.h1b)], h2: [Math.max(0, ra - num(m.h1a)), Math.max(0, rb - num(m.h1b))], ot: ot ? [a - 12, b - 12] : null };
}
/* date du match suivant (AAAA-MM-JJ) en anglais : « Sunday 21 December » */
function fmtDate(d, lang) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); if (!m) return '';
  const t = new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  return lang === 'fr' ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}
/* stats d'équipe et meilleurs joueurs, calculés depuis les joueurs */
function teamTotals(S, k) {
  const ps = S.players[k], sum = f => ps.reduce((t, p) => t + num(p[f]), 0);
  return { acs: Math.round(sum('acs') / ps.length), k: sum('k'), d: sum('d'), a: sum('a'), fb: sum('fb'), pl: sum('pl'), df: sum('df') };
}
function leader(S, f, P) {
  P = P || S.players; let best = null;
  ['A', 'B'].forEach(k => P[k].forEach((p, i) => { if (!best || num(p[f]) > num(best.p[f])) best = { k, i, p }; }));
  return best;
}
function teamOf(S, k) { return k === 'A' ? S.teamA : S.teamB; }
/* stats d'une map rangées avec elle (map.ps), pour les retrouver et faire les totaux de la série */
const STAT_F = ['k', 'd', 'a', 'acs', 'fb', 'pl', 'df', 'adr', 'hs'];
function snapPlayers(P) { return { A: P.A.map(p => Object.assign({}, p)), B: P.B.map(p => Object.assign({}, p)) }; }
/* joueurs de la série : kills, morts, assists, first bloods, plants et defuses additionnés ; ACS, ADR et headshots pondérés par les rounds joués */
function seriesPlayers(S) {
  const f = num(S.series.format) || 3, cur = num(S.map.num) || 1, sets = [];
  S.maps.slice(0, f).forEach((m, i) => {
    const P = i === cur - 1 ? S.players : m.ps; if (!P || !P.A) return;
    if (i !== cur - 1 && !mapDone(m)) return;
    sets.push({ P, r: Math.max(1, num(m.a) + num(m.b)) });
  });
  const out = { A: [], B: [] };
  ['A', 'B'].forEach(k => S.players[k].forEach((base, i) => {
    const o = { name: base.name, agent: base.agent, maps: 0 }, w = { acs: 0, adr: 0, hs: 0 }, wr = { acs: 0, adr: 0, hs: 0 };
    ['k', 'd', 'a', 'fb', 'pl', 'df'].forEach(x => { o[x] = 0; });
    sets.forEach(({ P, r }) => {
      const p = P[k] && P[k][i]; if (!p) return; o.maps++;
      ['k', 'd', 'a', 'fb', 'pl', 'df'].forEach(x => { o[x] += num(p[x]); });
      ['acs', 'adr', 'hs'].forEach(x => { if (p[x] !== undefined && p[x] !== '') { w[x] += num(p[x]) * r; wr[x] += r; } });
    });
    o.acs = wr.acs ? Math.round(w.acs / wr.acs) : 0;
    if (wr.adr) o.adr = Math.round(w.adr / wr.adr);
    if (wr.hs) o.hs = Math.round(w.hs / wr.hs);
    out[k].push(o);
  }));
  return out;
}
/* joueurs à utiliser pour le MVP et les meilleurs joueurs : la map en cours, ou toute la série */
const statScope = S => S.brand.scope === 'series' ? 'series' : 'map';
const statSet = S => statScope(S) === 'series' ? seriesPlayers(S) : S.players;
function mvpRef(S, P) {
  P = P || statSet(S);
  if (S.mvp && S.mvp !== 'auto' && /^[AB][0-4]$/.test(S.mvp)) return { k: S.mvp[0], i: +S.mvp[1] };
  const k = statScope(S) === 'series' ? seriesWinner(S) : mapWinner(S); let best = 0;
  P[k].forEach((p, i) => { if (num(p.acs) > num(P[k][best].acs)) best = i; });
  return { k, i: best };
}

/* ---------- valorant-api.com ---------- */
const VAPI = { agents: null, maps: null };
const VAPI_TTL = 3 * 24 * 3600 * 1000;
function vapiCached(key, stale) { try { const c = JSON.parse(localStorage.getItem(key)); if (c && c.data && (stale || Date.now() - c.at < VAPI_TTL)) return c.data; } catch (e) {} return null; }
/* cache de 3 jours ; si valorant-api ne répond pas, on garde l'ancienne liste, même périmée */
async function vapiFetch(key, url, map) {
  const c = vapiCached(key); if (c) return c;
  try {
    const r = await fetch(url); if (!r.ok) throw new Error(r.status); const j = await r.json(); const data = map(j.data || []);
    if (!Object.keys(data).length) throw new Error('vide');
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), data })); } catch (e) {}
    return data;
  } catch (e) { const old = vapiCached(key, true); if (old) return old; throw e; }
}
const normName = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
async function vapiLoad() {
  const jobs = [];
  if (!VAPI.agents) jobs.push(vapiFetch('prizm.vapi.agents2', 'https://valorant-api.com/v1/agents?isPlayableCharacter=true', d => {
    const o = {}; d.forEach(a => { o[normName(a.displayName)] = { name: a.displayName, portrait: a.fullPortrait || a.fullPortraitV2 || a.displayIcon, icon: a.displayIcon, colors: a.backgroundGradientColors || [],
      /* C, Q, E, X */ ab: ['Grenade', 'Ability1', 'Ability2', 'Ultimate'].map(k => ((a.abilities || []).find(x => x.slot === k) || {}).displayIcon || '') }; }); return o;
  }).then(x => { VAPI.agents = x; }).catch(() => {}));
  if (!VAPI.maps) jobs.push(vapiFetch('prizm.vapi.maps', 'https://valorant-api.com/v1/maps', d => {
    const o = {}; d.forEach(m => { if (m.tacticalDescription) o[normName(m.displayName)] = { name: m.displayName, splash: m.splash, tall: m.listViewIconTall, wide: m.listViewIcon }; }); return o;
  }).then(x => { VAPI.maps = x; }).catch(() => {}));
  await Promise.all(jobs);
  return VAPI;
}
/* silhouettes blanches des armes, dans assets/armes/ (viennent de valorant-api) */
const ARMES = 'ares bandit bucky bulldog classic frenzy ghost guardian judge marshal melee odin operator outlaw phantom sheriff shorty spectre stinger vandal warden'.split(' ');
/* copies légères des portraits dans assets/agents/ (outils/agents/agents.py), même cadrage que ceux de valorant-api. Un agent absent de la liste vient de valorant-api */
const AGENTS_LOCAL = new Set('astra breach brimstone chamber clove cypher deadlock fade gekko harbor hush iso jett kayo killjoy miks neon omen phoenix raze reyna sage skye sova tejo veto viper vyse waylay yoru'.split(' '));
const agentInfo = n => (VAPI.agents && VAPI.agents[normName(n)]) || null;
const portraitOf = name => { const n = normName(name), a = agentInfo(name); return AGENTS_LOCAL.has(n) ? `assets/agents/${n}.webp` : a && a.portrait; };
/* copies légères des maps dans assets/maps/ (outils/maps/maps.py) : 200 Ko au lieu de 2 à 7 Mo. Une map absente de la liste vient de valorant-api */
const MAPS_LOCAL = new Set('abyss ascent bind breeze corrode fracture haven icebox lotus pearl split summit sunset'.split(' '));
/* image d'origine d'une copie locale qui manque */
const origine = url => { const m = /^assets\/(maps|agents)\/(.+)\.webp$/.exec(url), i = m && (m[1] === 'maps' ? mapInfo(m[2]) : agentInfo(m[2])); return i ? i.splash || i.portrait : ''; };
const mapInfo = n => (VAPI.maps && VAPI.maps[normName(n)]) || null;

/* ---------- écrans : nom et touche, dans l'ordre de la régie ---------- */
const SCREEN_KEYS = [['none', 'Retour au jeu', '0'], ['pause', 'Pause', 'T'], ['soon', 'Attente', 'A'], ['casters', 'Casters', 'C'], ['veto', 'Veto', 'V'], ['intro', 'Présentation', 'P'], ['rosters', 'Compositions', 'L'],
  ['winner', 'Vainqueur map', '1'], ['teamstats', 'Stats équipes', '2'], ['scoreboard', 'Scoreboard', '3'], ['mvp', 'MVP', '4'], ['leaders', 'Meilleurs joueurs', '5'], ['maps', 'Résumé série', '6'], ['series', 'Vainqueur série', '7'], ['next', 'Match suivant', '8'], ['arbre', 'Arbre du tournoi', '9']];
/* touche → écran, ou 'replay' ; chiffres par position de touche (AZERTY : pas besoin de Maj), lettres par caractère */
function screenKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const d = (e.code.match(/^(?:Digit|Numpad)(\d)$/) || [])[1], k = d !== undefined ? d : String(e.key).toUpperCase(), s = SCREEN_KEYS.find(x => x[2] === k);
  return s ? s[0] : k === 'R' ? 'replay' : null;
}

/* ---------- utilitaires ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- liaison à distance (Supabase Realtime, canal broadcast, aucune table) ---------- */
const LINK_URL = 'https://lfaphwgadrbthroaynsq.supabase.co';
const LINK_DASH = 'https://supabase.com/dashboard/project/lfaphwgadrbthroaynsq';
const LINK_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxmYXBod2dhZHJidGhyb2F5bnNxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMjI1NTgsImV4cCI6MjExMTg5ODU1OH0.XbK0o2m3PxqF2OB250CbqHupvOpztsoyrkHcbDVKygA';
const ROOM_KEY = 'prizm.room';
function newRoom() { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; crypto.getRandomValues(new Uint8Array(6)).forEach(x => s += a[x % a.length]); return s; }
function cleanRoom(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); }
function logoId(d) { if (!d) return ''; let h = 5381; for (let i = 0; i < d.length; i += 7) h = ((h << 5) + h + d.charCodeAt(i)) | 0; return d.length.toString(36) + '-' + (h >>> 0).toString(36); }
/* l'état part sans les logos (envoyés à part, une seule fois) */
function packState(S) {
  const st = JSON.parse(JSON.stringify(S)), logos = {};
  Object.keys(LOGO_SLOTS).forEach(k => { logos[k] = logoId(getLogo(S, k)); setLogo(st, k, ''); });
  return { state: st, logos, ts: S.ts || 0, now: Date.now() };
}
/* remet les logos dans un état reçu : depuis le cache, sinon garde l'ancien en attendant ; renvoie true s'il en manque */
function unpackLogos(st, logos, cache, cur) {
  let need = false;
  Object.keys(LOGO_SLOTS).forEach(k => {
    const id = logos && logos[k];
    if (!id) setLogo(st, k, '');
    else if (cache[id]) setLogo(st, k, cache[id]);
    else { need = true; setLogo(st, k, getLogo(cur, k)); }
  });
  return need;
}
/* envoie les logos (réduits) puis l'état ; sent : ids déjà envoyés (sauf force) */
async function sendPack(LNK, S, sent, force) {
  for (const k of Object.keys(LOGO_SLOTS)) {
    const d = getLogo(S, k); if (!d) continue; const id = logoId(d);
    if (!force && sent.has(id)) continue; sent.add(id);
    const data = safeLogo(await shrinkLogo(d)); if (data) LNK.send('logo', { id, data });
  }
  LNK.send('state', packState(S));
}
/* réduit un logo trop lourd pour le réseau (~250 Ko max par message) ; max : longueur gardée, px : plus grand côté */
function shrinkLogo(d, max = 170000, size = 320) {
  return new Promise(res => {
    if (!d || d.length < max) return res(d);
    const img = new Image();
    img.onload = () => {
      let px = size;
      const go = () => {
        const sc = Math.min(1, px / Math.max(img.width, img.height)); const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * sc)); c.height = Math.max(1, Math.round(img.height * sc)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        let out = c.toDataURL('image/webp', .9); if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/png');
        if (out.length > max && px > 90) { px -= 40; return go(); } res(out);
      }; go();
    };
    img.onerror = () => res(''); img.src = d;
  });
}
/* ---------- équipes enregistrées : les mêmes sur tous les appareils de la salle ----------
   Chaque équipe porte sa date ; une équipe supprimée laisse son nom et la date. À la connexion, les pages comparent leurs dates et s'envoient ce qui manque : la plus récente gagne.
   L'overlay garde aussi la liste : un appareil la retrouve même si aucune autre régie n'est ouverte. Une équipe par message (256 Ko max). */
const EQ_KEY = 'prizm.equipes.v1', EQ_SUP = 'prizm.equipes.sup.v1';
const eqNom = n => String(n || '').slice(0, 40).trim().toLowerCase();
const eqDate = v => Math.max(1, Math.min(num(v), Date.now() + 864e5));
const cleanEq = t => t && typeof t === 'object' && String(t.name || '').trim() ? { name: String(t.name).slice(0, 40), tag: String(t.tag || '').slice(0, 6), logo: safeLogo(t.logo), color: safeHex(t.color, '#3fa2ff'), at: eqDate(t.at),
  players: Array.from({ length: 5 }, (_, i) => { const p = (Array.isArray(t.players) && t.players[i]) || {}; return { name: String(p.name || '').slice(0, 24), agent: String(p.agent || '').slice(0, 24) }; }) } : null;
const Equipes = {
  lire() {
    let l = [], x = []; try { l = (JSON.parse(localStorage.getItem(EQ_KEY)) || []).map(cleanEq).filter(Boolean); } catch (e) {} try { x = JSON.parse(localStorage.getItem(EQ_SUP)) || []; } catch (e) {}
    return { l, x: new Map((Array.isArray(x) ? x : []).filter(Array.isArray).map(([k, at]) => [eqNom(k), eqDate(at)])) };
  },
  ecrire({ l, x }) {
    l.sort((a, b) => a.name.localeCompare(b.name));
    try { localStorage.setItem(EQ_KEY, JSON.stringify(l)); localStorage.setItem(EQ_SUP, JSON.stringify([...x].sort((a, b) => b[1] - a[1]).slice(0, 200))); return true; } catch (e) { return false; }
  },
  dates(E) { const m = new Map(E.x); E.l.forEach(q => m.set(eqNom(q.name), Math.max(q.at, m.get(eqNom(q.name)) || 0))); return m; },
  /* q : équipe à garder ; sinon k : nom de l'équipe à supprimer. Sans date : maintenant */
  poser(q, k, at) {
    const E = this.lire(); k = q ? eqNom(q.name) : k; const vu = this.dates(E).get(k) || 0; at = at || Math.max(Date.now(), vu + 1); if (!k || at <= vu) return null;
    E.l = E.l.filter(t => eqNom(t.name) !== k); if (q) { E.l.push({ ...q, at }); E.x.delete(k); } else E.x.set(k, at); return this.ecrire(E);
  }
};
function eqEchange(send, change) {
  const file = new Set(); let t = null;
  const prevoir = (k, d) => { file.add(k); if (!t) t = setTimeout(suite, d); };
  async function suite() {
    const k = file.values().next().value; if (k !== undefined) {
      file.delete(k); const E = Equipes.lire(), q = E.l.find(x => eqNom(x.name) === k);
      if (q) { const logo = q.logo.length > 150000 ? await shrinkLogo(q.logo, 90000) : q.logo; send('eq', { q: { ...q, logo } }); } else if (E.x.has(k)) send('eq', { x: k, at: E.x.get(k) });
    }
    t = file.size ? setTimeout(suite, 80) : null;
  }
  const moi = {
    bonjour(rep) { send('eqs', { l: [...Equipes.dates(Equipes.lire())], rep: rep ? 1 : 0 }); },
    /* dates d'une autre page : on envoie ce qu'elle n'a pas (un délai au hasard : une seule page répond), et nos dates si c'est elle qui en a plus */
    onEqs(p) {
      if (!p || !Array.isArray(p.l)) return; const a = Equipes.dates(Equipes.lire()), b = new Map(p.l.slice(0, 400).filter(Array.isArray).map(([k, at]) => [eqNom(k), num(at)]));
      a.forEach((at, k) => { if (at > (b.get(k) || 0)) prevoir(k, 100 + Math.random() * 500); });
      if (!p.rep && [...b].some(([k, at]) => at > (a.get(k) || 0))) moi.bonjour(true);
    },
    onEq(p) {
      if (!p) return; const q = p.q ? cleanEq(p.q) : null, k = q ? eqNom(q.name) : eqNom(p.x), at = eqDate(q ? q.at : p.at); if (!k || !q && p.q) return;
      const E = Equipes.lire(), vu = Equipes.dates(E).get(k) || 0; if (at >= vu) file.delete(k); if (at <= vu) return;
      if (q && (q.logo.length > 200000 || E.l.length >= 100 || JSON.stringify(E.l).length + q.logo.length > 3.5e6)) return;   // la mémoire du navigateur sert aussi au match
      if (Equipes.poser(q, k, at)) change();
    },
    dire(k) { prevoir(k, 0); }
  };
  return moi;
}
/* limites du plan gratuit Supabase Realtime (pour tout le projet, pas seulement cette salle) */
const LINK_LIMITS = { size: 256 * 1024, rate: 100, conns: 200, month: 2e6 };
/* traduit une erreur de Supabase en phrase claire */
function linkErrText(e) {
  const m = String((e && (e.message || e.reason)) || e || '');
  if (!m) return '';
  if (/too_many_connections|ConnectionRateLimit|connections? limit/i.test(m)) return 'Trop de connexions en même temps sur le projet Supabase (limite gratuite : 200). Ferme les onglets régie ou overlay en trop';
  if (/too_many_joins|ChannelRateLimit|JoinRateLimit/i.test(m)) return 'Trop d\u2019ouvertures de salle en peu de temps (limite : 100 par seconde). Attends quelques secondes';
  if (/tenant_events|too many (messages|events)|MessagePerSecond|rate.?limit/i.test(m)) return 'Trop de messages par seconde sur le projet Supabase (limite gratuite : 100 par seconde). Les modifications reprendront d\u2019elles-mêmes';
  if (/too_many_channels/i.test(m)) return 'Trop de salles ouvertes en même temps sur cet appareil';
  if (/too.?large|payload_size|PayloadTooLarge/i.test(m)) return 'Message trop lourd pour Supabase (limite : 256 Ko par message)';
  if (/paused|\b540\b|unavailable/i.test(m)) return 'Le projet Supabase semble en pause : réactive-le dans le tableau de bord Supabase (voir le README)';
  if (m === 'refused') return 'Supabase a refusé un message : souvent trop de messages par seconde ou un message trop lourd';
  return 'Erreur de Supabase : ' + m.slice(0, 160);
}
/* le serveur Supabase répond-il ? (un projet gratuit inactif est mis en pause) */
async function linkHealth() {
  const t0 = performance.now();
  try {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(LINK_URL + '/auth/v1/health', { headers: { apikey: LINK_KEY }, signal: ctl.signal, cache: 'no-store' });
    clearTimeout(to);
    return { ok: r.ok, code: r.status, ms: Math.round(performance.now() - t0), paused: r.status === 540 || r.status === 503 };
  } catch (e) { return { ok: false, code: 0, ms: 0, paused: false, down: true }; }
}
function byteSize(o) { try { return new TextEncoder().encode(JSON.stringify(o)).length; } catch (e) { return 0; } }
function PrizmLink(role, room, h) {
  const me = Math.random().toString(36).slice(2, 10); let ch = null, ok = false;
  /* compteurs pour la vérification : messages envoyés, pic par seconde, plus gros message, erreurs */
  const stats = { sent: 0, bytes: 0, peak: 0, times: [], big: {}, blocked: 0, fails: 0, err: '', errAt: 0, peers: { overlay: 0, control: 0 }, since: Date.now() };
  const fail = (e) => { const t = linkErrText(e); if (!t) return; stats.err = t; stats.errAt = Date.now(); h.onError && h.onError(t); };
  if (!window.supabase || !room) { setTimeout(() => h.onStatus && h.onStatus('off')); return { send() {}, get ok() { return false; }, me, stats, ping: async () => [] }; }
  const client = window.supabase.createClient(LINK_URL, LINK_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  ch = client.channel('prizmpost:' + room, { config: { broadcast: { self: false }, presence: { key: role + ':' + me } } });
  const on = (ev, fn) => ch.on('broadcast', { event: ev }, ({ payload }) => { if (payload && payload.from !== me) fn(payload); });
  on('state', p => h.onState && h.onState(p)); on('logo', p => h.onLogo && h.onLogo(p)); on('hello', p => h.onHello && h.onHello(p)); on('obs', p => h.onObs && h.onObs(p)); on('jeu', p => h.onJeu && h.onJeu(p)); on('pret', p => h.onPret && h.onPret(p)); on('eqs', p => h.onEqs && h.onEqs(p)); on('eq', p => h.onEq && h.onEq(p));
  /* test de la liaison : chaque page répond toute seule à un ping */
  const pongs = {};
  on('ping', p => { if (p && p.id) send('pong', { id: p.id, to: p.from }); });
  on('pong', p => { if (p && p.to === me && pongs[p.id]) pongs[p.id](p); });
  ch.on('presence', { event: 'sync' }, () => { const r = { overlay: 0, control: 0 }; Object.keys(ch.presenceState()).forEach(k => { const x = k.split(':')[0]; if (x in r) r[x]++; }); stats.peers = r; h.onPeers && h.onPeers(r); });
  ch.subscribe(async (s, e) => {
    ok = s === 'SUBSCRIBED';
    h.onStatus && h.onStatus(ok ? 'on' : (s === 'CLOSED' || s === 'TIMED_OUT' || s === 'CHANNEL_ERROR') ? 'err' : 'wait');
    if (s === 'CHANNEL_ERROR' && e) fail(e);
    if (ok) { try { await ch.track({ role, at: Date.now() }); } catch (e) {} h.onReady && h.onReady(); }
  });
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ok) h.onReady && h.onReady(); });
  function send(ev, p) {
    if (!ok) return;
    const msg = { type: 'broadcast', event: ev, payload: Object.assign({ from: me, role }, p) };
    const size = byteSize(msg);
    if (size > LINK_LIMITS.size) { stats.blocked++; fail('payload too large'); return; }
    const now = Date.now(); stats.sent++; stats.bytes += size; stats.big[ev] = Math.max(stats.big[ev] || 0, size);
    stats.times.push(now); while (stats.times.length && stats.times[0] < now - 1000) stats.times.shift();
    stats.peak = Math.max(stats.peak, stats.times.length);
    try { Promise.resolve(ch.send(msg)).then(r => { if (r === 'error' || r === 'timed out') { stats.fails++; if (r === 'error') fail('refused'); } }, e => { stats.fails++; fail(e); }); } catch (e) { stats.fails++; fail(e); }
  }
  /* envoie un ping et récolte les réponses pendant `wait` ms : [{ role, ms }] */
  function ping(wait) {
    return new Promise(res => {
      const id = Math.random().toString(36).slice(2, 10), t0 = performance.now(), got = [];
      pongs[id] = p => got.push({ role: p.role, ms: Math.round(performance.now() - t0) });
      send('ping', { id });
      setTimeout(() => { delete pongs[id]; res(got); }, wait || 2000);
    });
  }
  return { send, get ok() { return ok; }, me, stats, ping };
}

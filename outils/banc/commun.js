/* Banc d'essai de la lecture de game : outils communs.
   Rien ici ne modifie le code de production : lecture.js tourne tel quel dans son Worker (Chromium), Suivi() est pris tel quel dans auto.js. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const RACINE = process.env.RACINE || path.join(__dirname, '..', '..'), CACHE = path.join(os.tmpdir(), 'prizm-banc');
fs.mkdirSync(CACHE, { recursive: true });
const TYPES = { '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.html': 'text/html', '.json': 'application/json' };

/* agents et icônes de valorant-api, gardés dans le dossier temporaire */
async function agents() {
  const f = path.join(CACHE, 'agents.json'); let L;
  if (fs.existsSync(f)) L = JSON.parse(fs.readFileSync(f)); else {
    const r = await (await fetch('https://valorant-api.com/v1/agents?isPlayableCharacter=true')).json(); L = r.data.map(a => ({ name: a.displayName, url: a.displayIcon }));
    for (const a of L) fs.writeFileSync(path.join(CACHE, a.name.replace(/\W/g, '') + '.png'), Buffer.from(await (await fetch(a.url)).arrayBuffer())); fs.writeFileSync(f, JSON.stringify(L));
  }
  return L.map(a => ({ name: a.name, fichier: a.name.replace(/\W/g, '') + '.png' }));
}
/* serveur : le dépôt, les icônes, et le Worker à horloge simulée (le temps est celui de la vidéo, pas celui du PC) */
function serveur(images) {
  const HORLOGE = `let T = 0; const vrai = performance.now.bind(performance); self.__vrai = vrai; Object.defineProperty(performance, 'now', { value: () => T });
    addEventListener('message', e => { if (e.data && e.data.t !== undefined) T = e.data.t; }); importScripts('/lecture.js');`;
  return new Promise(ok => { const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]); const rend = (b, t) => { r.writeHead(200, { 'content-type': t, 'cache-control': 'no-store' }); r.end(b); };
    if (u === '/banc-worker.js') return rend(HORLOGE, 'text/javascript');
    if (u === '/vide.html') return rend('<!doctype html><meta charset="utf-8">', 'text/html');
    if (u.startsWith('/img/')) { const b = images && images(u.slice(5)); return b ? rend(b, 'image/jpeg') : (r.writeHead(404), r.end()); }
    const f = u.startsWith('/icone/') ? path.join(CACHE, path.basename(u)) : path.join(RACINE, path.normalize(u)); if (!f.startsWith(CACHE) && !f.startsWith(RACINE)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => e ? (r.writeHead(404), r.end()) : rend(b, TYPES[path.extname(f)] || 'application/octet-stream'));
  }).listen(0, '127.0.0.1', () => ok({ s, base: `http://127.0.0.1:${s.address().port}/` })); });
}
/* la fonction Suivi d'auto.js, sans la partie affichage */
function suivi() { const t = fs.readFileSync(path.join(RACINE, 'auto.js'), 'utf8'), i = t.indexOf('/* ---------- 2. liaison'); if (i < 0) throw Error('auto.js a changé : repère « 2. liaison » introuvable'); return new Function(t.slice(0, i) + ';return Suivi')(); }
/* la page qui parle au Worker : lit(image) → { lu, bas, tab, hist, sx, ms } */
async function lecteur(nav, base, liste) {
  const p = await (await nav.newContext()).newPage(); await p.goto(base + 'vide.html');
  await p.evaluate(async L => {
    const w = window.w = new Worker('/banc-worker.js'); window.erreurs = []; w.onerror = e => erreurs.push(e.message);
    const net = v => v instanceof Float32Array ? Array.from(v, x => Math.round(x * 1e4) / 1e4) : Array.isArray(v) ? v.map(net) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, net(x)])) : v;
    window.lit = async (url, t) => { const b = await createImageBitmap(await (await fetch(url)).blob()); return new Promise(ok => { const t0 = performance.now(); w.onmessage = e => { if (e.data.lu) ok({ ...net(e.data), ms: performance.now() - t0 }); }; w.postMessage({ image: b, t }, [b]); }); };
    const ARMES = (await (await fetch('/core.js')).text()).match(/const ARMES = (\[[^\]]*\])/); w.postMessage({ start: { port: 0, icons: L.map(a => ({ name: a.name, icon: '/icone/' + a.fichier })), armes: ARMES ? eval(ARMES[1]) : [] } });
  }, liste); return p;
}
const q = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1 < 0 ? 0 : Math.ceil(p * s.length) - 1)]; };
/* ce qui déclenche une relecture immédiate dans ce lecture.js : la fonction Lecture.signe, ou null si cette version n'en a pas */
function signe() { const m = fs.readFileSync(path.join(RACINE, 'lecture.js'), 'utf8').match(/\nLecture\.signe = (.*);\n/); return m ? new Function('return ' + m[1])() : null; }
module.exports = { RACINE, CACHE, agents, serveur, suivi, signe, lecteur, q };

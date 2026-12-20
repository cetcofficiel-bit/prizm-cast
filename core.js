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

const DEFAULT_STATE = {
  ts: 0,
  screen: 'none',          // none | winner | series | scoreboard | mvp
  replay: 0,
  brand: { event: 'PRIZM CUP', stage: 'SEMI-FINALS', tagline: 'BREAK THE LIGHT' },
  teamA: { name: 'NOVA ESPORTS', tag: 'NOVA', logo: '' },
  teamB: { name: 'KAIROS GAMING', tag: 'KRS', logo: '' },
  series: { format: 3, a: 1, b: 0 },
  map: { num: 1, name: 'Summit', a: 13, b: 9 },
  mvp: 'auto',             // auto | A0..A4 | B0..B4
  players: {
    A: [P('Vexo','Chamber',27,14,4,339,6,1,0), P('Lumen','Sage',17,15,9,206,2,3,1), P('Kaze','Omen',13,17,8,173,1,2,0), P('Ishi','Neon',12,12,5,154,3,0,1), P('Rook','Cypher',13,12,6,150,1,4,0)],
    B: [P('Drift','Jett',16,15,3,225,4,0,1), P('Holt','Cypher',19,15,4,220,2,1,2), P('Mara','Fade',16,17,7,202,1,0,0), P('Sable','Yoru',10,18,2,143,2,2,0), P('Quill','Omen',9,17,6,120,0,1,0)]
  }
};

function prizmLoad() {
  try { const s = JSON.parse(localStorage.getItem(PRIZM_KEY)); if (s && s.teamA) return prizmMerge(s); } catch (e) {}
  return structuredClone(DEFAULT_STATE);
}
function prizmMerge(s) {
  const d = structuredClone(DEFAULT_STATE);
  const out = Object.assign(d, s);
  ['brand', 'teamA', 'teamB', 'series', 'map'].forEach(k => { out[k] = Object.assign(structuredClone(DEFAULT_STATE[k]), s[k] || {}); });
  out.players = { A: fixRoster(s.players && s.players.A, 'A'), B: fixRoster(s.players && s.players.B, 'B') };
  return out;
}
function fixRoster(r, k) {
  const base = DEFAULT_STATE.players[k];
  return base.map((p, i) => Object.assign({}, p, (r && r[i]) || {}));
}
function prizmSave(S) { try { localStorage.setItem(PRIZM_KEY, JSON.stringify(S)); } catch (e) {} }

/* ---------- calculs ---------- */
const num = v => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };
function mapWinner(S) { return num(S.map.a) >= num(S.map.b) ? 'A' : 'B'; }
function seriesWinner(S) { return num(S.series.a) >= num(S.series.b) ? 'A' : 'B'; }
function teamOf(S, k) { return k === 'A' ? S.teamA : S.teamB; }
function mvpRef(S) {
  if (S.mvp && S.mvp !== 'auto' && /^[AB][0-4]$/.test(S.mvp)) return { k: S.mvp[0], i: +S.mvp[1] };
  const k = mapWinner(S); let best = 0;
  S.players[k].forEach((p, i) => { if (num(p.acs) > num(S.players[k][best].acs)) best = i; });
  return { k, i: best };
}

/* ---------- valorant-api.com ---------- */
const VAPI = { agents: null, maps: null };
const VAPI_TTL = 3 * 24 * 3600 * 1000;
function vapiCached(key) { try { const c = JSON.parse(localStorage.getItem(key)); if (c && Date.now() - c.at < VAPI_TTL) return c.data; } catch (e) {} return null; }
async function vapiFetch(key, url, map) {
  const c = vapiCached(key); if (c) return c;
  const r = await fetch(url); const j = await r.json(); const data = map(j.data || []);
  try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), data })); } catch (e) {}
  return data;
}
const normName = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
async function vapiLoad() {
  const jobs = [];
  if (!VAPI.agents) jobs.push(vapiFetch('prizm.vapi.agents', 'https://valorant-api.com/v1/agents?isPlayableCharacter=true', d => {
    const o = {}; d.forEach(a => { o[normName(a.displayName)] = { name: a.displayName, portrait: a.fullPortrait || a.fullPortraitV2 || a.displayIcon, icon: a.displayIcon, colors: a.backgroundGradientColors || [] }; }); return o;
  }).then(x => { VAPI.agents = x; }).catch(() => {}));
  if (!VAPI.maps) jobs.push(vapiFetch('prizm.vapi.maps', 'https://valorant-api.com/v1/maps', d => {
    const o = {}; d.forEach(m => { if (m.tacticalDescription) o[normName(m.displayName)] = { name: m.displayName, splash: m.splash, tall: m.listViewIconTall, wide: m.listViewIcon }; }); return o;
  }).then(x => { VAPI.maps = x; }).catch(() => {}));
  await Promise.all(jobs);
  return VAPI;
}
const agentInfo = n => (VAPI.agents && VAPI.agents[normName(n)]) || null;
const mapInfo = n => (VAPI.maps && VAPI.maps[normName(n)]) || null;

/* ---------- utilitaires ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- liaison à distance (Supabase Realtime, canal broadcast, aucune table) ---------- */
const LINK_URL = 'https://lfaphwgadrbthroaynsq.supabase.co';
const LINK_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxmYXBod2dhZHJidGhyb2F5bnNxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMjI1NTgsImV4cCI6MjExMTg5ODU1OH0.XbK0o2m3PxqF2OB250CbqHupvOpztsoyrkHcbDVKygA';
const ROOM_KEY = 'prizm.room';
function newRoom() { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; crypto.getRandomValues(new Uint8Array(6)).forEach(x => s += a[x % a.length]); return s; }
function cleanRoom(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); }
function logoId(d) { if (!d) return ''; let h = 5381; for (let i = 0; i < d.length; i += 7) h = ((h << 5) + h + d.charCodeAt(i)) | 0; return d.length.toString(36) + '-' + (h >>> 0).toString(36); }
/* l'état part sans les logos (envoyés à part, une seule fois) */
function packState(S) { const st = JSON.parse(JSON.stringify(S)); const logos = { A: logoId(S.teamA.logo), B: logoId(S.teamB.logo) }; st.teamA.logo = ''; st.teamB.logo = ''; return { state: st, logos, ts: S.ts || 0 }; }
/* réduit un logo trop lourd pour le réseau (~250 Ko max par message) */
function shrinkLogo(d) {
  return new Promise(res => {
    if (!d || d.length < 170000) return res(d);
    const img = new Image();
    img.onload = () => {
      let px = 320;
      const go = () => {
        const sc = Math.min(1, px / Math.max(img.width, img.height)); const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * sc)); c.height = Math.max(1, Math.round(img.height * sc)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        let out = c.toDataURL('image/webp', .9); if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/png');
        if (out.length > 170000 && px > 90) { px -= 50; return go(); } res(out);
      }; go();
    };
    img.onerror = () => res(''); img.src = d;
  });
}
function PrizmLink(role, room, h) {
  const me = Math.random().toString(36).slice(2, 10); let ch = null, ok = false;
  if (!window.supabase || !room) { setTimeout(() => h.onStatus && h.onStatus('off')); return { send() {}, get ok() { return false; }, me }; }
  const client = window.supabase.createClient(LINK_URL, LINK_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  ch = client.channel('prizmpost:' + room, { config: { broadcast: { self: false }, presence: { key: role + ':' + me } } });
  const on = (ev, fn) => ch.on('broadcast', { event: ev }, ({ payload }) => { if (payload && payload.from !== me) fn(payload); });
  on('state', p => h.onState && h.onState(p)); on('logo', p => h.onLogo && h.onLogo(p)); on('hello', p => h.onHello && h.onHello(p));
  ch.on('presence', { event: 'sync' }, () => { const r = { overlay: 0, control: 0 }; Object.keys(ch.presenceState()).forEach(k => { const x = k.split(':')[0]; if (x in r) r[x]++; }); h.onPeers && h.onPeers(r); });
  ch.subscribe(async s => {
    ok = s === 'SUBSCRIBED';
    h.onStatus && h.onStatus(ok ? 'on' : (s === 'CLOSED' || s === 'TIMED_OUT' || s === 'CHANNEL_ERROR') ? 'err' : 'wait');
    if (ok) { try { await ch.track({ role, at: Date.now() }); } catch (e) {} h.onReady && h.onReady(); }
  });
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ok) h.onReady && h.onReady(); });
  return { send(ev, p) { if (ok) ch.send({ type: 'broadcast', event: ev, payload: Object.assign({ from: me, role }, p) }); }, get ok() { return ok; }, me };
}

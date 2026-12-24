/* PRIZM Cast : match d'exemple, pour la page Aperçu ouverte seule (sans régie) et pour les tests. La régie, elle, démarre vide. */
'use strict';
const EXEMPLE = {
  ts: 0,
  brand: { event: 'PRIZM CUP', stage: 'SEMI-FINALS', tagline: '', accent: '#3a6cff', style: 'papier', bg: 'prism', bgAgent: 'Jett', lang: 'en', sound: false, scope: 'map' },
  teamA: { name: 'NOVA ESPORTS', tag: 'NOVA', logo: '', color: '#3fa2ff' },
  teamB: { name: 'KAIROS GAMING', tag: 'KRS', logo: '', color: '#ff4655' },
  maps: [M('Summit', 13, 9, 'A', 7, 5, 'A', 1, 1), M('Lotus', 11, 13, 'B', 5, 7, 'B', 0, 2), M('Bind', 13, 7, 'D', 8, 4, 'A', 2, 0), M('', 0, 0, ''), M('', 0, 0, '')],
  map: { num: 3 },
  next: { a: 'VANTA', b: 'ORBIT GG', stage: 'Grand final', date: '2026-12-21', time: '21:00', logoA: '', logoB: '' },
  veto: { first: 'A', maps: ['Abyss', 'Corrode', 'Summit', 'Lotus', 'Sunset', 'Haven', 'Bind'] },
  casters: [{ name: 'Kaelis', handle: '@kaelis' }, { name: 'Draven', handle: '@dravencast' }],
  players: {
    A: [P('Vexo','Chamber',27,14,4,339,6,1,0), P('Lumen','Sage',17,15,9,206,2,3,1), P('Kaze','Omen',13,17,8,173,1,2,0), P('Ishi','Neon',12,12,5,154,3,0,1), P('Rook','Cypher',13,12,6,150,1,4,0)],
    B: [P('Drift','Jett',16,15,3,225,7,0,1), P('Holt','Cypher',19,15,4,220,2,1,2), P('Mara','Fade',16,17,7,202,1,0,0), P('Sable','Yoru',10,18,2,143,2,2,0), P('Quill','Omen',9,17,6,120,0,1,0)]
  },
  arbre: { size: 8, n0: 'NOVA ESPORTS', n1: 'HALO SEVEN', n2: 'MIRAGE', n3: 'TILT CLUB', n4: 'KAIROS GAMING', n5: 'RUSH HOUR', n6: 'VANTA', n7: 'ORBIT GG', s: [[2, 0], [1, 2], [2, 1], [0, 2]] }
};

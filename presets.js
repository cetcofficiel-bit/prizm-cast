/* Matchs de test : vrais matchs 2026, données publiques de vlr.gg (stats de la dernière map jouée) */
const PRIZM_PRESETS = [
 {
  "id": "bo1",
  "label": "BO1 · G2 Esports contre ZETA DIVISION",
  "src": "Red Bull Home Ground 2026 · 2026-12-12",
  "logos": {
   "A": "assets/teams/g2.png",
   "B": "assets/teams/zeta.png"
  },
  "state": {
   "brand": {
    "event": "RED BULL HOME GROUND",
    "stage": "QUARTERFINAL"
   },
   "teamA": {
    "name": "G2 ESPORTS",
    "tag": "G2"
   },
   "teamB": {
    "name": "ZETA DIVISION",
    "tag": "ZETA"
   },
   "series": {
    "format": 1
   },
   "maps": [
    {
     "name": "Haven",
     "a": 13,
     "b": 4,
     "pick": "D",
     "h1a": 9,
     "h1b": 3,
     "atk": "A",
     "pa": 0,
     "pb": 2
    }
   ],
   "map": {
    "num": 1
   },
   "veto": {
    "first": "A",
    "maps": [
     "Corrode",
     "Lotus",
     "Summit",
     "Abyss",
     "Sunset",
     "Bind",
     "Haven"
    ]
   },
   "mvp": "auto",
   "players": {
    "A": [
     {
      "name": "trent",
      "agent": "Fade",
      "k": 20,
      "d": 8,
      "a": 15,
      "acs": 332,
      "fb": 2,
      "pl": "",
      "df": "",
      "adr": 205,
      "hs": 33
     },
     {
      "name": "leaf",
      "agent": "Cypher",
      "k": 17,
      "d": 9,
      "a": 7,
      "acs": 257,
      "fb": 3,
      "pl": "",
      "df": "",
      "adr": 168,
      "hs": 28
     },
     {
      "name": "HYUNMIN",
      "agent": "Phoenix",
      "k": 15,
      "d": 10,
      "a": 6,
      "acs": 235,
      "fb": 1,
      "pl": "",
      "df": "",
      "adr": 174,
      "hs": 40
     },
     {
      "name": "Sato",
      "agent": "Neon",
      "k": 13,
      "d": 10,
      "a": 5,
      "acs": 208,
      "fb": 5,
      "pl": "",
      "df": "",
      "adr": 125,
      "hs": 29
     },
     {
      "name": "kiNgg",
      "agent": "Omen",
      "k": 10,
      "d": 8,
      "a": 9,
      "acs": 168,
      "fb": 1,
      "pl": "",
      "df": "",
      "adr": 112,
      "hs": 42
     }
    ],
    "B": [
     {
      "name": "eKo",
      "agent": "Fade",
      "k": 12,
      "d": 15,
      "a": 4,
      "acs": 199,
      "fb": 0,
      "pl": "",
      "df": "",
      "adr": 135,
      "hs": 29
     },
     {
      "name": "KEN",
      "agent": "Iso",
      "k": 9,
      "d": 15,
      "a": 1,
      "acs": 159,
      "fb": 0,
      "pl": "",
      "df": "",
      "adr": 113,
      "hs": 46
     },
     {
      "name": "Absol",
      "agent": "Hush",
      "k": 8,
      "d": 16,
      "a": 3,
      "acs": 156,
      "fb": 3,
      "pl": "",
      "df": "",
      "adr": 112,
      "hs": 29
     },
     {
      "name": "yatsuka",
      "agent": "Chamber",
      "k": 7,
      "d": 15,
      "a": 3,
      "acs": 136,
      "fb": 2,
      "pl": "",
      "df": "",
      "adr": 92,
      "hs": 24
     },
     {
      "name": "SyouTa",
      "agent": "Omen",
      "k": 9,
      "d": 14,
      "a": 2,
      "acs": 127,
      "fb": 0,
      "pl": "",
      "df": "",
      "adr": 70,
      "hs": 45
     }
    ]
   }
  }
 },
 {
  "id": "bo3",
  "label": "BO3 · Sentinels contre FNATIC",
  "src": "SEN City Classic 2026 · 2026-12-19",
  "logos": {
   "A": "assets/teams/sen.png",
   "B": "assets/teams/fnc.png"
  },
  "state": {
   "brand": {
    "event": "SEN CITY CLASSIC",
    "stage": "DAY 2"
   },
   "teamA": {
    "name": "SENTINELS",
    "tag": "SEN"
   },
   "teamB": {
    "name": "FNATIC",
    "tag": "FNC"
   },
   "series": {
    "format": 3
   },
   "maps": [
    {
     "name": "Haven",
     "a": 11,
     "b": 13,
     "pick": "A",
     "h1a": 2,
     "h1b": 10,
     "atk": "B",
     "pa": 1,
     "pb": 1
    },
    {
     "name": "Bind",
     "a": 13,
     "b": 6,
     "pick": "B",
     "h1a": 7,
     "h1b": 5,
     "atk": "A",
     "pa": 1,
     "pb": 1
    },
    {
     "name": "Summit",
     "a": 14,
     "b": 12,
     "pick": "D",
     "h1a": 3,
     "h1b": 9,
     "atk": "B",
     "pa": 1,
     "pb": 1
    }
   ],
   "map": {
    "num": 3
   },
   "veto": {
    "first": "A",
    "maps": [
     "Lotus",
     "Corrode",
     "Haven",
     "Bind",
     "Abyss",
     "Pearl",
     "Summit"
    ]
   },
   "mvp": "auto",
   "players": {
    "A": [
     {
      "name": "canezerra",
      "agent": "Sage",
      "k": 21,
      "d": 16,
      "a": 7,
      "acs": 228,
      "fb": 2,
      "pl": "",
      "df": "",
      "adr": 138,
      "hs": 48
     },
     {
      "name": "keiko",
      "agent": "Chamber",
      "k": 22,
      "d": 18,
      "a": 7,
      "acs": 228,
      "fb": 3,
      "pl": "",
      "df": "",
      "adr": 154,
      "hs": 24
     },
     {
      "name": "OXY",
      "agent": "Neon",
      "k": 18,
      "d": 21,
      "a": 9,
      "acs": 218,
      "fb": 3,
      "pl": "",
      "df": "",
      "adr": 138,
      "hs": 26
     },
     {
      "name": "brawk",
      "agent": "Fade",
      "k": 14,
      "d": 14,
      "a": 10,
      "acs": 149,
      "fb": 0,
      "pl": "",
      "df": "",
      "adr": 100,
      "hs": 19
     },
     {
      "name": "johnqt",
      "agent": "Omen",
      "k": 11,
      "d": 14,
      "a": 11,
      "acs": 115,
      "fb": 1,
      "pl": "",
      "df": "",
      "adr": 80,
      "hs": 28
     }
    ],
    "B": [
     {
      "name": "kaajak",
      "agent": "Neon",
      "k": 25,
      "d": 20,
      "a": 6,
      "acs": 262,
      "fb": 7,
      "pl": "",
      "df": "",
      "adr": 140,
      "hs": 31
     },
     {
      "name": "marteen",
      "agent": "Chamber",
      "k": 24,
      "d": 13,
      "a": 3,
      "acs": 251,
      "fb": 7,
      "pl": "",
      "df": "",
      "adr": 151,
      "hs": 24
     },
     {
      "name": "Cloud",
      "agent": "Fade",
      "k": 12,
      "d": 16,
      "a": 11,
      "acs": 145,
      "fb": 2,
      "pl": "",
      "df": "",
      "adr": 107,
      "hs": 35
     },
     {
      "name": "Minny",
      "agent": "Sage",
      "k": 13,
      "d": 20,
      "a": 5,
      "acs": 144,
      "fb": 1,
      "pl": "",
      "df": "",
      "adr": 93,
      "hs": 34
     },
     {
      "name": "valyn",
      "agent": "Omen",
      "k": 9,
      "d": 17,
      "a": 11,
      "acs": 118,
      "fb": 0,
      "pl": "",
      "df": "",
      "adr": 74,
      "hs": 26
     }
    ]
   }
  }
 },
 {
  "id": "bo5",
  "label": "BO5 · LOUD contre Team Vitality",
  "src": "Valorant Champions 2026 · 2026-10-18",
  "logos": {
   "A": "assets/teams/loud.png",
   "B": "assets/teams/vit.png"
  },
  "state": {
   "brand": {
    "event": "VALORANT CHAMPIONS 2026",
    "stage": "GRAND FINAL"
   },
   "teamA": {
    "name": "LOUD",
    "tag": "LOUD"
   },
   "teamB": {
    "name": "TEAM VITALITY",
    "tag": "VIT"
   },
   "series": {
    "format": 5
   },
   "maps": [
    {
     "name": "Summit",
     "a": 13,
     "b": 11,
     "pick": "A",
     "h1a": 3,
     "h1b": 9,
     "atk": "A",
     "pa": 1,
     "pb": 1
    },
    {
     "name": "Lotus",
     "a": 8,
     "b": 13,
     "pick": "B",
     "h1a": 4,
     "h1b": 8,
     "atk": "A",
     "pa": 0,
     "pb": 2
    },
    {
     "name": "Sunset",
     "a": 13,
     "b": 5,
     "pick": "A",
     "h1a": 7,
     "h1b": 5,
     "atk": "B",
     "pa": 1,
     "pb": 1
    },
    {
     "name": "Haven",
     "a": 13,
     "b": 10,
     "pick": "B",
     "h1a": 6,
     "h1b": 6,
     "atk": "B",
     "pa": 1,
     "pb": 1
    }
   ],
   "map": {
    "num": 4
   },
   "veto": {
    "first": "A",
    "maps": [
     "Ascent",
     "Split",
     "Summit",
     "Lotus",
     "Sunset",
     "Haven",
     "Abyss"
    ]
   },
   "mvp": "auto",
   "players": {
    "A": [
     {
      "name": "erde",
      "agent": "Omen",
      "k": 21,
      "d": 17,
      "a": 8,
      "acs": 255,
      "fb": 1,
      "pl": "",
      "df": "",
      "adr": 189,
      "hs": 33
     },
     {
      "name": "tkzin",
      "agent": "Neon",
      "k": 18,
      "d": 18,
      "a": 5,
      "acs": 211,
      "fb": 5,
      "pl": "",
      "df": "",
      "adr": 129,
      "hs": 31
     },
     {
      "name": "lukxo",
      "agent": "Chamber",
      "k": 18,
      "d": 17,
      "a": 1,
      "acs": 193,
      "fb": 3,
      "pl": "",
      "df": "",
      "adr": 118,
      "hs": 17
     },
     {
      "name": "Darker",
      "agent": "Viper",
      "k": 14,
      "d": 14,
      "a": 3,
      "acs": 168,
      "fb": 4,
      "pl": "",
      "df": "",
      "adr": 125,
      "hs": 16
     },
     {
      "name": "DaviH",
      "agent": "Sova",
      "k": 14,
      "d": 13,
      "a": 12,
      "acs": 164,
      "fb": 1,
      "pl": "",
      "df": "",
      "adr": 112,
      "hs": 27
     }
    ],
    "B": [
     {
      "name": "Chronicle",
      "agent": "Neon",
      "k": 16,
      "d": 18,
      "a": 11,
      "acs": 231,
      "fb": 3,
      "pl": "",
      "df": "",
      "adr": 153,
      "hs": 28
     },
     {
      "name": "Sayonara",
      "agent": "Sova",
      "k": 18,
      "d": 15,
      "a": 6,
      "acs": 222,
      "fb": 1,
      "pl": "",
      "df": "",
      "adr": 146,
      "hs": 42
     },
     {
      "name": "Jamppi",
      "agent": "Yoru",
      "k": 18,
      "d": 16,
      "a": 6,
      "acs": 221,
      "fb": 1,
      "pl": "",
      "df": "",
      "adr": 143,
      "hs": 20
     },
     {
      "name": "Derke",
      "agent": "Chamber",
      "k": 16,
      "d": 20,
      "a": 2,
      "acs": 182,
      "fb": 3,
      "pl": "",
      "df": "",
      "adr": 116,
      "hs": 21
     },
     {
      "name": "PROFEK",
      "agent": "Astra",
      "k": 11,
      "d": 16,
      "a": 7,
      "acs": 134,
      "fb": 1,
      "pl": "",
      "df": "",
      "adr": 100,
      "hs": 34
     }
    ]
   }
  }
 }
];

/* Recalcule assets/affiche/*.webp. Depuis la racine : python3 -m http.server 8765 & node outils/affiche/generer.js
   Une partie seulement : node outils/affiche/generer.js match-carre mvp-story usure billets (formats : story, p45, carre, large) */
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto((process.env.BASE || 'http://localhost:8765/') + 'outils/affiche/modele.html?quoi=' + process.argv.slice(2).join());
  await p.waitForFunction(() => window.LAYERS || window.ERR, null, { timeout: 600000 });
  const r = await p.evaluate(() => window.LAYERS || { err: window.ERR }); await b.close();
  if (r.err) throw new Error(r.err);
  for (const k of Object.keys(r)) { const f = path.join(__dirname, '../../assets/affiche', k + '.webp'), d = Buffer.from(r[k].split(',')[1], 'base64'); fs.writeFileSync(f, d); console.log(k, Math.round(d.length / 1024) + ' Ko'); }
})().catch(e => { console.error(e); process.exit(1); });

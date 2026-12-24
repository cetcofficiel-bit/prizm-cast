/* Versions des fichiers : ajoute ?v=<empreinte> aux scripts et aux styles du dépôt dans les pages.
   GitHub Pages laisse le navigateur garder un fichier 10 minutes : sans ça, une page neuve peut tourner avec d'anciens scripts et ne plus répondre.
   À lancer après chaque modification d'un .js ou d'un .css : node outils/version.js   (--check : vérifie seulement, pour les tests) */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), check = process.argv.includes('--check');
const print = u => crypto.createHash('sha1').update(fs.readFileSync(path.join(R, u))).digest('hex').slice(0, 8);
let old = 0;
/* 1. lecture.js, lancé par auto.js ; 2. les pages (après : l'empreinte d'auto.js en dépend) */
const pass = (ext, re) => fs.readdirSync(R).filter(f => f.endsWith(ext)).forEach(f => {
  const a = fs.readFileSync(path.join(R, f), 'utf8'), b = a.replace(re, (m, p, u, q) => `${p}${u}?v=${print(u)}${q}`);
  if (a === b) return;
  old++; if (!check) fs.writeFileSync(path.join(R, f), b);
  console.log(check ? 'à refaire :' : 'mis à jour :', f);
});
pass('.js', /(new Worker\(')([\w./-]+\.js)(?:\?v=\w+)?(')/g);
pass('.html', /((?:src|href)=")((?!https?:)[\w./-]+\.(?:js|css))(?:\?v=\w+)?(")/g);
if (check && old) process.exit(1);

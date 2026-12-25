# Lecture de Valorant : analyse et recommandation

25 décembre 2026. Branche `analyse/lecture`. Aucun fichier de production n'a été modifié.

Chaque chiffre porte une étiquette :

- **[M] mesuré** : chronométré ou compté pendant cette analyse, avec les scripts de `outils/banc/`.
- **[E] estimé** : calculé à partir de mesures ou de la documentation, pas observé.
- **[V] à vérifier** : je n'ai pas pu le mesurer ici.

**Limite principale.** Mes mesures viennent d'un PC de test sans carte graphique, d'un vrai OBS 32.0.4 sous Linux, de 39 vraies images fixes et de 10,8 minutes de partie simulée. Je n'ai eu ni ton PC, ni une vraie vidéo d'observateur. Les durées d'OBS sur ton PC restent donc à mesurer avec la page de diagnostic (annexe A).

## 1. Résumé

1. **Verdict : garde JavaScript et l'architecture, change la façon de cadencer et de confirmer.** La reconnaissance d'une image est déjà bonne : aucun score faux sur 39 vraies images, 158 morts reconnues sur 158 [M].
2. **Problème 1, la lenteur vient de l'attente, pas du calcul.** Si OBS répond en 60 ms, un changement mort ou vivant met 354 ms à arriver, dont 271 ms d'attente et de seconde lecture. Le calcul JavaScript pèse 8 à 14 ms [M].
3. **Problème 2, la lecture peut s'arrêter sans repartir.** Une réponse d'OBS perdue la bloque pour de bon, et un bug de lecture s'affiche « Pas de capture du jeu dans OBS » [M].
4. **Problème 3, aucun test sur de vraies vidéos.** Les seuils sont réglés au cas par cas, et rien ne prouve qu'un réglage n'en casse pas un autre.
5. **Recommandation : A puis G.** D'abord une cadence moins prudente et une seconde lecture immédiate. Ensuite, retarder l'image du jeu d'environ 300 ms dans OBS et caler l'overlay dessus.
6. **Gain prouvé sur un prototype de quelques lignes** : 354 → 193 ms en médiane, 432 → 238 ms en p95 (OBS à 60 ms), et les 76 vérifications existantes passent [M].
7. **Pas de Rust.** Le langage ferait gagner 14 ms au mieux. Un programme natif gagnerait surtout par sa capture, et le retard d'image rend ce gain invisible.

## 2. Budget de latence

### Trajet d'une information

`jeu → capture de jeu OBS → attente du prochain tour → rendu et JPEG dans OBS → WebSocket (base64) → décodage → lecture.js → Suivi() (2 lectures d'accord) → jeu.js → animation → OBS compose l'overlay`

### Maillon par maillon

Chaîne complète mesurée dans le vrai overlay, avec un faux OBS dont je règle la lenteur. 24 changements par colonne, valeurs en ms, **médiane / p95 / max**.

| Maillon | OBS répond en 25 ms | en 60 ms | en 130 ms | Preuve |
|---|---|---|---|---|
| Attente de la capture suivante | 49 / 89 / 98 | 83 / 166 / 183 | 273 / 366 / 368 | [M] |
| Capture, JPEG et envoi par OBS | 25 | 60 | 130 | imposé |
| Décodage, lecture, `postMessage` | 18 / 22 / 31 | 18 / 22 / 28 | 18 / 22 / 22 | [M] |
| Confirmation (2e lecture) | 101 / 105 / 107 | 188 / 195 / 198 | 398 / 403 / 407 | [M] |
| Mise à jour de la page (`HUD.set`) | 0 / 1 / 1 | 0 / 1 / 1 | 0 / 1 / 1 | [M] |
| **Total jusqu'à la carte modifiée** | **192 / 234 / 244** | **354 / 432 / 450** | **818 / 906 / 920** | [M] |
| Animation, début visible aussitôt | 220 (mort), 280 (événement), 350 (vie), 460 (score) | idem | idem | lu dans `jeu.js:277-307` |
| Overlay composé par OBS | 1 à 2 images, soit 17 à 33 à 60 fps | idem | idem | [E] |
| Jeu vers OBS (capture de jeu) | environ 1 image | idem | idem | [E] |

Les maillons ne s'additionnent pas exactement : la médiane d'un total n'est pas la somme des médianes.

**Pourquoi un OBS lent coûte si cher.** `lecture.js:328` attend trois fois le temps de réponse d'OBS entre deux captures, et il en faut deux. Chaque milliseconde de lenteur d'OBS est payée environ six fois (de 25 à 130 ms de réponse, le total passe de 192 à 818 ms).

### Détail du décodage et de la lecture

| Étape | Médiane | p95 | Nature |
|---|---|---|---|
| `JSON.parse` | 0,1 ms | | navigateur |
| base64 vers fichier | 2,8 à 3,6 ms | 6,5 ms | navigateur |
| Décodage JPEG | 4,4 à 5,2 ms | 6 ms | navigateur |
| Dessin et relecture des pixels | 1,4 ms | 1,8 ms | navigateur |
| Lecture de la barre du haut | 1,6 à 4,2 ms | 2,7 à 7,4 ms | **JavaScript** |
| Lecture du bas de l'écran | 1,6 à 1,8 ms | 3 ms | **JavaScript** |
| Tableau fermé / ouvert | 1,0 / 15,4 ms | 1,7 / 26,5 ms | **JavaScript** |
| Recherche de la barre | 30 ms | 36 à 42 ms | **JavaScript**, rare |

[M] Tab fermé, le calcul JavaScript prend 4 à 7 ms par image, donc 8 à 14 ms pour deux lectures. **Part de JavaScript dans le total : 4 à 7 % si OBS répond en 25 ms, 2 à 4 % en 60 ms, 1 à 2 % en 130 ms.**

### Capture dans un vrai OBS

OBS 32.0.4 à 30 fps, rendu par le processeur. L'ordre de grandeur ne se transpose pas à ton PC, l'écart entre formats est indicatif.

| Demande | Médiane | p95 | Poids |
|---|---|---|---|
| Aller-retour vide | 1,2 à 1,9 ms | 6 à 10 ms | |
| Capture 8×8 (attente du tour d'OBS + rendu) | 6 à 13 ms | 22 à 28 ms | |
| **720p JPEG 92 (aujourd'hui)** | 20 à 29 ms | 27 à 44 ms | 199 Ko |
| 1080p JPEG 92 | 35 à 46 ms | 47 à 80 ms | 412 Ko |
| Bandes utiles 1920×240, JPEG 92 | 8 à 24 ms | 22 à 41 ms | 98 Ko |
| 720p BMP | 64 ms | 113 ms | 3 600 Ko |
| 720p PNG | 281 ms | | |

[M] Fourchettes de deux à quatre séries, sauf BMP et PNG (une seule). Dix captures par seconde ajoutent 1 à 2 ms au rendu de chaque image d'OBS (24,5 ms sans capture), vingt en ajoutent 3, sans image sautée. Lancer deux captures en même temps ne gagne rien (51 ms au lieu de 2 × 26).

## 3. Ce qui est lu, et comment

Toutes les positions sont fixes, dans une image ramenée à 1280×720. « Délai » : p95 depuis l'événement, mesuré sur la simulation à 100 ms de cadence, pire des deux vidéos, **hors capture et affichage**.

| Information | Zone | Méthode | Confirmation actuelle | Délai p95 [M] | Façons d'échouer |
|---|---|---|---|---|---|
| Score | haut, x 543-554 et 726-737 | réseau de chiffres, sûreté > 0,85 | preuve 4,5, ou 14 sans raison de finir ; 8 s entre deux rounds (`auto.js:92-98`) | 580 ms | ciel blanc, fin de round non comprise |
| Chrono | haut, centre | même réseau, sûreté > 0,8 | lecture proche de l'heure prévue, sinon 2 à 5 lectures (`auto.js:67-78`) | juste à 96,6-98 % | décor clair |
| Spike posé | haut, centre | losange > 0,85 et pas de chrono | preuve 2, soit 2 lectures nettes (`auto.js:82`) | 330 ms | décor sombre |
| Attaque / défense | barre colorée | couleur | 4 lectures et 500 ms (`auto.js:88`) | pas testé | vue joueur : les couleurs disent allié / ennemi |
| Mort / vivant | 10 portraits | portrait, barre de vie, croix rouge | 2 lectures, ou 4 et 350 ms si doute (`auto.js:135`) | 170 ms | décor rouge, portrait flou |
| Vie | barre sous le portrait | comparaison de 51 longueurs | preuve 4 (2 lectures), 12 si elle remonte (`auto.js:123-131`) | 170 ms | décor clair au bout de la barre |
| Ultime prêt | boîte jaune | couleur | preuve 3 (3 lectures) (`auto.js:140-142`) | 370 ms | décor jaune |
| Joueur observé | losange | gabarit > 0,36 | preuve 0,4, souvent 1 lecture (`auto.js:153`) | 380 ms | décor blanc |
| Porteur du spike | sous le portrait | gabarit > 0,5 | 2 lectures ; disparu en 500 ms (`auto.js:193`) | 930 ms | flash blanc : disparition à tort |
| Agent | portrait | comparaison à 30 agents | 3 lectures, ou 3 s si doute | pas mesuré | portrait changé ou flou |
| Vie exacte de l'observé | bas, y 640-720 | réseau de chiffres | aucune (`auto.js:163`) | pas mesuré | une seule lecture fausse s'affiche |
| Argent, compétences | bas | réseau, points | 2 lectures | pas mesuré | décor clair |
| Tableau (Tab) | y 204-504 | réseau, silhouettes | K/D/A : 2 lectures, 4 et 2 s si baisse | pas mesuré | Tab trop bref (lu au plus toutes les 230 ms) |

**Qualité image par image sur 39 vraies images** (miniatures YouTube 1280×720, vérité notée à l'œil) [M] :

| | 23 images déjà connues du projet | 16 images jamais vues |
|---|---|---|
| Score | 23/23 | 16/16 |
| Chrono | 15/15 | 9/11 |
| Spike posé / pas de faux spike | 7/7, 16/16 | 2/2, 14/14 |
| Morts / vivants | 110/110, 119/120 | 48/48, 109/112 |
| Ultime | 119/120 | 70/71 |
| Observé / porteur | 16/17, 23/23 | 9/9, 16/16 |
| Agent nommé | 116/120 | 101/112 |

Les deux chronos faux ont une sûreté de 0,44 et 0,56 : sous le seuil de 0,8, le code attend d'autres lectures avant de les croire. Les 4 vivants ratés viennent tous d'images en vue joueur, pas en vue observateur.

## 4. Problèmes, par gravité

### Graves

**P1. Une réponse d'OBS perdue arrête la lecture pour toujours.** `lecture.js:348` et `:394` : la capture suivante n'est programmée qu'à l'arrivée de la réponse, sans délai maximal.
- Preuve [M] : une réponse supprimée dans le faux OBS, lecture jamais reprise en 15 s.
- À l'antenne : l'overlay se fige, puis disparaît au bout de 2 minutes (délai lu dans `auto.js`, non chronométré). Je n'ai pas vu OBS perdre une réponse, le cas doit être rare. Mais rien ne le rattrape, sauf recharger la source.
- Correction : si rien n'arrive en 1,5 s, redemander ; après trois échecs, rouvrir la liaison.

**P2. Les vraies erreurs sont déguisées en problème de capture.** `lecture.js:392` : `catch (x) { bad = true; }` puis `st('source')`.
- Preuve [M] : une erreur volontaire dans `low()` donne « Pas de capture du jeu dans OBS » dans la régie, et l'overlay ne s'affiche jamais. Aucun message dans la console.
- À l'antenne : tu cherches dans OBS une panne qui est dans le code. Et l'échec d'une seule zone (le bas de l'écran) fait perdre toutes les autres.
- Correction : un `try` par zone, un statut « erreur de lecture » distinct avec le message, et `wk.onerror` dans `auto.js:280`.

**P3. La cadence s'effondre dès qu'OBS ralentit.** `lecture.js:328` : `cout * 3`.
- Preuve [M] : période de 100, 188 puis 398 ms quand OBS répond en 25, 60 puis 130 ms.
- À l'antenne : en plein combat, quand le PC est chargé, les éliminations arrivent avec 0,8 à 0,9 s de retard.
- Correction : `cout * 1.5`, et une seconde lecture immédiate quand quelque chose vient de changer. À relâcher si OBS saute des images (`GetStats`).

**P4. Aucun test sur une vraie vidéo.** `tests/jeu.js` lit une partie dessinée par notre propre code : chiffres tirés d'un fichier, visages inventés, décor fixe.
- Preuve : lecture du code. L'historique montre `lecture.js` modifié 11 fois et `auto.js` 14 fois en 24 heures, souvent pour ajouter un seuil (mort sur décor rouge, faux spike sur décor sombre, vie 77 lue 72).
- À l'antenne : chaque map ou chaque mise à jour peut casser un réglage sans que rien ne le dise.
- Correction : le banc d'essai de cette branche, avec tes vidéos annotées.

### Moyens

**P5. La barre est cherchée partout en plein clutch.** `lecture.js:368-373` : avec le spike posé il n'y a plus de chrono, et avec 3 joueurs ou moins le code croit avoir perdu la barre.
- Preuve [M] : 38 lectures sur 6 442 durent entre 92 et 562 ms, 37 d'entre elles avec le spike posé et 3 joueurs ou moins en vie. Une recherche toutes les 1,5 s.
- À l'antenne : à-coup au pire moment, un 1 contre 2 après la pose.
- Correction : ne pas chercher si le spike est posé. Sur le passage testé, le maximum tombe de 241 à 90 ms [M].

**P6. Le porteur du spike clignote.** `auto.js:193` : l'icône doit manquer 500 ms, or un flash la cache environ 1 s.
- Preuve [M] : 8 et 13 disparitions à tort en 5,4 minutes simulées. Ma simulation contient beaucoup de flashs, la fréquence réelle est [V].
- Correction : ne compter l'absence que si le fond est assez sombre pour voir l'icône. La mesure existe déjà (`spc`, `lecture.js:295`) et n'est pas utilisée.

**P7. Les règles comptent des lectures, pas du temps.** `auto.js:17` et `:19`.
- Preuve [M] : p95 d'une mort à 170 ms avec une lecture toutes les 100 ms, 370 ms à 200, 750 à 1 270 ms à 400. Et le porteur se comporte différemment selon la cadence (P6).
- À l'antenne : le même code est plus lent et moins prévisible sur un PC chargé.
- Correction : chaque règle en millisecondes, avec un minimum de 2 images distinctes.

**P8. Une seule capture refusée coûte 2 secondes.** `lecture.js:391`.
- Preuve [M] : lecture reprise après 2 082 ms.
- À l'antenne : Alt+Tab ou changement de résolution, puis 2 s sans lecture.
- Correction : réessayer après 200 ms, et ne refaire la liste des sources qu'après 5 échecs.

**P9. La vie exacte de l'observé s'affiche sans confirmation.** `auto.js:163`.
- Preuve : lecture du code. Je n'ai pas observé d'erreur réelle.
- Correction : l'accepter tout de suite si elle est proche de la barre du haut, sinon demander 2 lectures.

### Mineurs

- **P10. Réseaux de chiffres impossibles à refaire.** Aucun script d'entraînement dans le dépôt ni dans son historique. Si Riot change la police, il faut tout recommencer. Correction : un script et un jeu d'images découpées dans tes vidéos.
- **P11. Date prise après le décodage** (`lecture.js:392`). Réel, mais presque sans effet aujourd'hui : avec jusqu'à 400 ms d'erreur ajoutée au hasard, le chrono juste passe de 96,6 à 95,7 % et de 98,0 à 97,6 % [M]. La date exacte devient nécessaire avec l'image retardée.
- **P12. Attente sans limite des icônes** (`await ready`) : un serveur d'images qui ne répond pas retarde toute la lecture. Correction : commencer sans attendre.
- **P13. Les compos de la régie ne servent pas à reconnaître les agents** : `face()` compare aux 30 agents alors que 10 suffisent quand la compo est remplie.
- **P14. Positions fixes.** La recherche rattrape une image étirée (tests existants à 22 et 33 %), en une à deux secondes. Une vraie mise à jour de l'interface de Riot casserait tout. L'effet d'un réglage d'échelle d'interface est [V].

### Tes neuf pistes

| Piste | Verdict |
|---|---|
| 1. Cadence limitée | **Confirmée**, premier frein |
| 2. Capture et JPEG | Coût **confirmé**. Effet sur les petits chiffres **réfuté** : de qualité 92 à 60, scores et chronos identiques sur 39 images ; à 480p, 2 chronos perdus sur 26 [M] |
| 3. Horodatage | **Confirmé** dans le code, effet négligeable aujourd'hui |
| 4. Confirmations trop longues | **Confirmée** : la 2e lecture coûte une période entière. On garde 2 lectures, on rapproche la seconde |
| 5. `Suivi()` | Règles en lectures **confirmées** comme problème. Un HMM n'est pas justifié : 0 erreur sur 144 changements mort/vivant simulés. Mieux vaut une règle commune en millisecondes par information |
| 6. Tests idéalisés | **Confirmée** |
| 7. Réseaux sans script | **Confirmée**, pas réentraînables aujourd'hui |
| 8. `catch` trompeur | **Confirmée** par une panne volontaire |
| 9. Positions fixes | **Confirmée**, en partie compensée par la recherche automatique |

## 5. Stratégies

Gain en latence : p95 d'un changement mort ou vivant, OBS à 60 ms, contre 432 ms aujourd'hui.

| | Latence | Fiabilité | CPU / GPU | Complexité | Installation | Risque |
|---|---|---|---|---|---|---|
| **A. Optimiser l'existant** | **238 ms [M]** | P1, P2, P5 à P8 corrigés | + 6 à 16 % de captures à 100 ms de cadence, jusqu'à + 39 % à 200 ms [M] ; cadence plus soutenue si OBS est lent | faible | aucune | faible |
| **B1. Caméra virtuelle** | sans objet | | | | drapeau de lancement d'OBS | **Ne marche pas** : `getUserMedia` est refusé dans une source navigateur d'OBS 32 [M] |
| **B2. Scène « bandes »** | 5 à 11 ms de moins par capture [M] | aucune, le JPEG ne gêne pas | un peu moins | moyenne : Tab hors des bandes | aucune (fichier OBS) | faible |
| **B3. Greffon OBS** | proche de D [E] | aucune | faible | forte | oui, à refaire à chaque version majeure | moyen : un plantage emporte le stream |
| **C. WebAssembly / WebGPU** | 4 à 14 ms au mieux [E] | aucune | égal | moyenne | aucune | faible, gain invisible |
| **D. Rust + capture Windows** | environ 60 à 90 ms [E] | aucune directement | faible [V] | forte | programme à lancer | Vanguard : pas de liste blanche |
| **E. C++, C#, Python + ONNX** | comme D [E] | aucune | Python plus lourd | forte | idem, plus lourde en Python | idem |
| **F. Modèle de vision entraîné** | nulle ou négative | **pas démontrée** : l'image est déjà bien lue | plus lourd | forte, milliers d'images | aucune à moyenne | erreurs plus dures à expliquer |
| **G. Image retardée de 300 ms** | **0 visible** si la lecture tient dans le retard | évite les annonces en avance ou en retard | environ 150 Mo de mémoire vidéo [E] | moyenne | aucune (fichier OBS) | son à retarder d'autant |

### Le langage, directement

- **Rust à la place de JavaScript** : au mieux 14 ms sur 354, soit moins d'une image à 60 fps. **Je ne le recommande pas.**
- **Rust avec sa propre capture** : 60 à 90 ms au lieu de 238 [E], en comptant 17 ms d'attente au plus, 5 à 10 ms de capture et de calcul, une à deux images pour confirmer, et le trajet vers l'overlay. Ce gain vient de la capture Windows, qui livre chaque image sans passer par OBS ni par un JPEG. C# ou C++ gagneraient autant.
- **Ce que ça coûte** : un programme inconnu sur le PC observateur, à signer, à mettre à jour et à relancer. Riot ne tient aucune liste blanche pour Vanguard.

### La recommandation : A, puis G

**A enlève l'attente inutile. G rend le reste invisible.** Dans OBS, le filtre « Retard de rendu » posé sur une scène qui contient le jeu montre l'image plus tard, pendant que l'overlay lit la source d'origine sans retard.

Vérifié dans OBS 32.0.4 avec un retard de 300 ms [M] :

- source « Valorant » lue directement : 46 à 48 ms ;
- scène retardée : 306 à 314 ms ;
- filtre posé sur la source elle-même : 315 ms. **Il ne faut donc jamais le poser sur la source « Valorant »**, la lecture serait retardée aussi.

Le retard seul ne suffit pas. Avec 300 ms de retard et une lecture en 130 ms, l'overlay annoncerait la mort 170 ms avant l'image. Il faut donc dater chaque capture et afficher l'information à « date + retard ».

### Ce qui contredit cette recommandation

- **Je n'ai pas mesuré ton PC.** Si Valorant occupe toute la carte graphique, OBS peut répondre bien plus lentement qu'ici. À 130 ms, A donne 494 ms en p95 [M] : 300 ms de retard ne suffiraient pas.
- **0 erreur sur 144 changements simulés ne prouve pas 0 %.** Statistiquement, le taux réel peut aller jusqu'à environ 2 %. Et ma simulation ne reproduit pas les vraies animations de Valorant.
- **La seconde lecture immédiate compare deux images plus proches**, donc plus ressemblantes. Une animation de 100 ms pourrait tromper les deux. Aucun cas de plus en simulation pour les morts, la vie, le score ou le spike, mais le porteur empire à 200 ms de cadence (P6 à corriger avant).
- **G touche au son.** Jeu, micros et casters doivent être retardés d'autant. Si les casters commentent en regardant l'écran de l'observateur, leur voix sera en avance.
- **J'ai écarté une de mes idées.** Je pensais que des bandes en taille réelle rendraient la lecture plus fiable. La mesure dit non, elles ne servent qu'à gagner quelques millisecondes.

### Ce qui me ferait changer d'avis

| Si… | Alors |
|---|---|
| le diagnostic montre OBS au-dessus de 80 ms en p95, ou des images sautées à cause des captures | essayer la scène « bandes », puis un programme natif (D) |
| tu refuses de retarder l'image | D devient visible à l'écran : environ 150 ms de mieux [E] |
| les vraies vidéos montrent des erreurs image par image | réentraîner les petits réseaux, puis F si ça ne suffit pas |

## 6. Plan par étapes

Chaque étape est livrée seule et s'annule seule. Effort relatif : petit, moyen, grand.

| Étape | Contenu | Gain attendu | Effort | Test qui le prouve |
|---|---|---|---|---|
| **0. Diagnostic** | Tu lances la page de l'annexe A | connaître ton vrai budget | petit | le fichier résultat |
| **1. Pas de recherche en clutch** | P5, une condition | plus de pics à 92-562 ms | petit | `banc.js` sur un clutch : maximum sous 100 ms |
| **2. Pannes** | P1, P2, P8, P12 | reprise en moins de 2 s au lieu de jamais ; message exact | petit | `chaine.js --pannes` et une erreur volontaire |
| **3. Cadence et relecture** | P3 | p95 : 234 → 175 (OBS 25 ms), 432 → 238 (60), 906 → 494 (130) [M] | petit | `chaine.js`, puis images sautées sur ton PC |
| **4. Vraies vidéos** | tes extraits annotés deviennent le test de référence | chaque réglage devient vérifiable | moyen | taux d'erreur par information |
| **5. Règles en millisecondes** | P6, P7, P9 | même comportement à toute cadence ; porteur stable | moyen | `banc.js` à 100, 200 et 400 ms, sans erreur de plus |
| **6. Image retardée** | P11, date de capture, réglage « retard » à 0 par défaut, scène dans le fichier OBS | retard visible nul | moyen | enregistrement 60 fps : écart de 2 images au plus |
| **7. Réseaux réentraînables** | P10, P13 | prêt pour une mise à jour de Valorant | moyen | mêmes résultats qu'aujourd'hui, ou mieux |
| **8. Bandes ou natif** | seulement si l'étape 0 ou 3 le demande | voir le tableau | grand | diagnostic avant et après |

Je m'arrêterais après l'étape 3 pour regarder un vrai match, avant de toucher aux seuils.

### Ce que donne l'étape 3 (prototype, hors production)

| Total en ms (médiane / p95) | OBS 25 ms | OBS 60 ms | OBS 130 ms |
|---|---|---|---|
| Aujourd'hui | 192 / 234 | 354 / 432 | 818 / 906 |
| Relecture immédiate seule | 141 / 181 | 247 / 343 | 525 / 676 |
| **Relecture + cadence 1,5** | **126 / 175** | **193 / 238** | **369 / 494** |

[M] 24 changements par case. Le prototype complet (avec l'étape 1) passe les 76 vérifications de `tests/jeu.js`.

## 7. Objectifs par information

Délai entre l'événement et l'overlay, **sans** image retardée, pour un OBS qui répond en 60 ms au plus. À confirmer sur vraies vidéos.

| Information | Aujourd'hui, p95 | Objectif p95 | Erreurs acceptées |
|---|---|---|---|
| Mort / vivant | 432 ms [M] | 250 ms | 1 par map au plus |
| Vie | 450 ms [E] | 300 ms | 1 % du temps |
| Spike posé | 760 ms [E] | 450 ms | 0 par map |
| Score | 810 ms [E] | 650 ms | 0 par map |
| Ultime prêt | 800 ms [E] | 600 ms | 2 par map |
| Joueur observé | 600 ms [E] | 500 ms | 1 % du temps |
| Porteur du spike | 1 960 ms [E] | 700 ms | 5 par map |
| Chrono | juste à 96-98 % [M] | 98 % exact, 99,5 % à une seconde près | |

[E] : p95 du banc avec une lecture toutes les 200 ms, plus 78 ms de trajet (60 pour OBS, 18 pour le décodage et la lecture). **Avec l'image retardée de 300 ms**, l'objectif devient un écart de 2 images au plus (33 ms) pour la mort, la vie et l'observé.

## Annexe A. Diagnostic sur le PC de l'observateur

Dure une minute. Ne change rien dans OBS et n'envoie aucune image. La page demande seulement les icônes des agents à valorant-api.com.

1. Sur GitHub, choisis la branche `analyse/lecture`, puis **Code → Download ZIP**. Décompresse le dossier.
2. Ouvre OBS et vérifie **Outils → Paramètres du serveur WebSocket → Activer**.
3. Lance Valorant et entre dans une partie personnalisée en **observateur**.
4. Double-clique sur `outils/banc/diagnostic.html` (Chrome ou Edge).
5. Colle le mot de passe WebSocket, choisis « Valorant en partie, vue observateur », puis **Lancer le test**. Reviens tout de suite dans le jeu.
6. À la fin : **Enregistrer le résultat** et **Enregistrer 3 images**.
7. Refais le test une fois pendant un combat, et une fois avec l'enregistrement OBS lancé.

Fais-le hors direct. Le mot de passe n'est pas écrit dans le résultat. Les durées de décodage peuvent être un peu hautes si Chrome est caché derrière le jeu ; celles d'OBS restent justes.

**Mesure de bout en bout** : enregistre 2 minutes de partie dans OBS à 60 fps avec l'overlay visible. Pour dix éliminations, compte les images entre la ligne du killfeed et la croix sur la carte. Une image vaut 16,7 ms.

## Annexe B. Vidéos et annotation

**Ce qu'il me faut**, en 1920×1080 à 60 fps, vue observateur, **sans l'overlay**, environ 20 Mbit/s :

| | Durée | Contenu |
|---|---|---|
| 1 | 5 min | map claire (Breeze, Icebox ou Ascent), 3 rounds complets |
| 2 | 5 min | map sombre (Bind, Split ou Lotus), 3 rounds complets |
| 3 | 5 min | clutch avec spike posé, flashs, Tab pendant les achats, caméra libre |
| 4 | 2 min | mi-temps, et une prolongation si tu en as une |
| 5 | 1 min | réanimation de Sage ou de Clove |
| 6 | 1 min | Alt+Tab pendant un round ; résolution étirée si tu t'en sers |

Garde ces vidéos **hors du dépôt**.

**Annotation** : un fichier texte, une ligne par événement. Joueurs `g1` à `g5` et `d1` à `d5`, de gauche à droite.

```
0:03.20  score 3-2
0:03.20  attaque g
0:05.00  round
0:31.45  mort d3
0:48.10  spike
0:55.60  obs g2
1:02.00  gagne g
1:09.00  achats
1:30.00  fin
```

Autres mots : `vivant d3`, `vie d1 45`, `ulti g4`, `porteur d2`, `chrono 1:40`, `ignore` et `reprend` pour sauter un passage. Tu n'écris pas tout : sans annotation, le banc produit un brouillon à corriger.

## Annexe C. Scripts de mesure

| Script | Rôle |
|---|---|
| `outils/banc/banc.js` | rejoue une vidéo dans le vrai code et la compare à l'annotation |
| `outils/banc/chaine.js` | chaîne complète dans le vrai overlay ; `--pannes` simule les pannes |
| `outils/banc/micro.js` | chronomètre chaque étape de la lecture |
| `outils/banc/simule.js` | fabrique une vidéo simulée et son annotation |
| `outils/banc/diagnostic.html` | mesure sur le PC de l'observateur |

`RACINE=/chemin/copie` fait tourner ces scripts sur une copie modifiée du code, sans toucher à la production.

## Annexe D. Documentation consultée

- **Capture par OBS** : [`GetSourceScreenshot` et `GetStats`](https://github.com/obsproject/obs-websocket/blob/master/docs/generated/protocol.md). Proportions conservées, pas de recadrage possible, accepte entrées et scènes. Le code source (`RequestHandler_Sources.cpp`, lignes 63 à 101) montre que le rendu et la relecture bloquent l'affichage d'OBS, pas la compression.
- **Retard d'image** : code d'OBS (`gpu-delay.c`, ligne 149), 500 ms au plus par filtre.
- **Caméra dans une source navigateur** : [MDN, `getUserMedia`](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), autorisation toujours nécessaire. Le code d'obs-browser n'accepte seul que l'accès au réseau local.
- **Capture Windows** : [`AcquireNextFrame`](https://learn.microsoft.com/en-us/windows/win32/api/dxgi1_2/nf-dxgi1_2-idxgioutputduplication-acquirenextframe) rend la main à chaque nouvelle image du bureau. [`IsBorderRequired`](https://learn.microsoft.com/en-us/uwp/api/windows.graphics.capture.graphicscapturesession.isborderrequired) : retirer la bordure colorée demande l'accord de l'utilisateur et une application déclarée. (Textes lus dans les dépôts GitHub de Microsoft et de MDN.)
- **Rust** : [`windows-capture` 2.0.1](https://github.com/NiiightmareXD/windows-capture), août 2026, couvre les deux API.
- **Riot**, lu par des extraits de recherche, les pages étant fermées depuis ma session. [Accès mémoire bloqué par défaut depuis le 6 octobre 2026](https://support.riotgames.com/en-us/riot/performance/game-memory-access-removed-for-third-party-apps) : PRIZM Cast n'en utilise pas. [Aucune liste blanche Vanguard](https://www.riotgames.com/en/DevRel/vanguard-faq). Je n'ai trouvé aucun texte de Riot qui autorise ou interdise nommément la lecture d'image [V].
- **Règle à regarder** : les [conditions de diffusion pour organisateurs](https://tod.riotgames.com/broadcast-terms) disent de ne pas couvrir ni modifier l'affichage du jeu, sauf instruction contraire. Je ne sais pas si elles s'appliquent à tes tournois [V].

## Questions

1. **Acceptes-tu 300 ms de retard sur l'image et le son du stream ?** C'est la base de l'étape 6.
2. **Que regardent les casters** : la sortie d'OBS, l'écran de l'observateur, ou un partage d'écran ?
3. **Quel PC et quels réglages** : processeur, carte graphique, OBS à 60 fps, Valorant plafonné en images par seconde ? Est-ce le même PC qui diffuse ?
4. **Peux-tu lancer le diagnostic et enregistrer les extraits**, et par quel moyen veux-tu me les donner ?
5. **Tes tournois ont-ils une licence Riot** avec des règles de diffusion ?
6. **Puis-je faire les étapes 1 à 3 ?** Elles ne dépendent d'aucune autre réponse.

# PRIZM Cast : overlays avant et après match

Overlays de cast Valorant (sources navigateur OBS 1920×1080) avec une régie web pour les piloter.

Les écrans liés à une map (vainqueur de map, scoreboard, MVP, stats d'équipes, meilleurs joueurs, pause technique) posent l'image de cette map en fond, assombrie. Les autres (avant le match, résumé et vainqueur de série, match suivant) ont un fond au choix dans la régie (Réglages › Événement) : Prisme (faisceaux de lumière inclinés, par défaut), Tactique (grille et radar qui balaie), Typo (le nom de l'événement en très grand, qui défile), Agent (un agent au choix en grand), Line-up (sept agents en silhouette) ou Sobre. Tous gardent le logo PRIZM en filigrane et les trois traits d'accent du coin bas droit. Tant qu'un écran reste à l'antenne, le fond vit doucement : il dérive très lentement, un reflet le traverse toutes les dix secondes environ, de petites poussières montent le long de la pente, les traits du coin respirent et un trait court sur le filet du haut. Ces animations ne repartent pas de zéro quand on modifie une donnée dans la régie. L'équipe A est toujours en bleu, l'équipe B en rouge, et le vainqueur en vert. Tout reprend l'angle des lettres du logo (20°) : le fond entre et sort en biais avec un filet de la couleur d'accent, les dalles, cartes et stats s'ouvrent le long de cette coupe, et les noms montent lettre par lettre en suivant la même pente. Entre deux écrans, le volet « Liquide » : une vague blanche, bordée de la couleur d'accent, monte en biais et couvre l'écran ; cinq gouttes en sortent et chacune coule pour dessiner sa lettre du logo PRIZM, une par une, avant de se figer ; le mot se resserre d'un coup avec des éclaboussures, puis une seconde vague l'avale et découvre l'écran suivant. Il est dessiné par la carte graphique (WebGL 2 : l'accélération matérielle de la source navigateur OBS doit être activée, c'est le réglage par défaut) ; sans elle, un volet de lamelles prend le relais.

Dans l'ordre de la soirée (1 à 13 dans le tableau), chaque écran s'enchaîne au suivant sans volet. Le volet ne passe que quand le fond change : entre les Compositions et le Vainqueur map (5 → 6, la partie se joue entre les deux) et entre les Meilleurs joueurs et le Résumé série (10 → 11).

| De → vers | Ce qui se passe |
|---|---|
| 1 Attente → 2 Casters | Le fond reste, le contenu change, les deux trous des webcams s'ouvrent depuis leur centre |
| 2 Casters → 3 Veto | Les trous des webcams se referment sur leur centre pendant que les maps du veto arrivent |
| 3 Veto → 4 Présentation | Le fond reste, le contenu change |
| 4 Présentation → 5 Compositions | Les logos et les noms des équipes glissent jusqu'en tête de leur colonne de joueurs |
| 6 Vainqueur map → 7 Stats d'équipes | Le logo du vainqueur et le score montent à leur place dans le bandeau, le fond ne bouge pas, les lignes de stats arrivent dessous |
| 7 Stats d'équipes → 8 Scoreboard | Le bandeau (logos, noms, score) et le fond restent immobiles, seul le contenu entre les deux change |
| 8 Scoreboard → 9 MVP | La caméra plonge sur la carte du MVP, le reste du tableau sort du cadre, un flash, et l'écran MVP s'ouvre depuis la carte |
| 9 MVP → 10 Meilleurs joueurs | Le portrait du MVP rétrécit et se pose exactement sur sa carte de leader, les autres cartes s'ouvrent autour. Si le MVP n'est leader d'aucune catégorie, le fond reste et le contenu change |
| 11 Résumé série → 12 Vainqueur série | Les maps se replient sur la diagonale du centre, les portes du vainqueur se ferment dessus, puis l'animation de victoire les rouvre |
| 12 Vainqueur série → 13 Match suivant | Le fond reste, le contenu change |

Hors de l'ordre, deux écrans qui ont le même fond (deux écrans de map, ou deux écrans au fond PRIZM) s'enchaînent aussi sans volet, fond immobile. Vainqueur map → Scoreboard et Scoreboard → Stats d'équipes gardent leur transition. Si on change d'écran pendant une de ces transitions, elle s'arrête proprement et le volet habituel prend le relais.

| Fichier | Rôle |
| --- | --- |
| `index.html` | Page d'accueil avec les liens |
| `overlay.html` | L'overlay à mettre dans OBS (fond transparent) |
| `control.html` | La régie (PC ou téléphone) |
| `affiches.html` | Les affiches pour les réseaux : jour de match, victoire, défaite, MVP, line-up, programme du jour |
| `site.css` | Le style de l'accueil, de la régie et des affiches (l'overlay a le sien) |
| `affiche.js` | Le dessin de l'affiche (couleur, agent, logos, score, textes) |
| `assets/affiche/` | Les calques fixes de chaque affiche : `fond-` (derrière l'agent), `peinture-`, `haut-` (devant) |
| `outils/affiche/` | Le programme qui a fabriqué ces calques : `node outils/affiche/generer.js` pour les refaire |
| `core.js` | Code partagé : données, calcul du MVP, images des agents et des maps, liaison téléphone |
| `matiere.js`, `matiere.css` | Le style Papier de l'overlay : posé sur les écrans après leur montage, sans toucher aux animations |
| `fluide.js` | La peinture liquide (WebGL 2) : le volet, le fond qui passe d'un écran à l'autre, la touche derrière l'agent du MVP et, en jeu, la couleur des équipes. Croix, logos et barres restent des aplats nets. Sans carte graphique, elle est calculée en plus petit (`?hq` garde la pleine qualité) ; sans WebGL 2, les images de `assets/matiere/` prennent le relais |
| `assets/matiere/` | Les textures de ce style : papiers et `peinture-` (en gris, la couleur est posée par le code) |
| `outils/matiere/` | Le programme qui a fabriqué ces textures : `python outils/matiere/large.py peinture` (Pillow, numpy, scipy) |
| `assets/maps/` | Une copie légère de chaque map (environ 200 Ko au lieu de 2 à 7 Mo) ; une map absente vient de valorant-api |
| `assets/agents/` | Une copie légère de chaque portrait d'agent (environ 140 Ko au lieu de 500 Ko à 1 Mo), même cadrage ; un agent absent vient de valorant-api |
| `outils/version.js` | À lancer après chaque modification d'un `.js` ou d'un `.css` : `node outils/version.js`. Il met à jour les `?v=…` des pages, pour que le navigateur ne mélange pas anciens et nouveaux fichiers après une mise en ligne |
| `outils/maps/` | Le programme qui a fabriqué ces copies, à relancer pour une nouvelle map : `python outils/maps/maps.py`, puis ajouter son nom à `MAPS_LOCAL` dans `core.js` |
| `outils/agents/` | Le programme qui a fabriqué ces portraits, à relancer pour un nouvel agent : `python outils/agents/agents.py`, puis ajouter son nom à `AGENTS_LOCAL` dans `core.js` |
| `exemple.js` | Le match inventé (NOVA contre KAIROS) de la page Aperçu, tant que la régie est vide |
| `vendor/` | GSAP 3.15.1, supabase-js 2.120.1, qrcode-generator 1.4.4 et la police Anton (licence OFL), copiés dans le dépôt : l'overlay ne dépend plus de jsDelivr (qui reste en secours) |
| `tests/run.js` | Tests dans Chromium : chaque écran, le retour au jeu, la régie (annuler, équipes enregistrées, casters, sponsors, arbre), la liaison téléphone (simulée), les équipes partagées entre appareils, le garde-fou, les logos |
| `tests/affiches.js` | Tests de la page Affiches |
| `obs.js` | Fabrique le fichier à importer dans OBS |
| `jeu.js`, `jeu.css` | Overlay de jeu : l'affichage |
| `lecture.js` | Overlay de jeu : lit la barre, le joueur observé et le tableau de Valorant sur l'image d'OBS |
| `assets/armes/` | Silhouettes des armes |
| `auto.js` | Overlay de jeu : suit la partie et la relie au match de la régie |
| `ameliorer.js`, `ameliorer-images.js` | Page Aperçu, « Améliorer la lecture » : garde des images de test pendant une vidéo, les fait vérifier et les exporte. Jamais chargés dans OBS |
| `tests/obs.js` | Tests du fichier OBS et du changement de scène |
| `tests/jeu.js` | Tests de l'overlay de jeu, avec un faux OBS et une partie simulée |
| `tests/lecture-*.js` | Tests de la lecture : clutch, pannes, porteur du spike, cadence, ligne de la régie ; `lecture-apercu.js` : la même vidéo passe par le faux OBS et par la page Aperçu, et doit donner la même chose ; `lecture-ameliorer.js` : images de test, de la vidéo jusqu'à la relecture des zips (`tests/faux-obs.js` : le faux OBS qu'on met en panne) |
| `outils/banc/` | Banc d'essai de la lecture : rejoue une vidéo de match annotée et mesure les retards et les erreurs. `relire.js` relit les zips d'« Améliorer la lecture » et calcule les taux d'erreur |

## Les affiches

`affiches.html` crée six affiches à publier. Même matière (papier froissé, papier déchiré, peinture, grand mot usé), construction différente :

- **Match day** : papier clair, le mot derrière l'agent. **Victory** : la peinture envahit tout, le mot monte devant l'agent. **Defeat** : affiche noire déchirée en deux, le mot dans la déchirure.
- **MVP** : tout le papier prend la couleur, peinture noire derrière l'agent, pseudo, ACS et K/D/A. « Reprendre le MVP de la régie » remplit tout (c'est le MVP de l'écran MVP).
- **Line-up** : cinq bandes de papier déchiré, un agent et un pseudo par bande. L'équipe se reprend depuis la régie ou les équipes enregistrées.
- **Schedule** : le programme du jour, jusqu'à six matchs, un ticket de papier par match. Une équipe connue de la régie apporte son logo.

Chacune existe en quatre **formats**, avec sa propre mise en page : story 1080×1920, 4:5 1080×1350, carré 1080×1080 et 16:9 1920×1080. Dans une story, les textes restent hors des bandes du haut et du bas, que les applis recouvrent.

- **Match** : les deux équipes, leurs logos et le tournoi, puis la date et l'heure (Match day) ou le score et le détail des maps (Victory, Defeat). « Reprendre le match suivant » et « Reprendre le match en cours » recopient ce qui est saisi dans la régie du même navigateur. Pour un résultat, l'équipe 1 est celle dont on parle : la gagnante pour Victory, la perdante pour Defeat. Dans un BO1, le score est celui de la map.
- Dans la régie, « Faire l'affiche de ce match » (Préparer › Match suivant), « Faire l'affiche du résultat » (Match › Série), « Faire l'affiche de l'équipe » et « Faire l'affiche du MVP » (Joueurs) ouvrent la page déjà remplie.
- **Agent** : les 30 agents, déjà cadrés. On peut les agrandir, les déplacer (curseurs, ou à la souris sur l'affiche) et les retourner ; le cadrage est retenu pour chaque agent. Sur Defeat, l'agent est en noir et blanc.
- **Couleur de la peinture** : bleu PRIZM par défaut, cinq autres couleurs prêtes, ou une couleur au choix.
- **Télécharger** donne un PNG. Sur téléphone, « Partager » ouvre le menu de partage si le navigateur le permet.

Sans logo, le nom de l'équipe est écrit à la place. Un logo presque tout blanc passe en noir, sinon il disparaîtrait sur le papier clair. L'affiche est gardée dans le navigateur ; rien n'est envoyé sur Internet.

Les positions de chaque affiche dans chaque format sont dans `AF_PLAN` (`affiche.js`). Après un changement qui touche au papier, à la peinture ou au grand mot, recalculer les calques : `node outils/affiche/generer.js mvp-carre` (affiche-format, voir l'en-tête du fichier).

Un nouvel agent sorti après la mise à jour du site utilise un cadrage moyen : ajouter la position de son visage dans `AF_FACE` (`affiche.js`).

## Les écrans

| Touche | Écran | Contenu |
| --- | --- | --- |
| **Avant le match** | | |
| `A` | Attente | « STARTING SOON », compte à rebours jusqu'à l'heure de début, les deux équipes |
| `C` | Casters | Un, deux ou trois cadres 16:9 transparents pour les webcams, nom et réseau sous chacun |
| `V` | Veto des maps | Les 7 étapes du veto dans l'ordre, avec le logo de l'équipe : bans en gris barrés d'une croix rouge, picks et decider en couleur avec le numéro de map |
| `P` | Présentation | Les deux logos sur des dalles inclinées face à face, les noms, la phase et le format |
| `L` | Compositions | Les 5 joueurs de chaque équipe avec l'icône de leur agent |
| `T` | Pause technique | « TECHNICAL PAUSE », ton message, la map et le score en cours |
| **Après la map** | | |
| `1` | Vainqueur map | Logo de l'équipe sur une dalle inclinée, nom qui monte lettre par lettre, « WINS THE MAP », bandeau de score |
| `2` | Stats d'équipes | Manches gagnées en attaque et en défense, pistols, first bloods, ratio K/D, ACS moyen, puis le meilleur joueur de chaque équipe. Les trois premières lignes n'apparaissent que si la mi-temps, le côté de départ et les pistols sont saisis dans la régie |
| `3` | Scoreboard | Équipes et score en tête, 10 cartes joueurs (portrait de l'agent, ACS, K/D/A), étiquette MVP, map au centre |
| `4` | MVP | Grand portrait de l'agent, nom, équipe, 6 stats (K/D/A, ACS, +/-, first bloods, puis ADR et headshots si on les a, sinon plants et defuses). Lancé depuis le scoreboard, il a sa propre transition : la caméra plonge sur la carte du MVP, le reste du tableau sort du cadre, un flash, et l'écran MVP s'ouvre depuis la carte |
| `5` | Meilleurs joueurs | 4 cartes : le plus de kills, le meilleur ACS, le plus de first bloods, le plus d'assists |
| `6` | Résumé série | Une carte par map de la série : image, score, qui l'a choisie, map à venir |
| `7` | Vainqueur série | Sur fond noir strié, « VICTORY » (« VICTOIRE » en français) passe trois fois en lettres géantes coupées par les bords, apparaît en fantôme puis se pose au centre et rétrécit doucement. Un trait de lumière à la couleur du vainqueur le traverse, éclair blanc : le logo de l'équipe apparaît, un second trait le traverse, des étincelles blanches filent autour. Puis « Vainqueur de la série », le nom lettre par lettre, le score de la série et le résultat de chaque map (en blanc les maps gagnées par le vainqueur). Un filet à la couleur du vainqueur court en bas de l'écran. Une fois posé, l'écran ne bouge plus |
| `8` | Match suivant | « Up next », phase, les deux équipes, la date et l'heure |
| `9` | Arbre du tournoi | 4 ou 8 équipes, élimination directe : les gagnants avancent tout seuls |
| **Toujours** | | |
| `0` | Retour au jeu | Overlay transparent, avec l'overlay de jeu s'il est activé |
| `R` | Rejouer | Relance l'animation de l'écran affiché |

Depuis le jeu, chaque écran entre avec sa propre animation. D'un écran à l'autre, la transition PRIZM (environ 2 s) couvre le changement toute seule. Si tu changes encore d'écran pendant qu'elle se ferme, elle continue et atterrit directement sur le dernier choisi.

Les chiffres marchent aussi en AZERTY sans Maj.

### Les webcams des casters

L'écran Casters perce un trou par caster dans son fond (1, 2 ou 3, à choisir dans Préparer › Casters). Le fichier OBS place les webcams tout seul ; si tu changes le nombre de casters, télécharge-le à nouveau. À la main, dans OBS, place les caméras **sous** la source navigateur de l'overlay :

| Casters | Taille | Positions |
| --- | --- | --- |
| 1 | 960×540 | x 480, y 312 |
| 2 | 800×450 | x 120 et 1000, y 332 |
| 3 | 560×315 | x 80, 680 et 1280, y 372 |

Les autres écrans ont un fond plein et cachent les caméras. Pendant le jeu, l'overlay est transparent : elles se verraient par-dessus la partie. Masque-les dans OBS en revenant au jeu, ou mets-les dans une scène à part avec l'overlay.

Le MVP est choisi automatiquement (meilleur ACS de l'équipe qui gagne la map), ou à la main dans la carte « Joueurs ». Les stats d'équipes et les meilleurs joueurs se calculent à partir des stats des joueurs.

## La régie

La page « Aperçu de l'overlay » de l'accueil a ses propres boutons et les mêmes touches : on y passe d'un écran à l'autre sans rien changer dans OBS ni dans la régie. La ligne « En jeu » montre l'overlay de jeu sur de vraies images de match (servies par YouTube, avec un lien vers la vidéo ; elles ne sont pas dans ce dépôt), avec les noms de la régie : round en cours, phase d'achat (avec et sans Tab), spike posé, 1 contre 3, round gagné, balles de map et de match.

**Tester avec ton match** : dans la page Aperçu, « Ouvrir une vidéo ou une capture » prend un enregistrement de Valorant en vue observateur (plein écran, sans overlay par-dessus ; MP4 conseillé ; les bandes noires et les résolutions étirées, 4:3 par exemple, sont prises en compte). L'overlay le lit comme il lit OBS : score, joueurs, spike, Tab, rounds. Un cast officiel (VCT) remplace la barre de Valorant par la sienne : il ne peut pas être lu, et la page le dit. Le fichier reste sur ton PC. « Masquer l'overlay » permet de comparer avec le jeu.

La vidéo est lue **par la même boucle que dans OBS** : même cadence, même relecture immédiate, mêmes confirmations, mêmes animations, sons et textes, même reprise après une coupure. Seule la source d'image change :

- chaque image est réduite en 1280×720 et passée en JPEG qualité 92, ce que l'overlay demande à OBS (comparé à OBS 32 : mêmes réglages de JPEG, moins d'un point d'écart moyen sur 255) ;
- « Réponse d'OBS simulée » : 25, 60 (au départ) ou 130 ms, le temps qu'OBS mettrait à donner l'image. Sous les boutons, la page affiche les lectures par seconde et le temps de réponse **mesurés**. Si le PC est chargé, l'image peut arriver plus tard que le temps choisi, et ça se voit là ;
- le frein n'est **pas simulé** : il dépend des images sautées par OBS, qu'une vidéo ne donne pas ;
- les équipes, les joueurs, les logos et les couleurs sont ceux de la régie ouverte dans le même navigateur, et suivent ses changements. Sans régie, c'est le match d'exemple, et la page l'écrit ;
- en pause, le match s'arrête avec la vidéo. Après un saut ou un retour au début, l'overlay repart de ce qu'il voit : un spike déjà posé ou un score différent ne déclenche ni affiche ni son. Ce qui se passe dans la première seconde après un saut n'est pas annoncé non plus.

**Améliorer la lecture** : ce bouton apparaît dès qu'une vidéo est ouverte. Il sert à fabriquer des images de test à partir de tes matchs.

1. Clique dessus et laisse la vidéo tourner. Pour chaque information (score, chrono, spike, porteur, morts, vie, ultimes, agents, joueur observé, bas de l'écran, Tab), la page garde au plus 17 cas : 13 douteux ou contradictoires et 4 pris au hasard. La lecture ne ralentit pas.
2. « Vérifier » montre chaque cas : l'image, ce qui a été lu, et « Juste » (J), « Corriger » (C) ou « Illisible » (I). La flèche gauche revient en arrière. On peut s'arrêter quand on veut.
3. « Exporter » demande la map et télécharge un zip, ou plusieurs de moins de 25 Mo : images PNG en pleine résolution, lectures, corrections, moment de la vidéo.

Tout reste sur le PC. L'image est noire partout où la lecture ne regarde pas : noms des joueurs, chat, liste des kills, décor. Deux limites : le tableau (Tab) est à moitié transparent, un pseudo du décor peut se voir derrière une ligne, donc seules les lignes validées à la main sont exportées ; sous les trois derniers portraits de droite, un bout de la liste des kills (trois lettres au plus) peut rester. Garde ces zips pour toi : ils ne vont pas dans ce dépôt, qui est public.

`node outils/banc/relire.js dossier-des-zips` relit ces images avec le code d'aujourd'hui et donne les taux d'erreur, avant et après. Les matchs notés dans `outils/banc/matchs-finaux.txt` sont gardés pour le test final : ils ne sont montrés qu'avec `--final`.

Sur ordinateur, l'antenne (aperçu et choix de l'écran) reste à gauche ; à droite, quatre onglets : Préparer, Match, Joueurs, Réglages. Sur téléphone, l'antenne est un cinquième onglet, dans une barre en bas ; au-dessus, une ligne rappelle l'écran affiché et garde « Rejouer » et « Retour au jeu » à portée de pouce. L'onglet ouvert est retenu. L'écran à l'antenne est en noir plein (blanc en mode sombre). Les autres sont **verts** quand leur transition est prête, **rouges** sinon : changer à ce moment-là donne le volet de base. La régie suit le mode clair ou sombre de l'appareil.

- **Antenne** : les écrans dans l'ordre de la soirée, par moment (avant le match, après chaque map, fin de la série). Dans cet ordre, chaque écran a sa transition vers le suivant (voir plus haut). La pause technique se lance à tout moment. Sur ordinateur, la lettre ou le chiffre dans le coin de chaque bouton est son raccourci clavier.
- **Préparer** : les équipes (nom, tag, logo, couleur) ; l'heure de début ou un raccourci « 5, 10, 15 min » pour le compte à rebours ; les casters (1, 2 ou 3) ; les sponsors ; le veto (qui commence, une map par étape selon le BO) avec un bouton qui remplit la série avec les maps jouées et leurs picks ; le match suivant (équipes, logos facultatifs, phase, date, heure) pour l'écran « Next match » ; l'arbre du tournoi.
- **Annuler** (en haut, ou Ctrl+Z ; Ctrl+Y rétablit) : revient sur les derniers changements du match. Un nom tapé compte pour un seul changement. L'écran à l'antenne ne bouge pas.
- **Équipes enregistrées** : « Enregistrer » garde le nom, le tag, le logo, la couleur et les joueurs d'une équipe ; la liste au-dessus du nom la remet d'un côté ou de l'autre. Leur nom suffit pour retrouver leur logo dans le match suivant et l'arbre. Elles sont les mêmes sur tous les appareils reliés à la salle : une équipe ajoutée, modifiée ou supprimée sur l'un l'est aussi sur les autres, avec la version la plus récente. L'overlay en garde une copie. Pour qu'un appareil se mette à jour, il faut que l'overlay ou une autre régie soit ouvert en même temps que lui.
- **Sponsors** : quatre logos au plus. En jeu, un à la fois en haut à droite, au-dessus des kills de Valorant, il change toutes les 20 s (« En jeu : Masqués » les retire). Tous ensemble sur Attente et Pause. Un logo clair est posé sur du papier noir, les autres sur du papier clair.
- **Arbre du tournoi** : les noms du premier tour et les scores. Quand le match en cours y est, un bouton y reporte le score de la série.
- **Map en cours** : le numéro de la map, son nom et le score avec des boutons − / +. En dessous, « Mi-temps et pistols » (facultatif) : le score à la mi-temps, l'équipe en attaque en première mi-temps et les pistols gagnés, pour l'écran Stats d'équipes.
- **Série** : le format (BO1, BO3, BO5) et une ligne par map (nom, score, pick). Une map compte dès qu'une équipe a 13 rounds ou plus : le score de la série se calcule tout seul. « Passer à la map suivante » remet les stats des joueurs à zéro en gardant pseudos et agents.
- **Joueurs** : un tableau par équipe sur ordinateur ; sur téléphone, une ligne par joueur à toucher pour modifier. **« Remplir depuis une photo »** lit le tableau de fin de partie (onglet Scoreboard du jeu) : prends une photo, choisis une image, ou colle une capture avec Ctrl+V sur ordinateur. La lecture se fait dans le navigateur (rien n'est envoyé à un serveur ; le moteur de lecture, quelques Mo, se télécharge à la première utilisation). Chaque ligne lue est rattachée au joueur dont le pseudo ressemble le plus, et tu vérifies avant d'appliquer : ACS, kills, morts, assists, first bloods, plants, defuses, avec les cases illisibles surlignées et un menu pour changer le joueur. Une capture d'écran se lit presque parfaitement ; une photo de l'écran marche si elle est nette, bien droite et cadrée sur le tableau, mais demande plus de corrections.
- **Garde-fou** : « Vainqueur map » demande confirmation tant que la map n'est pas finie (13 rounds et pas d'égalité), « Vainqueur série » tant que la série n'est pas finie. Sinon l'écran annoncerait le mauvais vainqueur.
- **Stats par map** : chaque map garde ses stats de joueurs. Changer de map (boutons Map 1, 2, 3… ou « Passer à la map suivante ») range celles de la map quittée et ramène celles de la map choisie. Dans « Joueurs », « Stats calculées sur » : la map en cours, ou toute la série (kills, morts, assists, first bloods additionnés ; ACS pondéré par les rounds joués). Les écrans MVP et Meilleurs joueurs suivent ce choix.
- **Réglages** : événement, message de pause, style de l'overlay (Papier ou Sombre), couleur, fond (style Sombre), langue des écrans (anglais ou français) et son des transitions ; liaison téléphone (avec un QR code pour ouvrir la régie sur un téléphone) ; scènes OBS ; sauvegarde. Si le navigateur refuse d'enregistrer (mémoire pleine, navigation privée), la régie le signale : exporte alors tes données.

Les portraits des agents et les images des maps viennent de valorant-api.com (les maps ont une copie légère dans `assets/maps/`). Il suffit d'écrire le nom de l'agent ou de la map.

## Couleurs, langue et son

La couleur d'accent se choisit dans « Réglages → Événement » de la régie : Cobalt (par défaut), Glace, Volt, Ambre, Magenta, Blanc, ou n'importe quelle couleur avec le sélecteur. L'overlay change de couleur en direct, sans relancer l'animation. Chaque équipe a aussi sa couleur (« Préparer → Équipes ») : bleu et rouge par défaut, à changer si une équipe porte d'autres couleurs.

Les textes des écrans sont en anglais par défaut, ou en français (« Réglages → Événement → Langue des écrans »).

« Réglages → Événement → Son » : **Coupé**, **Écrans** (volet, entrées et sorties, victoire de map et de série, MVP, bans, cartes, chiffres) ou **Écrans et jeu** (en plus : arrivée de l'overlay de jeu, changement de côté, score, joueur éliminé, 1 contre X, round gagné, balle de map et de match). Le spike n'a pas de son, le jeu a déjà le sien. Le son est coupé dans l'aperçu de la régie. Dans OBS, coche « Contrôler l'audio via OBS » dans la source navigateur pour régler son volume.

Les sons sont dans `assets/sons/` (`volet.ogg`, `score.ogg`…). Pour en changer un, remplace le fichier en gardant son nom ; s'il manque, un son simple fabriqué par le navigateur prend sa place. Chaque son démarre avec son animation, le choc doit donc tomber au bon moment : `volet` 1,18 s (la vague repart à 1,76 s), `victoire-serie` 2,1 s, `victoire-map` 0,22 s, `round-gagne`, `clutch` et `balle-de-match` 0,28 s, `cote` 0,28 s puis 2,05 s, `score` 0,46 s. `entree` et `sortie` suivent deux vagues, à 0,25 s et 0,83 s.

Ce sont des bruitages, sans musique, mixés à partir d'enregistrements libres de droits (CC0) : VCSL, VSCO 2 CE et des collections de bruitages CC0.

## Mise en ligne (GitHub Pages)

1. Sur GitHub : **Settings → Pages → Source : Deploy from a branch → `main` / `(root)`**.
2. Le site est servi à `https://<ton-compte>.github.io/prizm-cast/`.

L'overlay marche aussi en local (double-clic sur le fichier), mais la liaison avec le téléphone demande que les fichiers soient en ligne.

## Dans OBS

### Tout installer d'un coup

Dans la régie, « Réglages → OBS » (ou « Installer dans OBS » sur l'accueil), « Télécharger le fichier OBS ». Puis dans OBS :

1. **Collection de scènes → Importer**, et choisis ce fichier. Tes scènes actuelles restent dans leur propre collection.
2. Dans le même menu, sélectionne **PRIZM Cast**.
3. Double-clique sur « Webcam caster 1 », « Webcam caster 2 »… pour choisir les caméras.

Le fichier contient une scène par moment, avec le même overlay partout :

| Scène | Contenu | Écrans de l'overlay |
| --- | --- | --- |
| Jeu | Valorant + overlay | Retour au jeu (avec l'overlay de jeu s'il est affiché) |
| Attente | Overlay | Attente, Pause |
| Présentation | Overlay | Veto, Présentation, Compositions |
| Casters | Les webcams à leur place (1 à 3) + overlay | Casters |
| Résultats | Overlay | Vainqueurs, stats, scoreboard, MVP, série, match suivant |

Change les noms dans la régie **avant** de télécharger le fichier. Une case vide : pas de scène pour ce moment, OBS reste sur celle du jeu. Le même nom deux fois : une seule scène pour les deux. Tu peux ajouter ce que tu veux dans chaque scène (musique d'attente, logo de sponsor…), au-dessus de l'overlay : ses écrans ont un fond plein.

Le fichier règle aussi le son du PC et le micro par défaut. L'overlay est déjà lié à ta salle, a le droit de changer de scène, et la régie retient les noms des scènes. Il est fait pour un canevas de 1920×1080 (Paramètres → Vidéo). Si tu changes de salle, change aussi l'adresse de la source « Overlay PRIZM », ou importe un nouveau fichier. Ne partage pas ce fichier : il contient ton code de salle (et le mot de passe WebSocket d'OBS, si tu l'as rempli).

### Overlay de jeu automatique

Pendant la partie, l'overlay lit lui-même l'écran d'observateur de Valorant sur l'image d'OBS, dix fois par seconde, et une fois de plus dès que quelque chose change (moins si OBS met du temps à donner l'image, ou s'il saute des images, pour ne pas charger le PC). Rien à installer, rien à payer, aucun accès au jeu : seulement l'image. À faire sur le PC de l'**observateur**, celui dont l'OBS capture Valorant.

1. Dans OBS : **Outils → Paramètres du serveur WebSocket**, coche « Activer le serveur WebSocket » (OBS 28 ou plus récent).
2. « Afficher les informations de connexion », copie le mot de passe et colle-le dans la régie, « Réglages → OBS ».
3. Télécharge le fichier OBS et importe-le. Si PRIZM Cast est déjà dans OBS : « Copier l'adresse de l'overlay », et colle-la dans la source « Overlay PRIZM ».

« Overlay de jeu » s'allume tout seul dans la régie (sous les écrans). La ligne en dessous dit ce qui est lu, ou ce qui bloque. Dans tous ces cas, la lecture repart toute seule dès que c'est réglé :

| La régie affiche | Ce qui se passe |
| --- | --- |
| OBS ne répond pas | OBS est fermé, ou son serveur WebSocket est coupé |
| OBS ne répond plus | OBS est ouvert mais figé |
| OBS n'est pas prêt | OBS démarre ou change de collection de scènes |
| Pas de capture du jeu dans OBS | Aucune source de capture dans OBS |
| La source « Valorant » d'OBS ne donne pas d'image | La source existe, mais le jeu n'est pas lancé ou pas capturé |
| Jeu hors de l'écran | Alt+Tab ou jeu réduit : l'overlay garde la dernière image |
| Pas lu en ce moment : … | Une partie de l'écran n'est pas lue, le reste continue |
| La lecture a planté | Un bug : elle redémarre seule. Si ça dure, actualise la source dans OBS |

Juste en dessous, la régie donne la cadence réelle, par exemple « 10,0 lectures/s, OBS répond en 32 ms en moyenne. Frein actif (rendu), encore 24 s. 2 freins depuis le lancement, 36 s au total » :

- la cadence et le temps de réponse d'OBS sont mesurés sur les 5 dernières secondes ;
- le frein s'active quand OBS saute des images, au **rendu** (carte graphique chargée) ou à l'**encodage** : la lecture reprend alors l'ancienne cadence pendant le temps indiqué ;
- un frein prolongé compte pour un seul. Le compte repart de zéro quand la source est actualisée dans OBS. Avec `&cadence=ancienne`, les freins sont comptés mais ne changent rien, la cadence est déjà réduite.

**Revenir à l'ancienne cadence** (si OBS saute des images) : dans OBS, propriétés de la source « Overlay PRIZM », ajoute `&cadence=ancienne` à la fin de l'adresse. Enlève-le pour revenir à la cadence normale.

| Lu à l'image | Déduit |
| --- | --- |
| Score, chrono, spike posé, porteur du spike | Numéro du round, round gagné, balle de map ou de match |
| Agents, vie, éliminés, ultimes prêts, joueur observé | Nom des joueurs (d'après les agents des compos), 1 contre plusieurs |
| Joueur observé (bas de l'écran) | Vie exacte, argent, charges des compétences, points d'ultime |
| Tableau des scores (Tab), quand l'observateur l'ouvre | Argent, arme, bouclier, points d'ultime (4/8) et kills, morts, assists des dix joueurs, rounds précédents |
| Barre rouge (attaque) ou verte (défense) | Côté de chaque équipe, même après la mi-temps |

La régie se remplit aussi : score de la map, mi-temps, pistols, première équipe en attaque, et passage à la map suivante quand une nouvelle partie commence. Tout reste modifiable à la main. Elle doit être ouverte quelque part (téléphone ou PC) pour enregistrer le score.

À savoir :

- Mets les **agents** dans les compositions avant la map : c'est comme ça que l'overlay retrouve les noms et place les équipes. Sans eux, il affiche le nom des agents. Équipes dans le mauvais sens : « Inverser les équipes ».
- Valorant en 16:9 (1920×1080 conseillé ; en résolution étirée, l'overlay retrouve la barre tout seul en une à deux secondes), avec l'affichage d'observateur d'origine visible. Ne mets rien par-dessus la barre du haut dans le jeu ; dans OBS, tu peux.
- **Argent et armes des dix joueurs** : Valorant ne les montre que dans le tableau. Pendant la phase d'achat, l'observateur appuie un instant sur **Tab** : l'overlay recouvre le tableau par un panneau « Phase d'achat », puis garde ces infos dans les cartes jusqu'à la fin du round.
- **Kills, morts, assists** : lus dans Tab. Dans le panneau « Phase d'achat », chaque équipe est classée comme dans Valorant, le plus de kills en haut (à égalité : moins de morts, puis plus d'assists). Ils s'affichent aussi sur la carte d'un joueur mort et remplissent les stats de la régie ; entre deux Tab, seules les morts vues à l'écran s'ajoutent. L'ACS, les first bloods, les plants et les defuses se remplissent toujours en fin de map (« Remplir depuis une photo »).
- **Maps et tournoi** : tout en haut à gauche, les maps de la série (jouée : score et logo du vainqueur ; en cours et suivantes : logo de l'équipe qui l'a choisie ; decider ; en Bo5, les scores laissent la place aux cinq noms) ; à droite, le tournoi et la phase.
- **Ultimes** : un rond à côté du portrait, un segment par point, tout jaune quand il est prêt. Tab les donne pour les dix joueurs ; entre deux Tab, seul le joueur observé est mis à jour.
- **Rounds précédents** : en bas du panneau « Phase d'achat », une ligne par équipe. L'icône dit comment le round a été gagné : crâne (élimination), éclat (explosion), pince (désamorcé), sablier (temps écoulé). Tab les donne tous, même si l'overlay est lancé en cours de map ; case sans icône : pas pu lire. Pas de lecture en prolongation, seulement les rounds vus en direct.
- **Compétences** : lues sur le joueur observé, puis retenues. Passe d'un joueur à l'autre pendant l'achat pour les avoir toutes.
- **Changement de côté** : au round 13 et à chaque round de prolongation, une affiche montre les deux camps s'échanger au début des achats ; « Attaque » et « Défense » restent ensuite sous chaque équipe jusqu'au début du round.
- **Alt+Tab, menu, OBS qui perd le jeu** : l'overlay garde la dernière image, 2 minutes au plus. Il part tout de suite si tu lances un écran, et 5 secondes après la fin d'une map.
- Le mot de passe d'OBS reste sur ton PC : dans ce navigateur, dans le fichier OBS et dans l'adresse de la source. Il n'est jamais envoyé dans la salle. Ne partage pas le fichier ni cette adresse.

### À la main

1. Ajoute une **source navigateur** : URL `…/overlay.html`, largeur `1920`, hauteur `1080`, 60 FPS.
2. Le QR code de liaison s'affiche sur l'overlay. Scanne-le avec ton téléphone : la régie s'ouvre déjà liée.
3. Une fois le téléphone connecté, le QR disparaît. Touche `P` (clic droit sur la source → Interagir) pour le réafficher.

**Ne montre jamais le code de salle à l'écran pendant le live.** Toute personne qui le connaît peut piloter ton overlay. En cas de doute, change de salle dans « Réglages → Liaison téléphone » de la régie. L'écran du QR ne s'affiche tout seul que si OBS n'est ni en direct ni en enregistrement, se retire au bout de 2 minutes, et disparaît dès que le direct ou l'enregistrement démarre. Le QR est aussi dans la régie (« Réglages → Liaison téléphone »).

L'overlay garde le dernier état du match et le renvoie à chaque régie qui se connecte. Une régie neuve (autre téléphone, navigation privée, ou Safari qui a vidé ses données après 7 jours sans visite) récupère donc le match au lieu de l'écraser avec un match vide.

### Changer de scène tout seul

Tu pilotes tout depuis la régie : quand tu affiches un écran, OBS passe sur la scène de ce moment. Le changement se fait quand l'image est couverte. Les webcams ne sont donc visibles que sur l'écran Casters. Le fichier OBS règle tout cela pour toi. Pour le faire à la main :

1. Fais une scène par moment. Ajoute **la même** source navigateur dans toutes (« Ajouter une source existante »), et décoche « Arrêter la source quand elle n'est pas visible ».
2. Dans les propriétés de la source navigateur : « Permissions de la page » sur **Accès avancé**.
3. Dans la régie, « Réglages → OBS » : le nom des scènes (la liste se remplit quand l'overlay tourne dans OBS), puis « Changer de scène tout seul » : « Oui ». La régie signale les scènes absentes d'OBS.

Utilise la transition « Coupe » dans OBS.

### Si la liaison ne marche plus

La liaison passe par un projet Supabase en offre gratuite. Supabase met en pause les projets gratuits sans activité de base de données pendant 7 jours (la liaison seule n'en crée pas). Trois choses évitent la surprise le soir du match :

- chaque matin, GitHub vérifie que le projet répond (`.github/workflows/liaison.yml`) et envoie un e-mail au propriétaire du dépôt s'il est en pause ;
- la régie affiche un bandeau si le projet est en pause, avec le lien pour le relancer (« Resume project », quelques minutes) ;
- sans la liaison, la régie marche quand même sur le PC du cast, ouverte **dans OBS** : Docks › Docks de navigateur personnalisés, avec l'adresse de la régie.

GitHub arrête ce contrôle après 60 jours sans changement dans le dépôt : il prévient par e-mail, un clic le remet en route.

**Vérifier avant un match** : Réglages › Liaison téléphone › « Tester la liaison ». La régie affiche, avec un point vert, orange ou rouge :

- le serveur Supabase : actif, en pause ou injoignable, et son temps de réponse ;
- la salle : connectée ou non ;
- l'overlay : s'il répond, et en combien de temps (un overlay connecté qui ne répond pas a une ancienne version : « Actualiser » la source dans OBS) ;
- les autres régies ouvertes dans la salle ;
- la taille du match et du logo le plus lourd, face à la limite de 256 Ko par message ;
- le pic de messages par seconde envoyés par cette régie, face à la limite de 100 par seconde ;
- la dernière erreur de Supabase, en clair (trop de connexions, trop de messages, projet en pause…).

Les limites affichées sont celles du plan gratuit, pour tout le projet Supabase. Le total de messages du mois (2 millions en gratuit) n'est visible que dans le tableau de bord Supabase : le lire depuis le site demanderait une clé d'administration, qui ne doit jamais être dans une page publique.

Si la régie et OBS tournent sur le même PC (même navigateur), ils se synchronisent aussi sans internet.

Dès que rien ne bouge à l'image, l'overlay prépare les autres écrans : il charge leurs photos et dessine leurs papiers, une fois, pour n'avoir plus qu'à les recopier quand l'écran arrive.

Les images de valorant-api sont très grandes (jusqu'à 3840×2160). L'overlay décode chacune une seule fois, la recadre à la taille affichée, puis la libère, et vide la mémoire de chaque écran qu'il retire : il peut enchaîner les écrans sans s'alourdir, y compris sur téléphone. L'aperçu dans la régie tourne en demi-résolution sur ordinateur. **Sur téléphone et tablette, la régie ne fait jamais tourner l'overlay** : Safari ferme tout l'onglet quand la mémoire déborde (« Un problème récurrent est survenu »), et l'overlay animé y suffisait. Le bouton « Ouvrir l'aperçu » l'ouvre à part, dans un nouvel onglet, en mode léger (images au tiers, sans animations d'ambiance ni transitions à deux écrans) : il suit la régie en direct, et s'il plante, la régie continue.

## Options d'URL de l'overlay

| Option | Effet |
| --- | --- |
| `?room=CODE` | Force la salle de liaison |
| `?preview=1` | Faux fond de jeu, sans liaison (pour tester) |
| `?clear=1` | Avec `preview`, enlève le faux fond |
| `?screen=scoreboard` | Écran affiché au chargement (`soon`, `intro`, `veto`, `rosters`, `casters`, `pause`, `winner`, `scoreboard`, `mvp`, `teamstats`, `leaders`, `maps`, `series`, `next`, `arbre`) |
| `#…&cadence=ancienne` | À la fin de l'adresse dans OBS : lecture du jeu plus espacée, sans relecture immédiate |
| `?debug=mvp&t=in` | Animation en pause, pour capturer des images (`t=out` pour la sortie) |

## Tests

```
python3 -m http.server 8765 &
npm install --no-save playwright && npx playwright install chromium
node tests/run.js
node tests/affiches.js
node tests/obs.js
node tests/jeu.js
for t in tests/lecture-*.js; do node $t; done
```

Ils vérifient chaque écran (en anglais et en français), le retour au jeu depuis chaque écran, la liaison téléphone (avec un faux serveur), le refus des logos piégés, le garde-fou du vainqueur, les stats gardées par map, une régie vide, l'annulation et les équipes enregistrées. GitHub les lance à chaque push (onglet Actions).

## Sauvegarde

La régie garde tout dans le navigateur. « Réglages → Sauvegarde » exporte ou importe un fichier JSON (pratique pour préparer les équipes à l'avance), et « Tout vider » repart d'un match vide.

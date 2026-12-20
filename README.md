# PRIZM Cast : overlays avant et après match

Overlays de cast Valorant (sources navigateur OBS 1920×1080) avec une régie web pour les piloter.

Les écrans liés à une map (vainqueur de map, scoreboard, MVP, stats d'équipes, meilleurs joueurs, pause technique) posent l'image de cette map en fond, assombrie. Les autres (avant le match, résumé et vainqueur de série, match suivant) ont un fond au choix dans la régie (Réglages › Événement) : Prisme (faisceaux de lumière inclinés, par défaut), Tactique (grille et radar qui balaie), Typo (le nom de l'événement en très grand, qui défile), Agent (un agent au choix en grand), Line-up (sept agents en silhouette) ou Sobre. Tous gardent le logo PRIZM en filigrane et les trois traits d'accent du coin bas droit. Tant qu'un écran reste à l'antenne, le fond vit doucement : il dérive très lentement, un reflet le traverse toutes les dix secondes environ, de petites poussières montent le long de la pente, les traits du coin respirent et un trait court sur le filet du haut. Ces animations ne repartent pas de zéro quand on modifie une donnée dans la régie. L'équipe A est toujours en bleu, l'équipe B en rouge, et le vainqueur en vert. Tout reprend l'angle des lettres du logo (20°) : le fond entre et sort en biais avec un filet de la couleur d'accent, les dalles, cartes et stats s'ouvrent le long de cette coupe, et les noms montent lettre par lettre en suivant la même pente. Entre deux écrans, un volet de lamelles inclinées couvre l'écran, le logo PRIZM s'y écrit, puis le volet se rouvre sur l'écran suivant.

Certains enchaînements ont leur propre transition, sans volet, parce que les deux écrans partagent quelque chose :

| De → vers | Ce qui se passe |
|---|---|
| Vainqueur map → Scoreboard | Le logo du vainqueur et le score montent à leur place dans le bandeau du scoreboard, le fond ne bouge pas, les cartes arrivent dessous |
| Scoreboard → MVP | La caméra plonge sur la carte du MVP, le reste du tableau sort du cadre, un flash, et l'écran MVP s'ouvre depuis la carte |
| Scoreboard ⇄ Stats d'équipes | Le bandeau (logos, noms, score) et le fond restent immobiles, seul le contenu entre les deux change |
| Présentation → Compositions | Les logos et les noms des équipes glissent jusqu'en tête de leur colonne de joueurs |
| Résumé série → Vainqueur série | Les maps se replient sur la diagonale du centre, les portes du vainqueur se ferment dessus, puis l'animation de victoire les rouvre |

Si on change d'écran pendant une de ces transitions, elle s'arrête proprement et le volet habituel prend le relais.

| Fichier | Rôle |
| --- | --- |
| `index.html` | Page d'accueil avec les liens |
| `overlay.html` | L'overlay à mettre dans OBS (fond transparent) |
| `control.html` | La régie (PC ou téléphone) |
| `core.js` | Code partagé : données, calcul du MVP, images des agents et des maps, liaison téléphone |

## Les écrans

| Touche | Écran | Contenu |
| --- | --- | --- |
| **Avant le match** | | |
| `A` | Attente | « STARTING SOON », compte à rebours jusqu'à l'heure de début, les deux équipes |
| `P` | Présentation | Les deux logos sur des dalles inclinées face à face, les noms, la phase et le format |
| `V` | Veto des maps | Les 7 étapes du veto dans l'ordre, avec le logo de l'équipe : bans en gris barrés d'une croix rouge, picks et decider en couleur avec le numéro de map |
| `L` | Compositions | Les 5 joueurs de chaque équipe avec l'icône de leur agent |
| `C` | Casters | Deux cadres 16:9 transparents pour les webcams, nom et réseau sous chacun |
| `T` | Pause technique | « TECHNICAL PAUSE », ton message, la map et le score en cours |
| **Après la map** | | |
| `1` | Vainqueur map | Logo de l'équipe sur une dalle inclinée, nom qui monte lettre par lettre, « WINS THE MAP », bandeau de score |
| `2` | Scoreboard | Équipes et score en tête, 10 cartes joueurs (portrait de l'agent, ACS, K/D/A), étiquette MVP, map au centre |
| `3` | MVP | Grand portrait de l'agent, nom, équipe, 6 stats (K/D/A, ACS, +/-, first bloods, puis ADR et headshots si on les a, sinon plants et defuses). Lancé depuis le scoreboard, il a sa propre transition : la caméra plonge sur la carte du MVP, le reste du tableau sort du cadre, un flash, et l'écran MVP s'ouvre depuis la carte |
| `4` | Stats d'équipes | Manches gagnées en attaque et en défense, pistols, first bloods, ratio K/D, ACS moyen, puis le meilleur joueur de chaque équipe. Les trois premières lignes n'apparaissent que si la mi-temps, le côté de départ et les pistols sont saisis dans la régie |
| `5` | Meilleurs joueurs | 4 cartes : le plus de kills, le meilleur ACS, le plus de first bloods, le plus d'assists |
| `6` | Résumé série | Une carte par map de la série : image, score, qui l'a choisie, map à venir |
| `7` | Vainqueur série | Une vraie célébration : un faisceau se charge sur la diagonale, flash, deux portes s'ouvrent, le logo du vainqueur s'écrase au centre (onde de choc, éclats, l'écran tremble), puis son nom, le score de la série et le résultat de chaque map. Tant qu'il reste à l'antenne : confettis aux couleurs du vainqueur, rayons qui tournent lentement, reflet sur le nom |
| `8` | Match suivant | « Up next », phase, les deux équipes, la date et l'heure |
| **Toujours** | | |
| `0` | Retour au jeu | Overlay transparent |
| `R` | Rejouer | Relance l'animation de l'écran affiché |

Depuis le jeu, chaque écran entre avec sa propre animation. D'un écran à l'autre, la transition PRIZM (environ 2 s) couvre le changement toute seule. Si tu changes encore d'écran pendant qu'elle se ferme, elle continue et atterrit directement sur le dernier choisi.

Les chiffres marchent aussi en AZERTY sans Maj.

### Les webcams des casters

L'écran Casters perce deux trous dans son fond. Dans OBS, place les caméras **sous** la source navigateur de l'overlay :

| Caméra | Taille | Position |
| --- | --- | --- |
| Caster 1 | 800×450 | x 120, y 332 |
| Caster 2 | 800×450 | x 1000, y 332 |

Les autres écrans ont un fond plein et cachent les caméras. Pendant le jeu, l'overlay est transparent : elles se verraient par-dessus la partie. Masque-les dans OBS en revenant au jeu, ou mets-les dans une scène à part avec l'overlay.

Le MVP est choisi automatiquement (meilleur ACS de l'équipe qui gagne la map), ou à la main dans la carte « Joueurs ». Les stats d'équipes et les meilleurs joueurs se calculent à partir des stats des joueurs.

## La régie

Sur téléphone et tablette, la régie n'est plus une longue liste : une barre en bas donne cinq onglets (Écrans, Avant, Match, Joueurs, Réglages) et n'affiche qu'une section à la fois. Au-dessus, une ligne rappelle l'écran affiché et garde « Rejouer » et « Retour au jeu » à portée de pouce. L'onglet ouvert est retenu. Sur ordinateur, tout reste sur une page en deux colonnes.

- **À l'écran** (onglet Écrans) : les écrans numérotés dans l'ordre de la soirée. Avant le match : 1 Attente, 2 Casters, 3 Présentation, 4 Veto, 5 Compositions (la pause technique, sans numéro, se lance à tout moment). Après chaque map : 6 Vainqueur map, 7 Scoreboard, 8 MVP, 9 Stats d'équipes, 10 Meilleurs joueurs. Fin de la série : 11 Résumé, 12 Vainqueur série, 13 Match suivant. Sur ordinateur, la petite touche en haut à droite de chaque bouton est son raccourci clavier.
- **Avant le match** (repliable une fois la partie lancée) : l'heure de début ou un raccourci « dans 5, 10, 15 min » pour le compte à rebours ; le veto (qui commence, une map par étape selon le BO) avec un bouton qui remplit la série avec les maps jouées et leurs picks ; les deux casters ; le message de pause.
- **Map en cours** : le numéro de la map, son nom et le score avec des boutons − / +. En dessous, « Mi-temps et pistols » (facultatif) : le score à la mi-temps, l'équipe en attaque en première mi-temps et les pistols gagnés, pour l'écran Stats d'équipes.
- **Série** : le format (BO1, BO3, BO5) et une ligne par map (nom, score, pick). Une map compte dès qu'une équipe a 13 rounds ou plus : le score de la série se calcule tout seul. « Passer à la map suivante » remet les stats des joueurs à zéro en gardant pseudos et agents.
- **Joueurs** : une ligne par joueur avec son résumé ; touche une ligne pour modifier. **« Remplir depuis une photo du tableau »** lit le tableau de fin de partie (onglet Scoreboard du jeu) : prends une photo, choisis une image, ou colle une capture avec Ctrl+V sur ordinateur. La lecture se fait dans le navigateur (rien n'est envoyé à un serveur ; le moteur de lecture, quelques Mo, se télécharge à la première utilisation). Chaque ligne lue est rattachée au joueur dont le pseudo ressemble le plus, et tu vérifies avant d'appliquer : ACS, kills, morts, assists, first bloods, plants, defuses, avec les cases illisibles surlignées et un menu pour changer le joueur. Une capture d'écran se lit presque parfaitement ; une photo de l'écran marche si elle est nette, bien droite et cadrée sur le tableau, mais demande plus de corrections.
- **Matchs de test** (Réglages) : trois vrais matchs de 2026 pour voir les écrans avec de vraies données : BO1 G2 Esports contre ZETA DIVISION (Red Bull Home Ground), BO3 Sentinels contre FNATIC (SEN City Classic), BO5 LOUD contre Team Vitality (grande finale des Champions). Équipes, logos, veto, scores, mi-temps, pistols et stats de la dernière map. Les casters, le match suivant et le compte à rebours restent tels quels.
- **Match suivant** : les deux équipes, la phase, la date et l'heure, pour l'écran « Up next ».
- **Réglages** (repliés) : équipes et logos, événement et couleur, liaison téléphone, sauvegarde.

Les portraits des agents et les images des maps viennent de valorant-api.com. Il suffit d'écrire le nom de l'agent ou de la map.

## Couleur

La couleur d'accent se choisit dans « Réglages → Événement » de la régie : Cobalt (par défaut), Glace, Volt, Ambre, Magenta, Blanc, ou n'importe quelle couleur avec le sélecteur. L'overlay change de couleur en direct, sans relancer l'animation.

## Mise en ligne (GitHub Pages)

1. Sur GitHub : **Settings → Pages → Source : Deploy from a branch → `main` / `(root)`**.
2. Le site est servi à `https://<ton-compte>.github.io/prizm-cast/`.

L'overlay marche aussi en local (double-clic sur le fichier), mais la liaison avec le téléphone demande que les fichiers soient en ligne.

## Dans OBS

1. Ajoute une **source navigateur** : URL `…/overlay.html`, largeur `1920`, hauteur `1080`, 60 FPS.
2. Le QR code de liaison s'affiche sur l'overlay. Scanne-le avec ton téléphone : la régie s'ouvre déjà liée.
3. Une fois le téléphone connecté, le QR disparaît. Touche `P` (clic droit sur la source → Interagir) pour le réafficher.

**Ne montre jamais le code de salle à l'écran pendant le live.** Toute personne qui le connaît peut piloter ton overlay. En cas de doute, change de salle dans « Réglages → Liaison téléphone » de la régie.

Si la régie et OBS tournent sur le même PC (même navigateur), ils se synchronisent aussi sans internet.

Les images de valorant-api sont très grandes (jusqu'à 3840×2160). L'overlay décode chacune une seule fois, la recadre à la taille affichée, puis la libère, et vide la mémoire de chaque écran qu'il retire : il peut enchaîner les écrans sans s'alourdir, y compris sur téléphone. L'aperçu dans la régie tourne en demi-résolution sur ordinateur. **Sur téléphone et tablette, la régie ne fait jamais tourner l'overlay** : Safari ferme tout l'onglet quand la mémoire déborde (« Un problème récurrent est survenu »), et l'overlay animé y suffisait. Le bouton « Ouvrir l'aperçu dans un nouvel onglet » l'ouvre à part, en mode léger (images au tiers, sans animations d'ambiance ni transitions à deux écrans) : il suit la régie en direct, et s'il plante, la régie continue.

## Options d'URL de l'overlay

| Option | Effet |
| --- | --- |
| `?room=CODE` | Force la salle de liaison |
| `?preview=1` | Faux fond de jeu, sans liaison (pour tester) |
| `?clear=1` | Avec `preview`, enlève le faux fond |
| `?screen=scoreboard` | Écran affiché au chargement (`soon`, `intro`, `veto`, `rosters`, `casters`, `pause`, `winner`, `scoreboard`, `mvp`, `teamstats`, `leaders`, `maps`, `series`, `next`) |
| `?debug=mvp&t=in` | Animation en pause, pour capturer des images (`t=out` pour la sortie) |

## Sauvegarde

La régie garde tout dans le navigateur. « Réglages → Sauvegarde » exporte ou importe un fichier JSON (pratique pour préparer les équipes à l'avance), et charge des données d'exemple.

## Sources des matchs de test

Les données des matchs de test (`presets.js`) viennent de vlr.gg, via le jeu de données public [RkTcaster/vlr-scraper](https://github.com/RkTcaster/vlr-scraper). Les logos (`assets/teams/`) viennent de [lootmarket/esport-team-logos](https://github.com/lootmarket/esport-team-logos) et appartiennent à leurs équipes : ils ne servent qu'à tester les écrans.

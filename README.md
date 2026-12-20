# PRIZM Cast : overlays post-match

Overlays de cast Valorant (sources navigateur OBS 1920×1080) avec une régie web pour les piloter.

Chaque écran pose l'image de la map jouée en fond, assombrie pour laisser la place au contenu. Tout reprend l'angle des lettres du logo (20°) : le fond entre et sort en biais avec un filet de la couleur d'accent, les dalles, cartes et stats s'ouvrent le long de cette coupe, et les noms montent lettre par lettre en suivant la même pente. Entre deux écrans, un volet de lamelles inclinées couvre l'écran, le logo PRIZM s'y écrit, puis le volet se rouvre sur l'écran suivant.

| Fichier | Rôle |
| --- | --- |
| `index.html` | Page d'accueil avec les liens |
| `overlay.html` | L'overlay à mettre dans OBS (fond transparent) |
| `control.html` | La régie (PC ou téléphone) |
| `core.js` | Code partagé : données, calcul du MVP, images des agents et des maps, liaison téléphone |

## Les écrans

| Touche | Écran | Contenu |
| --- | --- | --- |
| `1` | Vainqueur map | Logo de l'équipe sur une dalle inclinée, nom qui monte lettre par lettre, « WINS THE MAP », bandeau de score |
| `2` | Scoreboard | Équipes et score en tête, 10 cartes joueurs (portrait de l'agent, ACS, K/D/A), étiquette MVP, map au centre |
| `3` | MVP | Grand portrait de l'agent, nom, équipe, 6 stats (K/D/A, ACS, +/-, first bloods, plants, defuses) |
| `4` | Vainqueur série | Même écran que le vainqueur de map, avec « WINS THE SERIES » et le score de la série |
| `0` | Masquer | Retour au jeu (overlay transparent) |
| `R` | Rejouer | Relance l'animation de l'écran affiché |

Depuis le jeu, chaque écran entre avec sa propre animation. D'un écran à l'autre, la transition PRIZM (environ 2 s) couvre le changement toute seule. Si tu changes encore d'écran pendant qu'elle se ferme, elle continue et atterrit directement sur le dernier choisi.

Le MVP est choisi automatiquement (meilleur ACS de l'équipe qui gagne la map), ou à la main dans la carte « Joueurs ».

Les portraits des agents et les images des maps viennent de valorant-api.com. Il suffit d'écrire le nom de l'agent ou de la map.

## Couleur

La couleur d'accent se choisit dans la carte « Événement » de la régie : Cobalt (par défaut), Glace, Volt, Ambre, Magenta, Blanc, ou n'importe quelle couleur avec le sélecteur. L'overlay change de couleur en direct, sans relancer l'animation.

## Mise en ligne (GitHub Pages)

1. Sur GitHub : **Settings → Pages → Source : Deploy from a branch → `main` / `(root)`**.
2. Le site est servi à `https://<ton-compte>.github.io/prizm-cast/`.

L'overlay marche aussi en local (double-clic sur le fichier), mais la liaison avec le téléphone demande que les fichiers soient en ligne.

## Dans OBS

1. Ajoute une **source navigateur** : URL `…/overlay.html`, largeur `1920`, hauteur `1080`, 60 FPS.
2. Le QR code de liaison s'affiche sur l'overlay. Scanne-le avec ton téléphone : la régie s'ouvre déjà liée.
3. Une fois le téléphone connecté, le QR disparaît. Touche `P` (clic droit sur la source → Interagir) pour le réafficher.

**Ne montre jamais le code de salle à l'écran pendant le live.** Toute personne qui le connaît peut piloter ton overlay. En cas de doute, change de salle dans la carte « Liaison » de la régie.

Si la régie et OBS tournent sur le même PC (même navigateur), ils se synchronisent aussi sans internet.

Sur téléphone, l'aperçu de l'overlay est coupé par défaut : il charge les images en grand format, ce qui fait planter le navigateur du téléphone. Le bouton « Afficher l'aperçu » le remet si besoin.

## Options d'URL de l'overlay

| Option | Effet |
| --- | --- |
| `?room=CODE` | Force la salle de liaison |
| `?preview=1` | Faux fond de jeu, sans liaison (pour tester) |
| `?clear=1` | Avec `preview`, enlève le faux fond |
| `?screen=scoreboard` | Écran affiché au chargement (`winner`, `series`, `scoreboard`, `mvp`) |
| `?debug=mvp&t=in` | Animation en pause, pour capturer des images (`t=out` pour la sortie) |

## Sauvegarde

La régie garde tout dans le navigateur. La carte « Sauvegarde » exporte ou importe un fichier JSON (pratique pour préparer les équipes à l'avance), et charge des données d'exemple.

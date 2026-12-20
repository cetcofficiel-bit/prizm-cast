# PRIZM Cast : overlays post-match

Overlays de cast Valorant (sources navigateur OBS 1920×1080) avec une régie web pour les piloter. Style rouge et noir, bandes diagonales, transition PRIZM entre chaque écran.

| Fichier | Rôle |
| --- | --- |
| `index.html` | Page d'accueil avec les liens |
| `overlay.html` | L'overlay à mettre dans OBS (fond transparent) |
| `control.html` | La régie (PC ou téléphone) |
| `core.js` | Code partagé : données, calcul du MVP, images des agents et des maps, liaison téléphone |

## Les écrans

| Touche | Écran | Contenu |
| --- | --- | --- |
| `1` | Vainqueur map | Logo de l'équipe en silhouette, nom tapé lettre par lettre, « WINS », map et score |
| `2` | Scoreboard | Score de la map, 10 cartes joueurs (agent, ACS, K/D), tampon MVP, map au centre |
| `3` | MVP | Grand portrait de l'agent, 6 stats (K/D/A, ACS, +/-, 1st bloods, plants, defuses) |
| `4` | Vainqueur série | Même écran que le vainqueur de map, avec « WINS THE SERIES » et le score de la série |
| `0` | Masquer | Retour au jeu (overlay transparent) |
| `R` | Rejouer | Relance l'animation de l'écran affiché |

Depuis le jeu, chaque écran entre avec sa propre animation. D'un écran à l'autre, la transition PRIZM (1,5 s) couvre le changement toute seule.

Le MVP est choisi automatiquement (meilleur ACS de l'équipe qui gagne la map), ou à la main dans la carte « Joueurs ».

Les portraits des agents et les images des maps viennent de valorant-api.com. Il suffit d'écrire le nom de l'agent ou de la map.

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

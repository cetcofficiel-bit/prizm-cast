# PRIZM Cast : écrans avant et après match

Deux fichiers :
- `overlay.html` : ce que voient les spectateurs (en 1920×1080, en anglais).
- `control.html` : la régie qui pilote l'overlay (en français).

## Les écrans

| Touche | Écran | Contenu |
|---|---|---|
| 1 | Starting Soon | Compte à rebours, les deux équipes (« Starting now » à zéro) |
| 2 | Match Up | Logos, noms et rosters des deux équipes |
| 3 | Map Veto | Bans, picks, decider, scores des cartes jouées |
| 4 | Map Result | Score de la carte, score de la série, carte suivante |
| 5 | Series Winner | Vainqueur, score final, résultat de chaque carte |
| 6 | Thanks for watching | Écran de fin, prochain match, réseaux |
| 7 | Masquer | Overlay transparent |

Chaque écran a une entrée animée (2 à 2,6 s), une sortie (environ 1 s) et une animation d'ambiance discrète pendant qu'il reste affiché. En passant d'un écran à l'autre, le fond reste opaque : pas de flash transparent sur le stream. Les images des cartes viennent automatiquement de valorant-api.com. Sans internet, un dégradé les remplace.

## Installation : overlay sur ton PC, régie sur ton téléphone

Les deux se parlent par internet (en direct, gratuit, rien à installer). Il faut juste que les fichiers soient en ligne pour que ton téléphone puisse ouvrir la régie.

1. **Mettre les fichiers en ligne.** Crée un dépôt GitHub (par exemple `prizm-cast`), dépose `overlay.html` et `control.html`, puis active GitHub Pages (Settings, Pages, branche `main`). Tu obtiens l'adresse `https://<ton-pseudo>.github.io/prizm-cast/overlay.html`.
2. **Ouvrir l'overlay sur ton PC** dans Chrome (ou en source Navigateur dans OBS, en 1920×1080). Un écran avec un QR code et un code à 6 caractères s'affiche.
3. **Scanner le QR code avec ton téléphone.** La régie s'ouvre et se lie à l'overlay : en haut, la pastille passe au vert « Overlay connecté », et l'écran QR disparaît.

C'est fait une fois pour toutes : ton PC et ton téléphone retiennent le code. La prochaine fois, ouvre simplement l'overlay et la régie, ils se retrouvent tout seuls.

- **Réafficher le QR code :** touche `P` sur l'overlay.
- **Lier un autre appareil** (un 2e téléphone, la régie en dock OBS…) : dans la régie, carte « Liaison », entre le même code. Toutes les régies liées restent synchronisées entre elles.
- **Changer de salle :** bouton « Changer » dans la carte Liaison.
- **Dans OBS sur le même PC**, ajoute l'adresse complète avec le code, par exemple `…/overlay.html?room=ABC123` (bouton « Copier le lien de l'overlay » dans la régie).

Le code de salle sert de clé : toute personne qui le connaît peut piloter ton overlay. Ne le montre pas en stream.

L'ancien fonctionnement reste possible : régie dans un dock OBS et overlay dans OBS sur le même PC, sans internet.

## Utilisation

- **Onglet Équipes :** noms, tags, couleurs, logos (glisser-déposer, PNG transparent conseillé) et joueurs.
- **Onglet Série & cartes :** choisis le format, clique sur un modèle de veto (BO1, BO3 ou BO5), puis remplis les cartes. Après chaque carte, entre le score : la série, la carte suivante et le vainqueur se calculent tout seuls. Le bouton ▶ affiche directement le résultat d'une carte.
- **Compte à rebours :** règle les minutes puis clique sur « Lancer ».
- **Raccourcis clavier :** les touches `1` à `7` changent d'écran, `R` rejoue l'animation.
- **Onglet Sauvegarde :** exporte ta config en `.json` pour la réutiliser ou la passer à un autre caster.

## Test rapide sans OBS

L'aperçu intégré à la régie montre l'overlay en direct (bouton « Masquer » pour l'économiser sur téléphone). Pour voir un écran précis en grand, ajoute `?screen=` à l'adresse de l'overlay, par exemple `overlay.html?screen=maps`.

Ouvert dans Chrome, l'overlay se réduit pour tenir dans la fenêtre. Dans OBS en 1920×1080, il s'affiche à taille réelle.

## Mise à jour

Remplace `overlay.html` et `control.html` (les deux ont changé pour la liaison). Tes sauvegardes `.json` restent valables.

## Noms longs

Les noms d'équipe et de joueur trop longs rétrécissent d'abord, puis se coupent avec « … ». Pour un rendu propre, garde les noms d'équipe sous 20 caractères environ et utilise le tag (3 à 5 lettres) pour les endroits serrés.

## Planches de vérification

Le pack précédent contenait la galerie des 6 écrans, les cas extrêmes (noms très longs, logo manquant, prolongations 15-13, décisive) et les planches image par image des entrées et des sorties.

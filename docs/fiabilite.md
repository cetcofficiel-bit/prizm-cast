# Fiabilité de la lecture de Valorant

Mis à jour le 25 décembre 2026. Mesures faites sur la version `8ef4505` ; la lecture d'une image n'a pas changé depuis. À mettre à jour à chaque étape.

- **Faux** : une valeur fausse est donnée comme sûre.
- **Pas lu** : l'information est visible, mais le code ne la donne pas ou dit qu'il n'en est pas sûr.
- Ces deux taux sont comptés **image par image**. Avant d'afficher, l'overlay demande souvent plusieurs lectures d'accord : une erreur sur une seule image n'arrive pas toujours à l'écran.
- **Délai** : du changement à l'image jusqu'à la valeur retenue, médiane / p95 (95 fois sur 100, c'est plus rapide). **Il vient toujours de la simulation** : le délai sur vraies images n'est pas mesuré, il faut une vraie vidéo.

## Chaque information lue

| Information | Faux (vraies images) | Pas lu (vraies images) | Délai (simulation) | Cas difficiles |
|---|---|---|---|---|
| Score | 0 sur 39 | 1 sur 23 | 120 / 480 ms | ciel blanc ; fin de round non comprise |
| Chrono | 0 sur 26 | 2 sur 26 | pas mesuré | décor clair ; dernières secondes « 23.45 » |
| Spike posé | 0 sur 39 | 0 sur 39 | 130 / 230 ms | décor rouge ou très sombre |
| Attaque / défense | 0 sur 23 | 0 sur 23 | pas mesuré | vue joueur : les couleurs disent allié / ennemi |
| Mort / vivant | 4 sur 390 (1 %), toutes en vue joueur | répond toujours | 80 / 130 ms | vue joueur ; décor rouge ; portrait flou |
| Vie (barre du haut) | 1 sur 87 (100 au lieu de 87) | 0 sur 87 | 80 / 150 ms | décor clair au bout de la barre ; vue joueur : vie des ennemis pas affichée, parfois lue 3 |
| Vie exacte (joueur observé) | 0 sur 16 | 1 sur 16 | pas mesuré | affichage du bas décalé ; aucune confirmation, une seule lecture fausse s'affiche |
| Ultime prêt | 2 sur 191 (1 %) | pas séparé des faux | 220 / 320 ms | décor jaune |
| Joueur observé | 0 sur 26 | 1 sur 26 | 30 / 120 ms | décor blanc ; tous les joueurs morts |
| Porteur du spike | 0 sur 39 | 0 sur 39 | 170 / 830 ms | flash, fumée ou ciel clair derrière l'icône |
| Agent | 0 sur 120 ; images jamais vues : 11 sur 112, faux et pas lus mélangés | 4 sur 120 | pas mesuré | portrait flou ou changé |
| Argent (joueur observé) | **1 sur 21** (1.300 lu 300) | **5 sur 21** | pas mesuré | décor clair ; image floue ; symbole ¤ après le nombre (certaines langues du jeu) |
| Compétences (joueur observé) | 1 sur 48 | 3 sur 48 | pas mesuré | Reyna : deux compétences sur une seule barre ; décor rose ou rouge |
| Points d'ultime (joueur observé) | 0 sur 16 | **9 sur 16** | pas mesuré | décor chargé ; image floue ; ultime prêt |
| Tab : agent | 0 sur 10, une seule image | 0 sur 10 | pas mesuré | Tab trop bref |
| Tab : argent | 0 sur 10, une seule image | 0 sur 10 | pas mesuré | décor clair |
| Tab : arme | **1 sur 10**, une seule image (classic lu sheriff) | 0 sur 10 | pas mesuré | autre arme visible derrière le tableau |
| Tab : bouclier | 0 sur 10, une seule image | 0 sur 10 | pas mesuré | aucun relevé |
| Tab : points d'ultime | 0 sur 7, une seule image | 0 sur 7 | pas mesuré | « READY » n'est pas lu ici, la barre du haut le dit |
| Tab : kills, morts, assists | 0 sur 30, une seule image | 0 sur 30 | pas mesuré | aucun relevé |
| Tab : rounds précédents, gagnant | 0 sur 16, une seule image | 0 sur 16 | pas mesuré | pas lu en prolongation |
| Tab : rounds précédents, façon de gagner | pas mesuré | pas mesuré | pas mesuré | petites icônes sur décor chargé |
| Soin en cours (barre verte) | pas mesuré | pas mesuré | pas mesuré | décor vert |
| Phase d'achat (déduite du chrono) | pas mesuré | pas mesuré | 100 / 170 ms | round fini avant la fin du temps |
| Photo du tableau de fin de partie (régie) | pas mesuré | pas mesuré | sans objet | photo penchée ou floue |

**0 faux ne veut pas dire 0 %.** Avec 0 faux sur 26, le vrai taux peut encore aller jusqu'à 11 % environ ; avec 0 sur 39, jusqu'à 7 %.

## Délai complet, jusqu'à la carte du joueur

Un joueur meurt ou revient, avec un faux OBS qui répond plus ou moins vite. 24 changements par case, médiane / p95. Simulation.

| | OBS répond en 25 ms | en 60 ms | en 130 ms |
|---|---|---|---|
| Avant (`9cf94b1`) | 181 / 238 ms | 351 / 442 ms | 736 / 925 ms |
| En ligne (`8ef4505`) | 137 / 191 ms | 210 / 270 ms | 400 / 496 ms |

## Erreurs en simulation

12,8 minutes de match simulé, une lecture toutes les 100 ms. Beaucoup de flashs, mais des chiffres et des portraits dessinés par notre propre code, donc plus faciles. **Ne remplace pas les vraies images.**

« Avant » : version `9cf94b1`. « En ligne » : version `8ef4505`.

| Information | Changements | Ratés | Délai p95, avant → en ligne | Inventés par map de 40 min, avant → en ligne | Temps passé avec une valeur fausse, avant → en ligne |
|---|---|---|---|---|---|
| Score | 12 | 0 | 530 → 480 ms | 0 → 0 | 0 % → 0 % |
| Chrono | | | | | 2,9 % → 2,9 % (plus d'une seconde d'écart : 0,3 % → 0,3 %) |
| Spike posé | 18 | 0 | 280 → 230 ms | 0 → 0 | 0 % → 0 % |
| Mort / vivant | 176 | 0 | 170 → 130 ms | 0 → 0 | 0 % → 0 % |
| Vie | 142 | 0 | 180 → 150 ms | pas mesuré | 0,33 % → 0,31 % |
| Ultime prêt | 25 | 0 | 370 → 320 ms | 0 → 0 | 0 % → 0 % |
| Joueur observé | 121 | 0 | 150 → 120 ms | 0 → 0 | 0 % → 0 % |
| Porteur du spike | 26 | 0 | 930 → 830 ms | **53 → 0** | 2,4 % → 0 % |
| Phase d'achat | 22 | 0 | 170 → 170 ms | 0 → 0 | 0 % → 0 % |

## D'où viennent ces chiffres

- **23 images déjà connues du projet** : les images 1 à 3 des 8 vidéos YouTube de `assets/apercu.json`, moins une qui n'est pas du jeu. Vérité notée à l'œil. Le code a pu être réglé dessus, donc ces taux sont sûrement un peu trop bons. La vie, l'argent, les compétences, les côtés et le tableau ne sont mesurés que sur elles ; la barre de vie, seulement en vue observateur (une barre impossible à juger à l'œil n'est pas comptée).
- **16 images jamais vues par le projet** : mesurées dans [l'analyse du 25 décembre](https://github.com/cetcofficiel-bit/prizm-cast/blob/analyse/lecture/docs/analyse-lecture.md), avant les étapes 1 à 4. La liste de ces images n'a pas été gardée, la mesure ne peut pas être refaite à l'identique.
- **Ces taux valent pour la version en ligne** : la version d'avant (`9cf94b1`) et celle en ligne donnent exactement la même lecture sur 24 images, champ par champ. Les étapes 1 à 4 ont changé la cadence et la confirmation, pas la lecture d'une image.
- **Simulation** : `outils/banc/simule.js --graine 1` et `--graine 2`, puis `outils/banc/banc.js --cadences 100,200 --tirages 5`. Délai complet : `outils/banc/chaine.js`.

## Images de test venant de vraies vidéos

La page Aperçu, « Améliorer la lecture », garde des images pendant qu'une vidéo est lue, et les fait vérifier à la main. `outils/banc/relire.js` relit les zips et donne, pour chaque information, deux colonnes :

- **au hasard** : le taux d'erreur du match, c'est lui qui remplira le tableau du haut ;
- **cas difficiles** : images choisies parce qu'elles étaient douteuses. Toujours plus mauvais, sert à voir ce qui casse et à comparer avant et après un réglage.

État au 25 décembre 2026 : **aucun zip de vrai match reçu, donc aucun taux nouveau.** Ce qui est vérifié, c'est l'outil :

| Vérification | Résultat |
|---|---|
| Vitesse, collecte éteinte → allumée (simulation) | 10,0 → 10,1 lectures par seconde |
| Image relue = lecture faite pendant la vidéo, diaporama de 24 vraies images publiques | 329 cas sur 330 (le dernier : points d'ultime 8/8, plus lus après relecture) |
| Même chose, vidéo étirée 4:3 (simulation) | 59 sur 59 |
| Tableau (Tab), une seule vraie image | 40 lignes sur 40 |
| Lecture d'avant et de maintenant sur 24 vraies images | identiques |

Limites : la relecture juge une image seule, pas le suivi dans le temps (`auto.js`) ; pour les joueurs 8 à 10, une icône de spike non lue pendant la vidéo est toujours comptée « pas lu » ensuite, car cette zone est coupée à cause des pseudos de la liste des kills.

## Ce qui manque

- **Aucun match de côté pour le test final.** Il faut des vidéos entières, jamais utilisées pour régler. Leur liste ira dans `outils/banc/matchs-finaux.txt`.
- **Aucune vraie vidéo** : pas de délai réel, et pas de taux d'erreur dans la durée.
- **Une seule image avec Tab ouvert.**
- **OBS sur ton PC** : temps de réponse pas mesuré.

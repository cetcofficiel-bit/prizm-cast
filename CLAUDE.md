# Règles pour la lecture de Valorant

Ces règles valent pour toutes les sessions qui touchent à la lecture de Valorant (`lecture.js`, `auto.js`, `outils/banc/`, `tests/lecture-*.js`).

- Une ancienne valeur sûre vaut mieux qu'une valeur fausse. En cas de doute, on n'invente rien.
- Mesure avant et après chaque changement : taux d'erreur, taux de « pas lu », délai. Sépare toujours vraies images et simulation.
- Garde des matchs entiers de côté pour le test final. Ne règle jamais rien dessus.
- Une règle du jeu incertaine crée un doute, elle ne bloque pas. Une première lecture fausse doit pouvoir se corriger.
- Ne ralentis pas la lecture des autres informations. Ne change pas le design.
- Uniquement l'image : aucun accès au jeu, compatible Vanguard, gratuit.
- Le dépôt est public : aucune capture complète, aucun pseudo.
- Gère toi-même branches, tests, sauvegarde et mise en ligne sur main. Ne publie pas si un test échoue ou si une erreur augmente. Ne me demande aucune commande.
- À la fin : 5 lignes simples, avec avant/après et ce que je dois vérifier.

Les mesures sont dans [docs/fiabilite.md](docs/fiabilite.md) : mets ce tableau à jour à chaque étape, et écris « pas mesuré » quand c'est le cas.

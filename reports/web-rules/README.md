# Configurateur des règles web

Captures du lobby côté hôte à 1440 × 900, avec la variante Contrée KFFR et deux joueurs de test. L’état « Avant » provient de `main` à `4e6f277`.

| Rubrique | Thème clair | Thème sombre |
| --- | --- | --- |
| Partie | [Avant](captures/light/partie-before.png) · [Après](captures/light/partie-after.png) | [Avant](captures/dark/partie-before.png) · [Après](captures/dark/partie-after.png) |
| Contrats | [Avant](captures/light/contrats-before.png) · [Après](captures/light/contrats-after.png) | [Avant](captures/dark/contrats-before.png) · [Après](captures/dark/contrats-after.png) |
| Annonces | [Avant](captures/light/annonces-before.png) · [Après](captures/light/annonces-after.png) | [Avant](captures/dark/annonces-before.png) · [Après](captures/dark/annonces-after.png) |
| Belote | [Avant](captures/light/belote-before.png) · [Après](captures/light/belote-after.png) | [Avant](captures/dark/belote-before.png) · [Après](captures/dark/belote-after.png) |
| Jeu | [Avant](captures/light/jeu-before.png) · [Après](captures/light/jeu-after.png) | [Avant](captures/dark/jeu-before.png) · [Après](captures/dark/jeu-after.png) |
| Réussite du contrat | [Avant](captures/light/reussite-before.png) · [Après](captures/light/reussite-after.png) | [Avant](captures/dark/reussite-before.png) · [Après](captures/dark/reussite-after.png) |
| Score | [Avant](captures/light/score-before.png) · [Après](captures/light/score-after.png) | [Avant](captures/dark/score-before.png) · [Après](captures/dark/score-after.png) |
| Avancé | [Avant](captures/light/avance-before.png) · [Après](captures/light/avance-after.png) | [Avant](captures/dark/avance-before.png) · [Après](captures/dark/avance-after.png) |

## Points d’entrée

- Création d’une table. « Enregistrer les règles » conserve le brouillon pour la future table. La création reste déclenchée par « Créer la table ».
- Lobby côté hôte. L’enregistrement utilise la mise à jour existante et conserve ses permissions. Les autres joueurs consultent le résumé en lecture seule.
- Solo web. La configuration s’applique à la prochaine partie. Depuis une partie en cours, l’action d’application démarre toujours une nouvelle partie.

La navigation est latérale sur écran large. Sur écran étroit, le bandeau des huit catégories défile horizontalement et les actions restent visibles sous les réglages.

# Comparaison du multijoueur web

L’écran d’entrée et le lobby ont été comparés au prototype fourni, dans les deux thèmes B1 et aux mêmes dimensions de viewport. Les captures « Avant » proviennent de `main` à `fecc868`.

| Écran | Thème | Viewport | Référence | Avant | Après |
| --- | --- | --- | --- | --- | --- |
| Multijoueur | Clair | 1440 × 900 | [HTML](captures/1440/entry-light-reference.png) | [Avant](captures/1440/entry-light-before.png) | [Après](captures/1440/entry-light-after.png) |
| Multijoueur | Clair | 390 × 844 | [HTML](captures/390/entry-light-reference.png) | [Avant](captures/390/entry-light-before.png) | [Après](captures/390/entry-light-after.png) |
| Multijoueur | Sombre | 1440 × 900 | [HTML](captures/1440/entry-dark-reference.png) | [Avant](captures/1440/entry-dark-before.png) | [Après](captures/1440/entry-dark-after.png) |
| Multijoueur | Sombre | 390 × 844 | [HTML](captures/390/entry-dark-reference.png) | [Avant](captures/390/entry-dark-before.png) | [Après](captures/390/entry-dark-after.png) |
| Table privée | Clair | 1440 × 900 | [HTML](captures/1440/lobby-light-reference.png) | [Avant](captures/1440/lobby-light-before.png) | [Après](captures/1440/lobby-light-after.png) |
| Table privée | Clair | 390 × 844 | [HTML](captures/390/lobby-light-reference.png) | [Avant](captures/390/lobby-light-before.png) | [Après](captures/390/lobby-light-after.png) |
| Table privée | Sombre | 1440 × 900 | [HTML](captures/1440/lobby-dark-reference.png) | [Avant](captures/1440/lobby-dark-before.png) | [Après](captures/1440/lobby-dark-after.png) |
| Table privée | Sombre | 390 × 844 | [HTML](captures/390/lobby-dark-reference.png) | [Avant](captures/390/lobby-dark-before.png) | [Après](captures/390/lobby-dark-after.png) |

Lobby avec des places libres et les boutons de disponibilité et d’invitation visibles. [Clair](captures/1440/lobby-partial-light-after.png) · [Sombre](captures/1440/lobby-partial-dark-after.png)

## Écarts corrigés

- L’entrée reprend les deux colonnes ouvertes du prototype, leur séparateur vertical, le résumé des règles avec son lien « Modifier », le champ de code et les actions compactes. Les invitations forment une liste à lignes séparées.
- Le lobby reprend la grille de bureau avec un tapis de 440 px de haut, un espace de 28 px et un panneau de 260 px. Les quatre places sont disposées en croix. La vérification compare les couches CSS de la feutrine, sa couleur et son vignettage dans les deux thèmes.
- La barre avant le tapis cède la place à un titre avec retour et résumé des règles, puis au code et à son bouton de copie. Les équipes et commandes se trouvent à droite, avec « Règles », « Préférences » et « Plus ». Les compteurs et l’action pour quitter sa place sont sous le tapis.
- Les écrans étroits passent en une colonne et agrandissent les zones tactiles. Les hauteurs courtes, les pseudos longs et les zones de sécurité du navigateur sont couverts par les tests de mise en page.

## Différences restantes

- La navigation reprend l’en-tête du site et le logo KFFR. L’en-tête est haut de 56 px sur ordinateur, contre 60 px dans le prototype. La largeur réservée au défilement peut décaler légèrement la grille.
- Les pseudos, le code, l’état de préparation et les règles affichées proviennent du scénario capturé. Les captures utilisent des réponses de test déterministes.
- Les actions suivent la session et les permissions réelles. Une table pleine masque l’invitation, un invité consulte les règles en lecture seule et l’hôte peut lancer avec des places libres lorsque les joueurs humains sont prêts. Les fenêtres du produit conservent leurs options.

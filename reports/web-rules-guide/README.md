# Guide web des règles et conventions

Les 24 captures comparent quatre vues dans les deux thèmes. La version Avant correspond à la présentation issue de la PR #166, identique sur ces pages à `7ce9078`. Pour les variantes et les conventions, la colonne Avant ouvre la section ou la route d’origine. La référence V11 est capturée avec son en-tête, sans les commandes du laboratoire.

## Thème clair

| Vue | Dimensions | Avant | Après | Référence V11 |
| --- | --- | --- | --- | --- |
| Contrée KFFR | 1 440 × 900 | [Avant](captures/classique-light-avant.png) | [Après](captures/classique-light-apres.png) | [Référence](captures/classique-light-reference.png) |
| Variantes | 1 440 × 900 | [Avant](captures/variantes-light-avant.png) | [Après](captures/variantes-light-apres.png) | [Référence](captures/variantes-light-reference.png) |
| Conventions d’annonces V4.1 | 1 440 × 900 | [Avant](captures/conventions-light-avant.png) | [Après](captures/conventions-light-apres.png) | [Référence](captures/conventions-light-reference.png) |
| Ordre et valeur des cartes | 390 × 844 | [Avant](captures/valeurs-mobile-light-avant.png) | [Après](captures/valeurs-mobile-light-apres.png) | [Référence](captures/valeurs-mobile-light-reference.png) |

## Thème sombre

| Vue | Dimensions | Avant | Après | Référence V11 |
| --- | --- | --- | --- | --- |
| Contrée KFFR | 1 440 × 900 | [Avant](captures/classique-dark-avant.png) | [Après](captures/classique-dark-apres.png) | [Référence](captures/classique-dark-reference.png) |
| Variantes | 1 440 × 900 | [Avant](captures/variantes-dark-avant.png) | [Après](captures/variantes-dark-apres.png) | [Référence](captures/variantes-dark-reference.png) |
| Conventions d’annonces V4.1 | 1 440 × 900 | [Avant](captures/conventions-dark-avant.png) | [Après](captures/conventions-dark-apres.png) | [Référence](captures/conventions-dark-reference.png) |
| Ordre et valeur des cartes | 390 × 844 | [Avant](captures/valeurs-mobile-dark-avant.png) | [Après](captures/valeurs-mobile-dark-apres.png) | [Référence](captures/valeurs-mobile-dark-reference.png) |

## Écarts observés

- L’application garde son logo, son en-tête et la police Inter locale. Les retours à la ligne diffèrent légèrement du prototype et la barre de défilement du navigateur réduit parfois la largeur utile.
- Sur mobile, les entrées du sommaire font au minimum 44 px de haut. Elles occupent davantage de lignes selon la largeur disponible.
- Les ancres historiques sont prises en charge sur les deux routes. Le sommaire utilise des liens partageables et le retour depuis les conventions de l’entraînement dispose d’un lien vers le catalogue.
- Les douze rubriques officielles et les sept rubriques personnalisables utilisent `lib/rules/rulesContent.ts`. Les neuf rubriques de doctrine utilisent le texte V4.1 déjà présent dans `lib/training/conventions.ts`. Le guide conserve les exemples et les liens vers les deux exercices. Aucun écart réglementaire relevé avec le V11.

# Classement web — comparaison avec le prototype Club V10

Les captures utilisent les mêmes dimensions et thèmes. La colonne Avant est produite depuis `fd906cc`, après la fusion de la PR #164. Les captures applicatives utilisent des données de test. L’application continue à lire les résultats Elo officiels.

| État | Viewport | Thème | Avant | Après | Référence HTML V10 |
| --- | --- | --- | --- | --- | --- |
| Joueur classé | 1440 × 900 | Clair | [Avant](captures/1440-light-ranked-before.png) | [Après](captures/1440-light-ranked-after.png) | [Référence](captures/1440-light-ranked-reference.png) |
| Joueur en placement | 1440 × 900 | Clair | [Avant](captures/1440-light-placement-before.png) | [Après](captures/1440-light-placement-after.png) | [Référence](captures/1440-light-placement-reference.png) |
| Joueur classé | 1440 × 900 | Sombre | [Avant](captures/1440-dark-ranked-before.png) | [Après](captures/1440-dark-ranked-after.png) | [Référence](captures/1440-dark-ranked-reference.png) |
| Joueur en placement | 1440 × 900 | Sombre | [Avant](captures/1440-dark-placement-before.png) | [Après](captures/1440-dark-placement-after.png) | [Référence](captures/1440-dark-placement-reference.png) |
| Joueur classé | 390 × 844 | Clair | [Avant](captures/390-light-ranked-before.png) | [Après](captures/390-light-ranked-after.png) | [Référence](captures/390-light-ranked-reference.png) |
| Joueur en placement | 390 × 844 | Clair | [Avant](captures/390-light-placement-before.png) | [Après](captures/390-light-placement-after.png) | [Référence](captures/390-light-placement-reference.png) |
| Joueur classé | 390 × 844 | Sombre | [Avant](captures/390-dark-ranked-before.png) | [Après](captures/390-dark-ranked-after.png) | [Référence](captures/390-dark-ranked-reference.png) |
| Joueur en placement | 390 × 844 | Sombre | [Avant](captures/390-dark-placement-before.png) | [Après](captures/390-dark-placement-after.png) | [Référence](captures/390-dark-placement-reference.png) |

## Guide et infobulles

| Viewport | Thème | Guide ouvert | Guide V10 | Infobulle Elo |
| --- | --- | --- | --- | --- |
| 1440 × 900 | Clair | [Guide](captures/1440-light-guide-after.png) | [Référence](captures/1440-light-guide-reference.png) | [Infobulle](captures/1440-light-tooltip-after.png) |
| 1440 × 900 | Sombre | [Guide](captures/1440-dark-guide-after.png) | [Référence](captures/1440-dark-guide-reference.png) | [Infobulle](captures/1440-dark-tooltip-after.png) |
| 390 × 844 | Clair | [Guide](captures/390-light-guide-after.png) | Guide masqué par le prototype | [Infobulle](captures/390-light-tooltip-after.png) |
| 390 × 844 | Sombre | [Guide](captures/390-dark-guide-after.png) | Guide masqué par le prototype | [Infobulle](captures/390-dark-tooltip-after.png) |

## Comparaison

- La page garde sa largeur et son en-tête actuels. Position, joueur, rang et Elo sont alignés dans un tableau à séparateurs fins. Les emblèmes sont intégrés au rang, et la recherche ainsi que la pagination existantes restent disponibles.
- La colonne personnelle reprend l’ordre du prototype. Le bouton Me trouver est sous la position et le meilleur Elo. En placement, cinq segments représentent l’avancement. Le rang maximal affiche un état dédié.
- La courbe et le détail des valeurs existaient dans l’application. La courbe affiche les valeurs officielles disponibles parmi les douze dernières parties multijoueur, avec une date et un Elo exacts par point. Le guide exploite les seuils officiels et reste consultable sur mobile.

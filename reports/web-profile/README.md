# Profil web · Comparaison avec le prototype V8

La référence est le fichier `kffr-club-profil-v8.html`, ouvert sur la page Profil en plein écran. Les captures « Avant » proviennent de `main` à `2997d39`. Les comparaisons utilisent les mêmes dimensions de viewport et des données de test déterministes dans l’application.

| Onglet | Thème | Viewport | Référence | Avant | Après |
| --- | --- | --- | --- | --- | --- |
| Vue d’ensemble | Clair | 1440 × 900 | [HTML](captures/1440/overview-light-reference.png) | [Avant](captures/1440/overview-light-before.png) | [Après](captures/1440/overview-light-after.png) |
| Statistiques détaillées | Clair | 1440 × 900 | [HTML](captures/1440/stats-light-reference.png) | [Avant](captures/1440/stats-light-before.png) | [Après](captures/1440/stats-light-after.png) |
| Progression | Clair | 1440 × 900 | [HTML](captures/1440/progress-light-reference.png) | [Avant](captures/1440/progress-light-before.png) | [Après](captures/1440/progress-light-after.png) |
| Vue d’ensemble | Sombre | 1440 × 900 | [HTML](captures/1440/overview-dark-reference.png) | [Avant](captures/1440/overview-dark-before.png) | [Après](captures/1440/overview-dark-after.png) |
| Statistiques détaillées | Sombre | 1440 × 900 | [HTML](captures/1440/stats-dark-reference.png) | [Avant](captures/1440/stats-dark-before.png) | [Après](captures/1440/stats-dark-after.png) |
| Progression | Sombre | 1440 × 900 | [HTML](captures/1440/progress-dark-reference.png) | [Avant](captures/1440/progress-dark-before.png) | [Après](captures/1440/progress-dark-after.png) |
| Vue d’ensemble | Clair | 390 × 844 | [HTML](captures/390/overview-light-reference.png) | [Avant](captures/390/overview-light-before.png) | [Après](captures/390/overview-light-after.png) |
| Statistiques détaillées | Clair | 390 × 844 | [HTML](captures/390/stats-light-reference.png) | [Avant](captures/390/stats-light-before.png) | [Après](captures/390/stats-light-after.png) |
| Progression | Clair | 390 × 844 | [HTML](captures/390/progress-light-reference.png) | [Avant](captures/390/progress-light-before.png) | [Après](captures/390/progress-light-after.png) |
| Vue d’ensemble | Sombre | 390 × 844 | [HTML](captures/390/overview-dark-reference.png) | [Avant](captures/390/overview-dark-before.png) | [Après](captures/390/overview-dark-after.png) |
| Statistiques détaillées | Sombre | 390 × 844 | [HTML](captures/390/stats-dark-reference.png) | [Avant](captures/390/stats-dark-before.png) | [Après](captures/390/stats-dark-after.png) |
| Progression | Sombre | 390 × 844 | [HTML](captures/390/progress-dark-reference.png) | [Avant](captures/390/progress-dark-before.png) | [Après](captures/390/progress-dark-after.png) |

## Différences avec la référence

- Le site conserve son logo, son en-tête et la police Inter. Les cosmétiques équipés restent visibles autour de l’avatar ou dans la ligne d’identité.
- Les statistiques couvrent le véritable échantillon de forme récente, jusqu’à 20 parties. Les divisions, le placement, les missions et les valeurs d’XP suivent les calculs existants.
- L’onglet Progression conserve le lien vers la page complète des missions et de la collection. Les liens de l’historique et du classement mènent aux pages réelles.
- Les captures « Statistiques détaillées » montrent l’état initial avec Attaque ouverte. Chaque accordéon s’ouvre indépendamment. Les valeurs indisponibles restent affichées par un tiret ou un état explicite.

# Amis et Historique web — comparaison avec le prototype Club V10

Les 60 captures couvrent les trois onglets Amis et l’Historique avec une ligne fermée ou ouverte. Chaque comparaison utilise le même viewport et le même thème. La colonne Avant correspond à `ce8e0f6` (fusion de la PR #163). La version précédente présentait les sections Amis à la suite. La capture Avant de Demandes est cadrée sur cette section. Les captures utilisent des données de test représentatives.

| Écran | Viewport | Thème | Avant | Après | Référence HTML V10 |
| --- | --- | --- | --- | --- | --- |
| Mes amis | 1440 × 900 | Clair | [Avant](captures/1440/friends-list-light-before.png) | [Après](captures/1440/friends-list-light-after.png) | [Référence](captures/1440/friends-list-light-reference.png) |
| Demandes | 1440 × 900 | Clair | [Avant](captures/1440/friends-requests-light-before.png) | [Après](captures/1440/friends-requests-light-after.png) | [Référence](captures/1440/friends-requests-light-reference.png) |
| Invitations | 1440 × 900 | Clair | [Avant](captures/1440/friends-invites-light-before.png) | [Après](captures/1440/friends-invites-light-after.png) | [Référence](captures/1440/friends-invites-light-reference.png) |
| Historique fermé | 1440 × 900 | Clair | [Avant](captures/1440/history-closed-light-before.png) | [Après](captures/1440/history-closed-light-after.png) | [Référence](captures/1440/history-closed-light-reference.png) |
| Historique ouvert | 1440 × 900 | Clair | [Avant](captures/1440/history-open-light-before.png) | [Après](captures/1440/history-open-light-after.png) | [Référence](captures/1440/history-open-light-reference.png) |
| Mes amis | 1440 × 900 | Sombre | [Avant](captures/1440/friends-list-dark-before.png) | [Après](captures/1440/friends-list-dark-after.png) | [Référence](captures/1440/friends-list-dark-reference.png) |
| Demandes | 1440 × 900 | Sombre | [Avant](captures/1440/friends-requests-dark-before.png) | [Après](captures/1440/friends-requests-dark-after.png) | [Référence](captures/1440/friends-requests-dark-reference.png) |
| Invitations | 1440 × 900 | Sombre | [Avant](captures/1440/friends-invites-dark-before.png) | [Après](captures/1440/friends-invites-dark-after.png) | [Référence](captures/1440/friends-invites-dark-reference.png) |
| Historique fermé | 1440 × 900 | Sombre | [Avant](captures/1440/history-closed-dark-before.png) | [Après](captures/1440/history-closed-dark-after.png) | [Référence](captures/1440/history-closed-dark-reference.png) |
| Historique ouvert | 1440 × 900 | Sombre | [Avant](captures/1440/history-open-dark-before.png) | [Après](captures/1440/history-open-dark-after.png) | [Référence](captures/1440/history-open-dark-reference.png) |
| Mes amis | 390 × 844 | Clair | [Avant](captures/390/friends-list-light-before.png) | [Après](captures/390/friends-list-light-after.png) | [Référence](captures/390/friends-list-light-reference.png) |
| Demandes | 390 × 844 | Clair | [Avant](captures/390/friends-requests-light-before.png) | [Après](captures/390/friends-requests-light-after.png) | [Référence](captures/390/friends-requests-light-reference.png) |
| Invitations | 390 × 844 | Clair | [Avant](captures/390/friends-invites-light-before.png) | [Après](captures/390/friends-invites-light-after.png) | [Référence](captures/390/friends-invites-light-reference.png) |
| Historique fermé | 390 × 844 | Clair | [Avant](captures/390/history-closed-light-before.png) | [Après](captures/390/history-closed-light-after.png) | [Référence](captures/390/history-closed-light-reference.png) |
| Historique ouvert | 390 × 844 | Clair | [Avant](captures/390/history-open-light-before.png) | [Après](captures/390/history-open-light-after.png) | [Référence](captures/390/history-open-light-reference.png) |
| Mes amis | 390 × 844 | Sombre | [Avant](captures/390/friends-list-dark-before.png) | [Après](captures/390/friends-list-dark-after.png) | [Référence](captures/390/friends-list-dark-reference.png) |
| Demandes | 390 × 844 | Sombre | [Avant](captures/390/friends-requests-dark-before.png) | [Après](captures/390/friends-requests-dark-after.png) | [Référence](captures/390/friends-requests-dark-reference.png) |
| Invitations | 390 × 844 | Sombre | [Avant](captures/390/friends-invites-dark-before.png) | [Après](captures/390/friends-invites-dark-after.png) | [Référence](captures/390/friends-invites-dark-reference.png) |
| Historique fermé | 390 × 844 | Sombre | [Avant](captures/390/history-closed-dark-before.png) | [Après](captures/390/history-closed-dark-after.png) | [Référence](captures/390/history-closed-dark-reference.png) |
| Historique ouvert | 390 × 844 | Sombre | [Avant](captures/390/history-open-dark-before.png) | [Après](captures/390/history-open-dark-after.png) | [Référence](captures/390/history-open-dark-reference.png) |

## Comparaison visuelle

- Amis reprend les trois onglets exclusifs, la grille ouverte de proportions 1,55 / 0,85, le séparateur vertical, les lignes compactes et la colonne de recherche. Les colonnes se superposent sur téléphone.
- Historique reprend les quatre indicateurs, les séparateurs, les colonnes de lecture et les détails de partie en deux colonnes. En portrait, la liste regroupe score et date à droite et affiche les adversaires dans les détails.
- Les deux pages utilisent Inter, les couleurs sémantiques de la palette Club B1 et un cadre de contenu de 1 080 px. Le site conserve sa barre de navigation et son logo.

## Écarts et données disponibles

- La version web déroule les actions de Plus dans la ligne pour garder le comportement clavier et le défilement existants. Les longues listes conservent leurs en-têtes de présence fixes. Les actions de ligne ont des cibles de 44 px, y compris dans les captures sur ordinateur.
- Les compteurs de Demandes et Invitations indiquent les éléments reçus en attente. Les onglets affichent aussi les éléments envoyés. Les invitations reçues indiquent le code et l’expiration disponibles dans le service.
- L’Historique affiche les motifs de fin et les règles quand l’archive les fournit. Il indique explicitement les règles détaillées absentes et affiche un tiret pour les valeurs manquantes. Les détails conservent les abandons identifiables, les bots et les Générales lorsqu’ils sont archivés.

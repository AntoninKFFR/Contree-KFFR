# KFFR Contrée Club V16.1

Correctifs apportés à la [PR brouillon #160](https://github.com/AntoninKFFR/Contree-KFFR/pull/160) à partir de la V16 et des références HTML Accueil V6, Classement V7 et iOS V15.

## Écarts corrigés

| Écran | Écart V16 | Correctif V16.1 |
|---|---|---|
| Accueil web | Deux cartes de progression et de missions toujours développées, avec une ligne Entraînement aussi haute que celle du Solo | Résumé Elo, niveau et barre XP alignés dans la colonne Club. Les missions sont repliées au chargement, avec leur compteur visible et les détails accessibles au clavier. La ligne Entraînement est resserrée. |
| Classement web | Liste paginée sans recherche ni accès direct à la ligne du compte | Recherche par pseudo, insensible à la casse et aux accents, sur toutes les pages du classement publié. « Me trouver » ouvre la page exacte et donne le focus à la ligne « Moi », y compris lorsque plusieurs joueurs partagent une position. |
| Elo web | La liste seule ne montrait ni l’objectif de rang ni l’évolution personnelle | Bloc avec Elo, position, meilleur Elo, prochain rang et placement. La courbe affiche les valeurs Elo officielles appliquées pour les parties disponibles parmi les 12 dernières de l’historique multijoueur, par date de fin. Moins de deux valeurs applicables déclenchent un message. |
| Accueil iOS | Un panneau de progression et de missions reprenait l’accueil web | Trois modes de même taille avec un accès au classement. |
| Profil et menu iOS | Profil divisé en résultats, compte, progression et paramètres. Menu de dix entrées | Pseudo modifiable, niveau, XP, Elo, parties et victoires classées, déconnexion. Menu compact à quatre entrées. |
| Navigation iOS | Le bouton de retour pointait systématiquement vers l’accueil. Les raccourcis d’exercice et d’invitations ouvraient une page générique | Le retour suit la pile réelle. L’édition du pseudo revient au profil. Le raccourci des conventions ouvre l’exercice d’annonces et « Invitations » ouvre directement le panneau dédié. |
| Table iOS | La feutrine était découpée aux limites des zones sûres, ce qui créait un cadre uni | La feutrine couvre tout le viewport en Solo et Multi. Les cartes, joueurs, plis et commandes gardent les mêmes dimensions et ancrages calculés dans la zone sûre. Le second bouton ouvrant le menu Solo a été retiré. |

La recherche et la courbe utilisent les RPC existantes. Aucune migration, formule Elo ou modification du moteur de jeu n’a été ajoutée.

## Captures

Les captures web emploient des fixtures de présentation. Les captures iOS montrent les composants React Native exécutés par le banc de géométrie React Native Web avec les zones sûres simulées à 852 × 393.

| Écran | Sombre | Clair |
|---|---|---|
| Accueil web | [Sombre](captures/web-home-dark.png) | [Clair](captures/web-home-light.png) |
| Missions ouvertes | [Sombre](captures/web-home-missions-dark.png) | [Clair](captures/web-home-missions-light.png) |
| Classement web et courbe Elo | [Sombre](captures/web-leaderboard-dark.png) | [Clair](captures/web-leaderboard-light.png) |
| Accueil iOS | [Sombre](captures/ios-home-dark.png) | [Clair](captures/ios-home-light.png) |
| Profil iOS | [Sombre](captures/ios-profile-dark.png) | [Clair](captures/ios-profile-light.png) |
| Menu iOS | [Sombre](captures/ios-menu-dark.png) | [Clair](captures/ios-menu-light.png) |
| Table Solo iOS | [Sombre](captures/ios-solo-dark.png) | [Clair](captures/ios-solo-light.png) |
| Table Multijoueur iOS | [Sombre](captures/ios-multiplayer-dark.png) | [Clair](captures/ios-multiplayer-light.png) |

## Vérification

- Web. Build Next.js, typecheck et lint validés. Playwright a validé 17 scénarios de progression et de classement, puis 42 scénarios d’accueil sous Chromium et WebKit.
- iOS. Typecheck et lint validés, 75 tests unitaires, 53 tests Jest Expo et 68 contrôles ciblés de géométrie en paysage réussis. L’export et le graphe Metro ont passé leurs contrôles.
- Sur appareil. La recette tactile et la perception des bords restent à confirmer sur iPhone via Expo Go SDK 58.

[État de la CI GitHub](https://github.com/AntoninKFFR/Contree-KFFR/pull/160/checks)

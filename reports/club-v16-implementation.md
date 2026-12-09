# KFFR Club V16 — rapport de réalisation

État au 9 décembre 2026. Version Club V16 livrée pour recette. PR draft [#160](https://github.com/AntoninKFFR/Contree-KFFR/pull/160), aucune fusion ni livraison de production.

## Référence, branche et isolation

Base réelle de `main` : `19fdcd3cbe3b3872ad2cb6b14796256bb81c998e` (PR 157–159 intégrées). Branche `codex/kffr-club-v16`, worktree `C:/Users/Antonin/.codex/worktrees/kffr-club-v16/Contree-KFFR`. Inventaire intégral du dossier fourni dans [starting-state.json](club-v16/starting-state.json). V13 web, V15 iOS et recette de feutrine corrigée examinées et rendues dans le dossier local `reports/club-v16/references`. Les démonstrateurs ne sont jamais utilisés comme données de production.

Commits fonctionnels : `9ce11eb` (design system/web), `e25d65d` (native/services/pagination), `944ca93` (sections web et responsive), `03c1274` (profil natif, emblèmes et identité PWA). Les correctifs d’intégration couvrent les enchères et la parité (`ca76266`), la preview locale isolée et le tapis partagé (`9cb3c95`), puis le contraste des commandes et écrans avant partie (`9d73fb7`, `c20baef`). Le contrôle de rotation stabilise la donne avant de comparer l’ordre des cartes (`3193fad`). Les assertions des suites Training et profil suivent les rubriques et les commandes paginées (`8c722d6`). Les autres worktrees restent inchangés.

## Design system et surfaces

- Source B1 commune : `lib/ui/club-palette.json`. Sombre : fond `#171C19`, surface `#222B25`, trait `#3C5346`, accent `#A5B49B`, texte `#EDE9DF`. Clair : fond `#F4F2EB`, surface `#E8EBE2`, trait `#C6CFC3`, accent `#45634D`, texte `#232C25`.
- Inter embarqué localement avec licence OFL ; variable web et quatre graisses natives. Chiffres tabulaires. Logo deux cartes en SVG sur le web et vues React Native sur iOS ; anciens assets conservés.
- Surfaces opaques, petits rayons, séparateurs fins, navigation sobre, boutons et champs accessibles. Emblèmes web simplifiés issus des quatre formes du prototype ; aucun changement des seuils ou divisions Elo.
- Tapis : recette CSS intégrale `#244636` et grain exact du prototype ; native utilise trois densités d’un asset local produit à partir de cette recette. Aucun logo ajouté au tapis. Géométrie, éventail, hitboxes, tri à l’atout et positions des joueurs/cartes conservés.

## Matrice des écrans

| Rubrique | Web | Native React Native | Source réelle / comportement |
|---|---|---|---|
| Accueil/navigation | Composition V13 et résumé Elo/XP | Trois modes de même hauteur, résumé à droite, menu compact | RPC Elo, progression et missions existantes |
| Connexion/inscription | Parcours existants habillés B1 | Connexion et inscription email, validations et erreurs | Supabase Auth et validation de pseudo partagées |
| Solo | Habillage table, enchères, menus, résultat | Table plein écran, mêmes ancrages, feedback immédiat | API Solo, contrôleur et moteur conservés |
| Multi/création/rejoindre/lobby | Surfaces et tapis Club | Créer/rejoindre, règles, invitations, sièges et prêts conservés | API autoritaire, Realtime et intentions versionnées |
| Enchères/coinche/surcoinche | Composants existants B1 | Sélections légales et confirmations conservées | Contrats et payloads inchangés |
| Dernier pli/manche/partie | Overlays opaques et accents B1 | Overlays sans flou décoratif, commandes accessibles | Même séquencement du dernier pli et collecte |
| Profil/compte | Identité, édition, rubriques ancrées | Aperçu résultats Solo/Multi, Elo, accès Stats/XP/Compte | Historique et calculs partagés, mise à jour sous RLS |
| Statistiques détaillées | Toutes métriques conservées | Métriques, tableaux et séries répartis sur des pages | `calculateDetailedPlayerStats` partagé |
| Classement | Tableau et nouveaux emblèmes | Tableau paginé, position/pseudo/rang/Elo | RPC public existant, placement et non classé |
| Progression/XP/missions | Pages et résumé réel conservés | Niveau, XP, missions hebdo/permanentes et gains récents paginés | RPC de lecture existants |
| Entraînement/exercices | Catalogue complet et sections sobres | Compétence → exercice → niveau ; 17 modes conservés | Générateurs, versions, records et déblocages existants |
| Duo/records/conventions | Parcours existants habillés B1 | Configurations, invitations et longues corrections paginées | Distinctions local/vérifié et protocole conservés |
| Amis/invitations | Fonctions existantes préservées | Recherche, présence, demandes, retrait, profil et invitations réels | API sociale existante, bearer, contrats de réponse partagés |
| Historique | Filtres et détails conservés | Filtres Solo/Multi, listes et détails paginés | Historique personnel autorisé par les services existants |
| Règles/conventions | Texte et navigation existants | Chapitres, variantes, conventions et valeurs séparés | Textes du dépôt, aucune règle inventée |
| Paramètres | Préférences existantes B1 | Sections paginées, sélecteurs finis de 44 pt | Mêmes préférences, audio, aides et persistance |

## Pagination, clavier et accessibilité native

Aucun import de `ScrollView`, `FlatList`, `SectionList` ou `WebView` dans les sources de l’application. Le composant `PageFlow` répartit le contenu selon l’espace disponible, mesure les blocs et conserve l’état des pages masquées. Il ne masque pas un débordement sous `overflow:hidden` pour simuler l’absence de scroll. Les listes et longs textes ont des pages et boutons explicites. Les exercices chronométrés gardent la question et la réponse visibles en permanence.

Aucune navigation inférieure. Safe areas respectées ; champs avec gestion du clavier. Les choix finis des paramètres utilisent des boutons précédent/suivant plutôt qu’un menu système potentiellement défilant, afin de respecter la contrainte de cette mission. Les contrôles natifs disponibles restent employés pour les interrupteurs et curseurs.

Les réponses de compte précédent sont clôturées par identité/focus ; les mutations ne sont pas rejouées automatiquement. Les fixtures visuelles sont exclusivement dans les tests et leur exclusion du bundle Metro est vérifiée.

## Protection du jeu et des données

Le diff depuis la base est vide pour `engine`, `bots`, `lib/server`, `supabase` et les mécanismes de rythme protégés. Aucun changement de scoring FFB, doctrine V4.1, V5, profils historiques, choix de production, rollback V4, Elo, RLS ou migration. Les nouveaux écrans réemploient les services existants ; les validateurs sociaux ont seulement été extraits vers un module pur pour être importables par Metro.

Les tests à mutations ont exclusivement utilisé une instance locale dédiée `contree-kffr-club-v16` (API `127.0.0.1:58421`, DB 58422). Le lanceur vérifie cette origine avant de créer des utilisateurs temporaires. Aucun compte de production n’a été utilisé pour une mutation automatisée. Aucun fichier `.env` ni credential n’est copié ou committé.

## Vérifications

| Contrôle | Résultat et preuve |
|---|---|
| Baseline web avant UI | 210 fichiers / 2 122 tests réussis, `baseline-web-unit.log` |
| Baseline géométrie native | 223 réussis, 1 échec préexistant de fin de pli en 844, `baseline-native-geometry.log` |
| Web lint / typecheck | Réussis, `web-lint.log`, `web-typecheck.log` |
| Web Vitest final | 211 fichiers / 2 125 tests réussis, `web-unit-final.log` |
| Build Next.js | Réussi, `web-build-local.log` ; build Vercel preview également READY |
| Sécurité DB/social/training/duo/Elo/progression | Les six suites réussies, `db-results.json` et `test-db-*.log` |
| Native lint / typecheck | Réussis, `native-lint.log`, `native-typecheck.log` |
| Native tests unitaires | 75 réussis, `native-unit-final.log` |
| Native navigation/fins de plis | 52 réussis, `native-navigation-final.log` |
| Native géométrie complète | 231 réussis, `native-geometry-final.log` |
| Retouche finale profil, thèmes et grandes polices | 13 réussis, `native-profile-final.log` |
| Retouches finales lobby et démarrage | 28 contrôles géométriques réussis, `native-pregame-final.log` |
| Expo Doctor | 20/20 réussis, `expo-doctor.log` |
| Export Metro iOS | Réussi avec source maps sur le code livré, `metro-ios-export-delivery.log` |
| Bundle iOS final | 1 896 sources, aucun serveur/UI web/fixture, `native-bundle-delivery.log` |
| Configuration native | Paysage gauche/droite uniquement et SDK 58, `native-config-delivery.log` |
| Noms longs et modale native | 4 formats réussis sur le dernier test, `native-long-username-delivery.log` |
| Première campagne E2E (922 cas) | 623 réussis, 293 échecs et 6 non exécutés. Installation WebKit en cours lors de ce passage et anciennes attentes de palette. Résultats détaillés dans `e2e-results.json`. |
| Parcours E2E authentifiés sur l’instance isolée | 13/14 sur le passage groupé. L’invitation Duo, seule en échec au premier passage, réussit au rejeu ciblé. Logs `web-authenticated-delivery.log` et `web-release-checks.log`. |
| Bilan web E2E cumulatif | **922 cas distincts réussis au moins une fois**, avec reprise ciblée des échecs. 401 Chromium mobile, 401 WebKit, 92 smoke, 14 progression, 4 multijoueur, 6 Duo et 4 social. Voir [le relevé](club-v16/e2e-consolidated.json). Ce total ne représente pas un passage unique sans échec. |
| Duo natif avec web | Deux séries complètes de 10 questions, dans les deux sens, avec correction privée et reprise après rechargement. `native-training-ui-delivery.log`. |
| Exercice en partie native, API locale réelle | Pas de mutation pendant la pause, réponse et correction, puis reprise de la table. `native-training-in-game-delivery.log`. |
| Parité web/native et Realtime | 121 cas de présentation réussis, puis scénario PC/native avec Realtime, reprise, forfait et revanche réussi après adaptation à la pagination. Logs `web-native-parity.log` et `web-native-crossplay-recheck.log`. |
| CI GitHub | Les [checks de la PR](https://github.com/AntoninKFFR/Contree-KFFR/pull/160/checks) suivent la tête de branche. Sur `62c3e1a`, le smoke web, le Duo, les deux parcours web/native et les 231 contrôles de géométrie iOS ont réussi. L’étape de compatibilité iOS a signalé cinq nouvelles versions recommandées au sein du SDK 58. Le manifeste et le lockfile mobiles ont été alignés sur ces versions. |

Les anciennes assertions de couleurs et de logo sont adaptées aux valeurs B1 et aux SVG réellement attendus. Les seuils de débordement, cibles tactiles, géométrie, permissions, payloads, persistance et contrôles métier sont conservés. Deux timeouts des tests existants de simulateur sous forte charge concurrente ont été résolus en rejouant Vitest avec 1–2 workers, sans changer les timeouts. Aucune campagne supplémentaire de simulation des bots n’a été lancée.

Les journaux complets restent dans le worktree à `reports/club-v16`. Les résultats bruts incluent les échecs intermédiaires et les reprises. Les captures de la PR proviennent des fixtures publiques de test.

Commandes principales à la racine : `npm run lint`, `npm run typecheck`, `npm test -- --minWorkers=1 --maxWorkers=2`, `npm run build` et `npx playwright test`. Dans `apps/mobile` : `npm run check`, `npm test`, `npm run test:geometry`, `npm run doctor`, `npx expo export --platform ios --source-maps`, `npm run bundle:check` et `npm run native:check`. Les suites Playwright authentifiées et les suites DB ont utilisé la base jetable indiquée ci-dessus.

## Mesures ciblées et limites des preuves

Le test existant de latence mesure cinq réponses sous chaque délai réseau contrôlé : feedback visuel moyen 9,62 ms sous 600 ms de réseau, 9,90 ms sous 1 600 ms ; confirmation moyenne 616,34 / 1 624,62 ms. La suite couvre aussi 8→1 cartes, animation réduite/désactivée, refus réseau et géométrie stable. Ces chiffres viennent du renderer de test React Native Web sur ce PC ; ils ne sont pas des mesures de FPS ou de démarrage d’un iPhone physique.

Le projet reste sur le SDK 58, avec Expo `~58.1.2` et React Native `0.88.1`. Le manifeste Expo Go annonce SDK `58.0.0` et répond en HTTP 200. Le bundle iOS de développement se télécharge en HTTP 200 sur l’adresse LAN. L’API configurée répond en HTTP 401 à une lecture sans session, comme attendu. Avant la mise à jour des dépendances du SDK 58, le premier téléchargement à froid mesuré sur le PC était de 11 021 653 octets en 28,16 s (compilation de développement incluse).

Le projet déclare et demande le paysage. Expo Go et la fenêtre iOS peuvent refuser un verrouillage ; aucun verrouillage ni test tactile sur un iPhone réel n’est revendiqué. Voir la [documentation Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/screen-orientation/). Aucun compte Apple Developer ni build payant nécessaire au parcours fourni.

## Captures et comparaison visuelle

Les références et captures avant restent dans les dossiers locaux `reports/club-v16/references` et `reports/club-v16/before`. Les captures après sont recensées dans [l’index des captures](club-v16/captures.md). Les fichiers `native-<rubrique>-<theme>-<largeur>.png` couvrent douze rubriques × deux thèmes × trois formats (667×375, 852×393, 932×430), avec safe areas simulées. Les captures web couvrent accueil, profil, classement, progression, entraînement, amis, historique, règles, multijoueur, connexion, lobby, enchères, table et paramètres dans les deux thèmes. Les captures natives de jeu couvrent lobby, enchères, pli, dernier pli et résultat. Les données de captures sont des fixtures explicitement isolées ; le code produit utilise les services réels.

| Écran | Sombre | Clair |
|---|---|---|
| Accueil web | [Capture](club-v16/after/web-home-dark.png) | [Capture](club-v16/after/web-home-light.png) |
| Table web et enchères | [Capture](club-v16/after/web-solo-bidding-dark.png) | [Capture](club-v16/after/web-solo-bidding-light.png) |
| Accueil iPhone 15 | [Capture](club-v16/after/native-home-dark-852.png) | [Capture](club-v16/after/native-home-light-852.png) |
| Profil natif | [Capture](club-v16/after/native-profile-dark-852.png) | [Capture](club-v16/after/native-profile-light-852.png) |
| Lobby natif | [Capture](club-v16/after/native-multi-lobby-full-dark-852.png) | [Capture](club-v16/after/native-multi-lobby-full-light-852.png) |
| Résultat natif | [Capture](club-v16/after/native-multi-result-dark-852.png) | [Capture](club-v16/after/native-multi-result-light-852.png) |

Comparaisons effectuées : palette, Inter, identité, trois modes, proportions paysage, profil, sections d’entraînement, tables/listes, filtres, erreurs et absence de débordement. Le contrôle automatisé mesure chaque cible visible et les limites des textes ; les prototypes ne remplacent jamais les règles ou la géométrie du dépôt.

## Écarts et limites restant à valider

- Géométrie réelle du jeu conservée même là où le démonstrateur dessine une disposition approximative ; aucune transposition des ancrages HTML.
- Le profil web conserve toutes les métriques dans une page à rubriques ancrées plutôt que des panneaux exclusifs. Le catalogue web conserve les compétences dépliées et leurs liens profonds ; le native utilise des sous-pages. Cela préserve tous les accès existants et diffère de la navigation du démonstrateur.
- Les cosmétiques débloqués des comptes existants restent visibles ; anciens assets conservés. Les emblèmes Club sont provisoires, comme la référence.
- Le native permet l’inscription email. Le parcours OAuth Google reste celui du web existant ; l’ajout d’un parcours OAuth natif et de ses redirections n’est pas livré dans cette refonte.
- Aucune validation physique d’orientation, du clavier système, du retour haptique, de VoiceOver, de consommation ou de FPS sur iPhone n’est revendiquée. Le protocole ci-dessous est la validation finale sur le téléphone de l’utilisateur.

## Accès et relance

- PR : https://github.com/AntoninKFFR/Contree-KFFR/pull/160 (draft, ne pas fusionner).
- La description de la [PR brouillon](https://github.com/AntoninKFFR/Contree-KFFR/pull/160) donne l’adresse de la preview Vercel vérifiée.
- L’accueil de la preview Vercel et celui du serveur local chargent les trois modes, le manifeste PWA B1 et le service worker. Preuve dans `service-checks.json`.
- Web local : http://127.0.0.1:3116 (configuration Supabase réelle). Le port 3100 reste réservé aux tests sur la base isolée.
- Expo Go : `exp://192.168.1.10:8087`, [QR à scanner](club-v16/expo-go-qr.png). Même Wi-Fi privé que le PC ; le PC doit rester éveillé et le terminal serveur actif.
- Relance Expo depuis le worktree : `node --env-file=C:/Users/Antonin/Documents/Contree-KFFR/.env.local reports/club-v16/start-expo.mjs`. Le lanceur charge les paramètres publics de Supabase pour Expo sans écrire de fichier `.env`. Si l’IP du PC a changé, fournir sa nouvelle adresse IPv4 en argument et régénérer le QR pour `exp://ADRESSE:8087`.
- Relance web réelle : `node --env-file=C:/Users/Antonin/Documents/Contree-KFFR/.env.local reports/club-v16/start-web-preview.mjs`.

## Protocole unique de recette PC/iPhone

1. Ouvrir la preview web sur PC et scanner le QR avec l’iPhone dans Expo Go SDK 58, sur le même Wi-Fi. Se connecter avec les comptes habituels. Tourner l’iPhone en paysage ; vérifier les deux côtés de l’encoche et les limites d’Expo Go décrites plus haut.
2. Comparer les thèmes sombre/clair sur accueil, profil, classement, progression, amis, historique, règles, paramètres et entraînement. Basculer le thème puis fermer/rouvrir l’application ; vérifier la persistance. Vérifier les trois modes simultanément, les petits boutons et les grandes polices.
3. Parcourir les pages des listes, règles, statistiques et paramètres, ouvrir les modales et le clavier. Toutes les commandes doivent rester accessibles sans défilement natif. Modifier puis annuler un pseudo ; tester une erreur de saisie et une reconnexion.
4. Jouer une partie Solo : enchère, coinche/surcoinche si permise, tri selon l’atout, pose, dernier pli, collecte, résultat de manche et de partie. Vérifier qu’aucun joueur/main/pli ne change d’ancrage, puis quitter/reprendre.
5. Créer une table depuis le PC, rejoindre son code depuis l’iPhone avec un second compte, choisir les sièges, régler les règles, inviter un ami, déclarer prêt et lancer. Vérifier que les deux appareils voient les mêmes annonces/cartes publiques et résultats. Mettre brièvement le téléphone en arrière-plan, reprendre et vérifier reconnexion/délais sans double action.
6. Ouvrir calcul/mémoire/déduction/annonces ; répondre, afficher la correction, changer de niveau et reprendre. Vérifier records locaux/vérifiés, déblocages existants et duo avec le second compte.
7. Consulter historique, XP/missions et classement après une partie éligible. Tester le mode hors connexion/PWA sur le web ; rétablir le réseau. Se déconnecter sur un appareil et vérifier qu’aucune donnée privée précédente ne réapparaît.
8. Relever uniquement les écarts observés (écran, thème, taille, action et capture), sans fusionner la PR. Les petits ajustements esthétiques peuvent être faits après cette recette globale.

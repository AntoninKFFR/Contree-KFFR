# Organisation de la CI

Le workflow E2E smoke est le point d’entrée pour chaque PR, chaque push sur main, une demande manuelle et les événements de release. Son check public-smoke garde le nom exigé par la protection de main. Vercel reste le second check requis. La protection de branche est consultée avant la modification et reste gérée dans GitHub.

## Sélection

scripts/ci/select.mjs classe le diff complet entre la base de la PR et le commit testé. Les renommages incluent les chemins supprimés. La liste n’utilise pas l’API des fichiers de PR et sa limite de pagination. Les fichiers inconnus déclenchent le mode exhaustif.

| Changement | Validation ordinaire |
| --- | --- |
| Documentation seule | Sélection et garde finale, suites signalées skipped |
| Présentation web et styles globaux | Contrôles statiques, tous les tests unitaires, build, smoke, quatre lots responsive Chromium/WebKit, Progression UI |
| Application native | Contrôles, build de parité, Expo et les deux parités |
| Composants communs dans lib/preferences et lib/ui | Couverture web et native |
| Moteur et bots | Exhaustive |
| Multijoueur web | Couverture web, sécurité sociale et classement |
| Entraînement | Couverture web, sécurité entraînement et duo, native aussi pour lib/training |
| Progression et classement | Couverture web, sécurité classement et XP |
| Supabase, serveur et API | Exhaustive |
| Dépendances, configuration, CI, AGENTS.md ou fichier inconnu | Exhaustive |

Les composants de présentation React dans components sont web. Les composants natifs sont dans apps/mobile. Les préférences explicitement web sont exclues de la sélection native. Les modifications de tests déclenchent par prudence le mode exhaustif.

Les workflows spécialisés sont appelés par le point d’entrée. Leurs jobs et suites restent exécutés intégralement quand ils sont sélectionnés. Aucun filtre paths ne peut laisser public-smoke en attente. Le garde vérifie le succès de chaque validation attendue, et exige skipped pour les validations non sélectionnées. Un échec de sélection ou de build fait échouer le garde. Une suite non exécutée apparaît skipped et n’est jamais présentée comme une réussite de test.

## Mode exhaustif et releases

Toutes les suites existantes sont appelées sur main et sur workflow_dispatch, et lors des changements sensibles ci-dessus. Lancer manuellement E2E smoke sur la branche de release avant publication. Les événements prereleased et released produisent également une vérification exhaustive. Aucun déploiement ni publication n’est effectué par ce workflow.

## Builds et caches

Un unique job fixture-web produit .next et public dans une archive compressée sans .next/cache. Smoke, responsive, Progression UI et les deux parités téléchargent le même artefact, nommé avec github.sha, dans le même run GitHub. Les consommateurs tournent sous Ubuntu et Node 22 avec les dépendances verrouillées du même checkout. Leur configuration publique utilise une URL locale simulée commune et une clé fictive. Aucune donnée ni clé de production ne figure dans l’artefact.

Les quatre builds authentifiés restent propres à leurs jobs. Ils emploient des clés générées par leurs instances Supabase locales et ne sont donc pas interchangeables avec le build simulé.

setup-node conserve le cache npm. Chaque runner conserve npm ci pour reconstruire node_modules conformément au lockfile. Le cache Playwright contient les binaires de navigateur, avec une clé dérivée des lockfiles et des navigateurs demandés. Les bibliothèques système restent installées dans chaque runner. Les rapports et les quatre lots responsive restent complets. Les contrôles natifs redondants sont conservés dans cette phase.

Le smoke navigateur dispose de 15 minutes pour installation, téléchargement et tests. La compilation dispose séparément de 20 minutes et les contrôles statiques de 15 minutes. Le plafond précédent de 15 minutes couvrait aussi ces deux dernières tâches. Les autres plafonds restent identiques. La concurrence annule les runs obsolètes de la même PR, jamais les workflows spécialisés du même run.

## Mesures

scripts/ci/baseline.json conserve les durées des jobs observées via GitHub pour les PR #170 et #171, avec SHA et run id. Il contient les tentatives retournées par GitHub au moment de la mesure. La tentative finale de #171 réussit en 573 secondes pour le smoke, après l’interruption initiale signalée.

| Mesure historique | PR #170 | PR #171 |
| --- | --- | --- |
| Jobs exécutés | 11 | 16 |
| Minutes cumulées des jobs | 78,83 | 98,95 |
| Chemin responsive, hors attente de runner | 19 min 21 s | 16 min 40 s |
| Builds web simulés | 5 | 5 |
| Builds web authentifiés | 0 | 4 |

Après mutualisation, le mode exhaustif utilise un build simulé et quatre builds authentifiés, contre neuf builds au total auparavant. Un changement purement visuel web utilise un build simulé et évite les trois jobs Expo et les cinq jobs authentifiés. Une modification documentaire évite les installations et builds applicatifs.

Les gains temporels restent des estimations avant observation des nouveaux runs. Le retrait des quatre compilations simulées économise environ 2 à 3 minutes cumulées de compilation, avec un coût ajouté de transfert d’artefact. Pour un changement visuel qui aurait déclenché toutes les suites, les huit jobs natifs et authentifiés représentaient 42 minutes de runner sur #171. Le temps réel dépend du cache, de l’attente des runners et des tests. La durée du chemin critique peut rester dominée par le responsive.

Les mesures après modification seront relevées sur cette PR, en distinguant durée des jobs, attente et temps de transfert. La PR de CI est sensible et déclenche volontairement la couverture exhaustive.

## Méthode de travail

Une mission classique termine après les validations locales ciblées, le commit, le push et la PR en brouillon. Une mission /goal suit les résultats GitHub et Vercel du dernier SHA et corrige les échecs jusqu’à stabilisation complète. Conserver un polling espacé et lire les logs seulement lors d’un changement significatif.


## Première mesure sur la PR #172

Le run 48815605980, tentative 1, teste be444f28a668f3711213fe5850d5d7b716ce6bfa en mode exhaustif. Il comporte 19 jobs, contre 16 dans la mesure historique #171. Les trois jobs supplémentaires séparent la sélection, les contrôles et le garde requis.

| Mesure | Avant, PR #171 | Premier passage optimisé |
| --- | --- | --- |
| Builds web simulés | 5 | 1 |
| Builds authentifiés | 4 | 4 |
| Durée du job smoke | 573 s, contrôles et build compris | 346 s, navigateur et installation |
| Chemin critique observé | 1 000 s, responsive hors attente | 1 017 s, ensemble du run |
| Minutes cumulées | 98,95 | 111,78, avant relance du job classement |

Ces deux durées de smoke n’ont pas le même périmètre. La séparation corrige le risque d’interruption dû au plafond cumulé. La compilation partagée prend 43 secondes dans le premier passage. Le transfert de son artefact reste de l’ordre de quelques secondes par consommateur.

La première mesure exhaustive ne démontre pas une réduction globale du temps runner. L’installation Playwright de Progression UI prend 457 secondes, pour 53 secondes de tests. Les relances nécessaires à la stabilisation sont à comptabiliser séparément. Le gain de sélection sur les changements visuels reste une projection, les huit jobs natifs et authentifiés évités représentaient 42 minutes sur #171.

| Type de diff isolé | Jobs sélectionnés, gardes compris | Builds |
| --- | --- | --- |
| Documentation | 2 | 0 |
| Présentation web | 11 | 1 |
| Application native | 8 | 1 |
| Bibliothèques partagées | 14 | 1 |
| Multijoueur web | 13 | 3 |
| Entraînement web | 13 | 2 |
| Progression et classement | 13 | 3 |
| Sécurité, dépendances, CI ou fichier inconnu | 19 | 5 |

Ces nombres proviennent du graphe et du sélecteur. Ils excluent les entrées skipped sans runner et ne constituent pas des temps mesurés. Un diff mêlant plusieurs catégories cumule leurs validations.


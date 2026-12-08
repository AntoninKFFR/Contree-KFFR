# V4 · Phase 4 · Tactique et jeu en équipe

PR [#158](https://github.com/AntoninKFFR/Contree-KFFR/pull/158) · Issue [#156](https://github.com/AntoninKFFR/Contree-KFFR/issues/156) · Base : `7997091a03d4899abd69453d7544546aeebe2c4f`. Les références A, C et D restent celles de la [phase 3](bot-v4-phase3.md). E (`advanced_rules_v4_tactical`) est D avec un départage tactique expérimental au jeu de la carte. Le parcours officiel utilise toujours A.

## Deux défauts reproduits

Les utilités et différentiels ci-dessous sont les moyennes sur **les mêmes 40 mondes valides**. « Pli suivant » compte les mondes où le camp du bot gagne le pli après celui en cours. « Objectif » compte les mondes où ce camp fait son contrat ou provoque la chute.

| Seed, tour | Carte | Utilité terminale | Différentiel brut des plis | Pli suivant / 40 | Objectif / 40 |
|---|---|---:|---:|---:|---:|
| 31971049, 11 | 7♦ | −170,75 | −100,65 | 23 | 4 |
| 31971049, 11 | A♦ | −169,50 | −100,85 | 22 | 4 |
| 31971008, 3 | 8♥ | 183,75 | 21,80 | 33 | 31 |
| 31971008, 3 | 10♥ | 187,50 | 28,10 | 33 | 31 |

- **31971049, tour 11.** À la dernière place, l'adversaire a déjà gagné le pli à l'as de pique. C et D lui donnent 11 points en jouant l'as de carreau. Leur sélection contient le 7 et l'as de carreau, parmi six cartes légales. L'avantage terminal de 1,25 point pour l'as est sensible aux continuations heuristiques et aux arrondis du score FFB. La carte ne gagne aucun contrat supplémentaire et les deux mesures qui observent les plis sont légèrement défavorables. E joue le 7 comme A, avec un seuil de 4 et une erreur standard appariée de 1,97. [Bot Review](bot-v4-phase4-data/review-31971049-turn11.json)
- **31971008, tour 3.** A, C et D coupent du 10♥ au dernier siège. Le 8♥ gagne le même pli et conserve le 10♥ pour la suite. Les continuations simulées valorisent le 10♥ dans le différentiel brut, mais l'avantage terminal vaut 3,75 points avec une erreur standard appariée de 15,05. Le nombre de contrats et de plis suivants gagnés reste identique. Le roi et la dame d'atout sont légaux et hors présélection. E coupe du 8♥ avec un seuil plafonné à 12. Il s'agit d'un arbitrage sur une estimation incertaine. [Bot Review](bot-v4-phase4-data/review-31971008-turn3.json)

## Évaluation et départage

`monteCarloCandidates()` limite la présélection à quatre cartes. Le bon coup est déjà candidat sur les deux défauts reproduits. E réserve une place à la préférence tactique publique quand elle manque et garde la limite de quatre. `rolloutRound()` applique la politique heuristique V4 à tous les sièges après le premier coup. Les positions et scores ne prétendent donc pas représenter un partenaire humain ou sa stratégie de signalisation.

`teamScore()` prend le différentiel terminal en classique. `advancedUtility()` donne davantage de poids à la réalisation du contrat sur les objectifs spéciaux et doublés. Les traces facultatives de `chooseWithConstrainedWorlds()` exposent pour chaque carte l'utilité terminale, le différentiel brut de plis, le nombre de plis suivants gagnés et la réalisation de l'objectif du camp, ainsi que l'écart et la dispersion appariés lors d'un départage. Le score de jeu du moteur reste celui de la table.

E utilise la préférence locale lorsque l'écart d'utilité ne dépasse pas un seuil de 4 à 12 points, modulé par l'erreur standard des écarts sur les mêmes mondes. Le seuil est une règle de décision exploratoire et ne constitue pas un intervalle de confiance calibré. Un écart supérieur conserve le choix simulé, y compris un sacrifice. En dessous du quart du nombre visé de mondes, avec un minimum de quatre plafonné à la cible, E privilégie la préférence locale ou l'heuristique légale et trace `few-worlds`. À zéro monde, la raison distingue l'absence de répartition faisable et l'épuisement du budget de génération. Le nombre de continuations garde le budget de phase 3.

La préférence de E exploite l'ordre des sièges actifs, la main propre, les cartes publiques et les chicanes démontrées. Elle considère tout adversaire encore à jouer susceptible de posséder et jouer une carte supérieure tant que l'information publique ne l'exclut pas. Cette approximation est conservatrice. Elle distingue une charge de points sûre d'une défausse sur un partenaire encore exposé, accorde une valeur de conservation aux maîtres et aux atouts, et cherche la plus petite coupe sûre. Une reprise sûre proposée sur un pli chargé reste soumise au départage. La purge garde sa priorité et son arrêt effectif sur un maître hors atout lorsqu'il n'y a plus d'atout adverse.

## Jeu avec le partenaire et fins de manche

| Position | A | C | D | E | Observation |
|---|---|---|---|---|---|
| 31971000, t6 | 9♣ | 7♥ | 7♥ | 9♣ | Troisième siège, partenaire provisoirement maître. E conserve l'atout. |
| 31971001, t22 | 9♦ | 9♦ | 9♦ | A♦ | Troisième siège, E charge quand l'adversaire restant ne peut plus battre le partenaire. |
| 31971001, t19 | 10♣ | 10♣ | 10♣ | 10♣ | Quatrième siège, charge sûre préservée. |
| 31971019, t22 | 7♠ | 7♠ | 7♠ | 7♠ | Le 10♥ peut reprendre le pli. La simulation garde le 7♠. |
| 31971006, t7 | 10♠ | 8♠ | 8♠ | 8♠ | Le 10 reste en main dans le pli adverse perdu. |
| 31971007, t15 | A♥ | A♥ | A♥ | A♥ | Surcoupe au plus petit atout suffisant, deux majeurs conservés. |
| Générale 31971001, t13 | 9♣ | 9♣ | 9♣ | 9♣ | Deuxième siège actif, le partenaire est provisoirement maître. |
| Générale 31971002, t13 | Q♦ | Q♦ | Q♦ | 10♦ | Deuxième siège actif, le pli du partenaire est certain. |
| Générale 31971000, t17 | 7♠ | 7♠ | 7♠ | A♠ | Troisième et dernier siège actif, charge sûre. |

Six contrôles de fin de manche portent sur des mains de deux ou trois cartes en classique, coinche, surcoinche, Capot et Générale. Le test part du JSON public Bot Review, génère trois mondes compatibles par position et explore les coups légaux avec un plafond de 6 000 nœuds par carte candidate et par monde. Le score terminal du moteur inclut le dix de der, les multiplicateurs et les objectifs spéciaux. Sur 31971010 au tour 20, A choisit le 10♣ et C/D/E le J♠. L'écart cumulé de A au meilleur coup sur les trois mondes est de 430 points en classique et de 1 040 en coinche, contre zéro pour C/D/E. Les autres contrôles sont à égalité selon cette mesure. L'oracle connaît la répartition pour chaque monde **synthétique**, à titre de référence hors production. Ce calcul ne résout pas le problème à information imparfaite et ne mesure pas un gain moyen sur des fins de manche quelconques.

Les replays Bot Review sont indépendants des mains cachées. Pour chacune des deux corrections principales, le test reconstruit la vue avec les mains adverses masquées, puis fournit deux répartitions différentes compatibles avec cette même vue. Le coup et la trace restent identiques. Les tests de purge vérifient la carte effectivement jouée, notamment les maîtres hors atout aux seeds 16 et 235.

## Reproduction

```sh
npx vitest run tests/botPhase4Tactics.test.ts tests/botPhase3Tactics.test.ts tests/botTrumpPurge.test.ts tests/constrainedMonteCarlo.test.ts tests/offlineOracle.test.ts
npx vite-node --config vitest.config.ts scripts/reviewTrumpLead.ts reports/bot-v4-phase4-data/review-31971049-turn11.json
npx vite-node --config vitest.config.ts scripts/benchmarkAdvancedRules.ts --variant=classic-reference --match=A:E --pairs=25 --seed=42160001
npx vite-node --config vitest.config.ts scripts/benchmarkAdvancedRules.ts --variant=classic-reference --match=A:E --pairs=25 --seed=42180001
npx vite-node --config vitest.config.ts scripts/summarizeAdvancedRulesBenchmark.ts reports/bot-v4-phase4-data
npx vite-node --config vitest.config.ts scripts/benchmarkTacticalLoad.ts
```

Le script de tournoi ajoute `1000 × indice de variante` à la seed d'entrée. Chaque seed joue deux matchs à 1 000 points avec camps inversés. Le bootstrap rééchantillonne les paires et non les parties individuelles. Les résultats incluent les scores par partie, les métriques par stratégie et le nombre de mondes utilisés par décision. [JSON bruts](bot-v4-phase4-data/)

## Benchmarks appariés

Toutes les seeds de tournoi sont nouvelles par rapport aux phases précédentes. Les deux duels Annonces partagent leurs seeds. Les intervalles à 95 % sont des percentiles du bootstrap par paire. Les bornes identiques sur les tout petits lots reflètent les paires observées et sous-estiment l'incertitude sur d'autres donnes.

| Lot | Seed effective | Victoires E | Différentiel E par partie | IC 95 % victoires / différentiel | Contrats E / référence | Chutes provoquées E / référence |
|---|---|---:|---:|---|---|---|
| Classique, E contre A | 42160001, 42180001 | 55/100 | +41,10 | 49–61 % / [−14,40 ; +97,10] | 238/312 / 234/319 | 85 / 74 |
| Classique, E contre D | 42195001 | 7/12 | +133,33 | 50–75 % / [+5,00 ; +320,83] | 27/38 / 22/35 | 13 / 11 |
| Annonces, E contre A | 42191001 | 7/20 | −90,50 | 20–50 % / [−233,50 ; +43,50] | 41/62 / 44/61 | 17 / 21 |
| Annonces, E contre D | 42191001 | 10/20 | +41,50 | 50–50 % / [+8,50 ; +82,00] | 45/61 / 45/64 | 19 / 16 |
| Coinche imposée, E contre D | 42209001 | 4/8 | +107,50 | 50–50 % / [+2,50 ; +210,00] | 13/21 / 11/21 | 10 / 8 |
| Surcoinche imposée, E contre D | 42220001 | 4/8 | 0,00 | 50–50 % / [0,00 ; 0,00] | 0/4 / 0/4 | 4 / 4 |

En classique face à A, E gagne 28/50 puis 27/50 et affiche +47 puis +35,20 points par partie. Ses entames d'atout productives sont respectivement de 138 et 129, contre 130 et 127 pour A. Il tire 218 puis 182 atouts adverses, contre 197 puis 189 pour A. Ces totaux dépendent du nombre de manches et des situations d'entame. Les tests de purge vérifient le comportement sur une même position.

Dans chacun des lots doublés, chaque stratégie réussit ses 4 coinches défensives sur 4. Dans le lot surcoinché, chacune perd ses 4 surcoinches en attaque. Le contrat forcé est 110♥ à l'ouverture, sur des donnes qui n'ont pas été sélectionnées pour rendre ce contrat faisable. Le surcoinché est donc un contrôle de légalité et d'exécution sur quelques donnes. Le test de fin de manche complète ce lot par un contrôle du score exact. Les autres lots n'ont enregistré aucun contrat doublé.

| Lot pour E | Appels Monte Carlo | Mondes valides / appel | Rejet | Partiels / très peu / zéro | Départages près de l'égalité |
|---|---:|---:|---:|---|---:|
| Classique contre A | 4 731 | 37,77 | 0 % | 0 / 0 / 0 | 154 |
| Classique contre D | 551 | 38,16 | 0 % | 0 / 0 / 0 | 22 |
| Annonces contre A | 906 | 33,48 | 44,66 % | 324 / 25 / 1 | 30 |
| Annonces contre D | 921 | 33,32 | 45,52 % | 334 / 21 / 5 | 36 |
| Coinche imposée | 294 | 34,99 | 0 % | 0 / 0 / 0 | 14 |
| Surcoinche imposée | 42 | 19,00 | 0 % | 0 / 0 / 0 | 3 |

Le rejet rapporte les tentatives rejetées à tous les tirages. « Très peu » compte les appels ayant déclenché `few-worlds` et appartient aux partiels. « Zéro » compte les replis complets. Sur le duel Annonces contre E, D a 310/926 appels partiels et quatre replis complets. Le changement de politique modifie les historiques rencontrés. Les différences de rejet et de repli entre les bras sur l'ensemble d'un tournoi ne mesurent donc pas un changement du solveur.

Les temps de jeu de la carte en classique face à A sont, par groupe, de 54,27 / 189,32 / 276,44 ms et 55,49 / 189,65 / 279,55 ms pour A contre 55,57 / 193,93 / 295,56 ms et 54,95 / 195,59 / 289,94 ms pour E (moyenne, p95, p99). Plusieurs processus locaux tournaient pendant ces tournois. Le contrôle ci-dessous isole le coût de calcul et la file d'attente dans un même processus.

Les autres lots se reproduisent avec les mêmes commandes que le classique et les paramètres suivants.

| Variante | Duel | Paires | Argument `--seed` |
|---|---|---:|---:|
| `classic-reference` | `D:E` | 6 | 42195001 |
| `announcements` | `A:E` et `D:E` | 10 chacun | 42190001 |
| `coinche-stress` | `D:E` | 4 | 42200001 |
| `surcoinche-stress` | `D:E` | 4 | 42210001 |

## Latence locale

88 positions classiques offrant au moins deux coups légaux, issues de 12 donnes à partir de la seed 42310001. Les mêmes positions sont rejouées après échauffement pour A et E. Un processus Node 22.22.0 admet une ou quatre demandes à la fois sur un même event loop. Le temps de service mesure l'exécution du bot. Le temps de réponse inclut son attente derrière les autres décisions de la vague. [Mesures brutes par décision](bot-v4-phase4-data/load/local.json)

| Bot | Demandes simultanées | Service moyen / p95 / p99, ms | Réponse moyenne / p95 / p99, ms |
|---|---:|---|---|
| A | 1 | 51,49 / 113,61 / 123,79 | 51,55 / 113,61 / 123,83 |
| E | 1 | 50,91 / 111,20 / 115,21 | 50,98 / 111,21 / 115,22 |
| A | 4 | 49,86 / 107,94 / 125,50 | 125,37 / 298,89 / 357,66 |
| E | 4 | 50,42 / 109,02 / 115,73 | 126,75 / 304,64 / 382,12 |

Le coût de service est proche pour les deux bots sur cette charge. La file d'attente domine la queue de latence aux deux p95 et p99. Avec 88 positions, le p99 correspond au maximum observé. La mesure exclut HTTP, base de données, déploiement et contraintes CPU de production.

## Recommandation

**Garder V4 officiel.** E corrige deux décisions reproductibles et conserve les acquis vérifiés sur la purge et les fins de manche. Le classique présente un signal favorable mais son intervalle inclut l'égalité. En Annonces, E reste derrière A sur le lot indépendant. Le duel direct E–D ne démontre ni régression du départage tactique ni supériorité au taux de victoire. Les annonces laissent de nombreuses décisions avec un échantillon partiel. Les tests de légalité et d'indépendance des mains cachées sont favorables.

Conserver E dans Bot Lab et le benchmark. Avant une promotion, vérifier le jeu avec un partenaire humain et l'effet des différentes continuations heuristiques sur les maîtres conservés. Les tests actuels couvrent l'exploitation de chicanes publiques et les charges sûres. Ils laissent ouverte la valeur des signaux à travers plusieurs plis et le cas où une défausse du partenaire ne permet pas de déduire une intention. Une mesure de charge de l'environnement cible compléterait le contrôle local. Le parcours de retour à A repose toujours sur `OFFICIAL_V4_CARD_MODE = "v4"`. Toute mise en service d'E demanderait une décision du propriétaire et un branchement explicite du sélecteur qui puisse être annulé par ce réglage.

## Vérifications

64 tests ciblés, `npm run typecheck`, `npm run lint` et `git diff --check`. Les contrôles distants sont associés au SHA en tête de la [PR brouillon #158](https://github.com/AntoninKFFR/Contree-KFFR/pull/158/checks).

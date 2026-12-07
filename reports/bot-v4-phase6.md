# V4 · Phase 6 · Enchères, entames et continuations

PR [#158](https://github.com/AntoninKFFR/Contree-KFFR/pull/158) · Issue [#156](https://github.com/AntoninKFFR/Contree-KFFR/issues/156) · Base `18477cd0620576cbab41a7536554e25214f84acc`. Le jeu officiel reste V4. Les entraînements continuent à corriger selon V4.1. Les références A, C, D et E restent rejouables.

## Variantes à mesurer

| Duel | Comparaison |
|---|---|
| E:F | Même jeu de la carte. F ajoute les enchères expérimentales `advanced_rules_strategic_bidding`. |
| E:G | Mêmes enchères V4.1 et mêmes continuations. G ajoute les entames vers le partenaire `advanced_rules_partner_plan`. |
| G:H | Mêmes enchères V4.1 et mêmes préférences au coup joué. H ajoute les continuations `advanced_rules_partner_rollout`. |

A désigne V4 officiel, B la purge contrôlée, C les mondes contraints, D les mondes contraints avec purge et E le départage tactique de phase 4. F, G et H sont disponibles dans le registre de simulation. Le parcours de test humain de phase 5 continue de jouer E. [Phase 5](bot-v4-phase5.md)

## Enchères

F part de V4.1 et réutilise la preuve défensive de phase 5. Quand V4.1 passe, F peut coincher si sa ligne d'entame retire assez de points au preneur. Quand la table impose de battre la défense, il peut aussi coincher si cette ligne lui garantit au moins autant de points que le maximum du preneur. Le calcul inclut le dix de der dans la borne adverse et la Belote adverse éventuelle. Il réserve cette preuve aux contrats couleur avec fourniture obligatoire et aux tables où les annonces ne participent pas au seuil du contrat. Un seuil numérique plus bas ne suffit pas à lui seul.

- Sur 110♥, 120♥ et 130♥, `J♥ 9♥ A♥ 10♥ A♣ 7♣ 7♦ 8♠` avec l'entame peut retirer 73 points en tirant l'atout et en encaissant l'A♣. Il reste au plus 109 points au preneur, Belote comprise. V4.1 passe, F coinche. Sur 80 à 100, cette même main garde la contre-enchère de V4.1.
- Sur une table plafonnée à 80, une main construite qui assure 94 points contre 88 au maximum chez le preneur peut coincher malgré cette borne supérieure à 80. Si la table permet au preneur de réussir sans battre la défense, F passe.
- Avec `9♥ A♥ 7♥ 10♠ 10♦ K♦ 7♦ 8♣`, une sonde personnelle à 80 suivie d'un soutien à 90 mène toujours à 100. Si le partenaire saute à 110, V4.1 relance à 120. F passe. Le message public améliore le potentiel collectif, mais cette main dépend encore du partenaire et son plafond individuel dans la trace est 100. Il reste à mesurer combien de relances utiles cette prudence retire.
- Les ouvertures, les changements d'atout justifiés par une alternative autonome, les Surcoinches et le Capot gardent leurs voies V4.1. Les tests de phase 5 couvrent ces décisions. Les enchères adverses restent des indications de force, pas une preuve de répartition ou de possession de J–9.

## Jeu en équipe et choix sur plusieurs plis

G distingue deux faits publics d'un indice. Une chicane démontrée et l'absence d'atout chez les deux adversaires peuvent rendre **possible avec certitude** une coupe du partenaire. Le partenaire peut toujours choisir de défausser selon les règles. Si aucun atout ne reste hors de la main propre et que les deux adversaires ont montré une chicane, une carte plus haute encore inconnue dans cette couleur appartient au partenaire. En revanche, la couleur annoncée puis effectivement entamée par le partenaire suggère seulement un retour. Une chicane adverse connue avec coupe encore possible invalide cet indice. Une défausse seule ne code aucune demande.

Les nouvelles entames utilisent une petite carte non maîtresse. La purge E garde la priorité et les maîtres hors atout sûrs restent à encaisser avant de transmettre la main. Le retour probabiliste peut entrer dans les candidats Monte Carlo et gagner un départage proche. Il ne sert pas au repli quand les mondes manquent, ni quand le moteur ne simule pas. H utilise, dans les continuations, la purge E, l'encaissement sûr après arrêt de purge et les entames fondées sur des faits publics. Il n'y force aucun retour probabiliste. Les continuations voient uniquement les mains échantillonnées des acteurs simulés et les informations qui deviennent publiques au fil du jeu. Le nombre maximal de candidats et le budget de simulations restent ceux de E.

| Rejeu | Avant | Après |
|---|---|---|
| Donne construite, après quatre plis | E entame 7♠. | G et H entament 7♣. Le partenaire coupe de son dernier atout, le 10♥, puis encaisse l'A♦. Le test obtient deux plis et 37 points sur cette continuation légale. |
| Même donne, un pli plus tôt | G utilise les continuations habituelles. | H utilise des entames planifiées et change les utilités simulées avec la même cible et le même nombre de mondes valides. |
| Seed 62630016, tour 8 | E entame A♦. | G et H jouent 9♣. A♦ vaut −22,31 et 9♣ −24,62 sur les mêmes mondes. Le retour gagne le départage, sur un indice probabiliste. |

Le rejeu Bot Review vérifie l'identité de la décision et de la trace avec les mains adverses masquées et avec une répartition compatible substituée. Les cas déterministes démontrent les mécanismes. Ils ne mesurent ni un avantage général ni l'accord d'un partenaire humain.

```cmd
npx vitest run tests/botPhase6Strategy.test.ts tests/botPhase5Bidding.test.ts tests/botPhase4Tactics.test.ts tests/botTrumpPurge.test.ts tests/constrainedMonteCarlo.test.ts
```

## Benchmarks depuis CMD

Au besoin, installer les dépendances avec `npm ci`. Le lanceur part du checkout courant de la branche et refuse un changement du SHA ou de fichiers suivis pendant la mesure.

```cmd
scripts\benchmarkBotsLocal.cmd --help
scripts\benchmarkBotsLocal.cmd --match=E:F --preset=rapide --rules=classic-reference --seeds=62600001,62601001
scripts\benchmarkBotsLocal.cmd --match=E:G --preset=standard --rules=classic-reference,announcements --seeds=62610001,62611001
scripts\benchmarkBotsLocal.cmd --match=G:H --preset=standard --rules=classic-reference --seeds=62610001,62611001
scripts\benchmarkBotsLocal.cmd --match=E:H --preset=approfondi --rules=classic-reference --seeds=62620001,62621001,62622001,62623001
```

Les presets rapide, standard et approfondi représentent 20, 200 et 1 000 parties **par configuration**. `--games=N` choisit une taille paire à la place du preset. Chaque seed joue les deux permutations de camps à 1 000 points. Les bases indiquées sont exactes pour chaque configuration. Les plages se chevauchant sont refusées. La progression reste au terminal. Les JSON sont enregistrés sous `benchmarks-local\<SHA>\<date>-<duel>\`, avec un fichier par configuration et groupe dans `raw\`. Le résumé indique les deux identifiants, les seeds, le score, les contrats et soutiens, les Coinches, les Surcoinches, les entames, les latences et le bootstrap par paire. Les percentiles de latence restent séparés par groupe.

**Transmettre à ChatGPT le `summary.json` dont le chemin est affiché en fin de commande.** Joindre aussi `raw\` pour examiner une partie, ses enchères et ses contrats. Le bootstrap sur quelques paires sert uniquement à contrôler le format. Attendre les résultats manuels pour juger les variantes.

## Chantiers suivants

- **Fins de manche.** Comparer les continuations par recherche exhaustive bornée sur deux ou trois cartes dans des mondes compatibles. Conserver un plafond de nœuds et un résultat explicite pour les branches coupées. Agréger les utilités par monde avant le choix du coup public.
- **Score global.** Tester d'abord des positions proches de la cible. Comparer un objectif de probabilité de victoire de partie au différentiel de la manche avec le score et les règles existants. La prise de risque peut avoir une valeur différente à 950–930 et à l'ouverture.
- **Habitudes humaines.** Commencer par des replays locaux et des signaux publics répétés. Réduire leur poids quand les observations sont rares ou contradictoires. Conserver une politique sans préférence personnelle pour un partenaire sans historique. Les conventions restent des hypothèses.

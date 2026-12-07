# Phase 2 de l’issue #156 — simulations Monte Carlo contraintes

La [phase 3](bot-v4-phase3.md) mesure les règles étendues séparément et introduit des tirages guidés par les annonces.

Cette phase prolonge [l’audit du jeu de la carte](bot-v4-trump-audit.md). Le profil officiel, la doctrine d’enchères et les règles qui attribuent les points sont ceux de V4. Les deux nouveaux profils de simulation partagent les mêmes enchères V4.1.

| Bras | Jeu de la carte |
|---|---|
| A | V4 officiel |
| B | V4 et purge contrôlée, avec le correctif d’arrêt de cette phase |
| C | V4 et simulations contraintes |
| D | Simulations de C et purge de B |

Le B initial des 24 parties reste rejouable au commit `3e13ddcd32fdac33bf1108b0f1a403a3ee5a7b6e`. Dans cette phase, B et D encaisseront un maître hors atout si aucun adversaire ne peut détenir d’atout et que le choix calculé était une entame atout. Sans maître de côté, tirer peut rester une manière d’encaisser un maître d’atout. Une coupe ou une fourniture imposée est hors de ce garde-fou.

## Informations certaines et hypothèses

| Information | Traitement |
|---|---|
| Main de l’acteur, cartes tombées, places restantes | Partage unique du jeu de 32 cartes. Chaque joueur a huit cartes moins ses cartes jouées, y compris dans le pli courant. Le partenaire inactif d’une Générale conserve ses huit cartes. |
| Chicanes, coupe, montée et surcoupe | Les cartes jouées servent de contraintes. On reconstitue la main possible du joueur au moment du coup et on appelle la règle de légalité du moteur avec les options de la table. Une absence de montée peut exclure certains rangs et en laisser d’autres possibles. Derrière le partenaire et quand la défausse sans surcoupe est autorisée, les déductions diffèrent. Si fournir est facultatif, la validation rejoue les coups avec la main entière au lieu d’exclure des rangs sur une main partielle. |
| Atouts restants | Le jeu restant détermine les rangs d’atout non joués. Les domaines du solveur suppriment les sièges impossibles pour chaque rang, puis les quotas limitent les combinaisons restantes. Un siège encore présent dans un domaine n’est pas une attribution certaine. L’estimation utilisée par B pour une purge garde son calcul conservateur, commun à D. |
| Enchères publiques | Les annonces à la couleur sont des indices, jamais des obligations de détention. Le chemin avancé leur donne une petite pondération sur les atouts admissibles. En couleur classique, C conserve une distribution uniforme sur les attributions compatibles avec les faits. |
| Annonces et Belote publiques | Les rangs révélés au public fixent la détention des cartes correspondantes. Le rang d’un carré de 150 ou de 200 est déjà déterminé par sa valeur. Pour les détails masqués, les annonces des mains simulées doivent reproduire le type, la valeur et le camp gagnant observables. Une Belote révélée fixe Roi et Dame. Le rejeu vérifie la déclaration et ses points. Les détails d’annonces masqués du serveur ne sont jamais injectés dans une simulation. |

Le solveur compte les répartitions compatibles avec les quotas et les domaines avant de tirer. Il vérifie ensuite chaque donne en rejouant les cartes et événements publics. Tous les coups candidats sont évalués sur les mêmes mondes. Une donne rejetée ne participe ni au score ni au départage. Le budget de continuations reste de 80 pour V1 et de 40 pour le chemin avancé avant répartition entre les candidats. Les tentatives de répartition sont limitées à deux fois le nombre de mondes demandé. Une décision peut donc utiliser moins de mondes si les derniers tirages sont rejetés.

Si les quotas et contraintes ne permettent aucune attribution, la trace affiche `no-feasible-assignment`. Si aucune donne ne passe la validation complète dans le budget de tirages, elle affiche `no-valid-world-in-budget`. Dans les deux cas, le moteur choisit l’heuristique légale et applique les garde-fous du profil. Les anciennes branches V4 sont conservées pour comparer les effets. Leur validité est estimée via des sondes distinctes, sans faire entrer leur coût dans les temps de décision.

## Cas reproductibles

- `npx vitest run tests/constrainedMonteCarlo.test.ts tests/botTrumpPurge.test.ts` couvre les rangs impossibles, les chicanes, les variantes de coupe et de montée, les quotas, Belote, annonces masquées, les deux motifs de repli et les permutations de mains inconnues. Les tests rejouent aussi des historiques légaux à la couleur, en SA et en TA.
- Seed 878, après quatre plis. Le roi d’atout retire le dernier atout adverse et garde la main. Le bot joue hors atout à l’entame suivante.
- Seed 235, après deux plis. Deux atouts restent uniquement chez le partenaire. V4 rejoue atout. B et D jouent l’As de trèfle maître. Seed 16, après cinq plis, B et D jouent l’As de pique alors que V4 joue le dernier atout propre.
- Seeds 275 et 102. Le preneur ou son partenaire reprend la main et protège un maître exposé en entamant atout. Seed 7. Le bot conserve son atout de coupe.
- `npx vite-node --config vitest.config.ts scripts/reviewTrumpLead.ts <export.json> [decisionId]` affiche les quatre décisions, les comptes de purge, la trace du Monte Carlo contraint et une sonde V4. Les nouveaux exports transportent les annonces publiques et la Belote. Un ancien export sans ces champs ne permet pas de reconstituer ces deux observations.

| Seed, plis terminés | A | B | C | D | Sondes V4 incompatibles (sur 16) |
|---|---|---|---|---|---:|
| 16, 5 | 7♥ | A♠ | 7♥ | A♠ | 3 |
| 235, 2 | J♥ | A♣ | A♣ | A♣ | 15 |
| 275, 3 | 9♣ | J♥ | 9♣ | J♥ | 0 |
| 102, 4 | 8♣ | J♥ | 8♣ | J♥ | 12 |
| 878, 4 | 10♠ | K♥ | 9♠ | K♥ | 12 |
| 302, 4 | 10♦ | 10♦ | 10♦ | 10♦ | 14 |

La seed 235 montre que l’information seule peut changer le coup. Les seeds 275, 102 et 878 montrent un apport propre de la purge. La seed 302 conserve le 10♦ malgré la correction des mondes. Ce choix dépend aussi des candidats et de la continuation heuristique.

## Mesures

Les matchs utilisent les mêmes seeds avec inversion des camps. Le lot exploratoire de six parties par confrontation sur 20260917–20260919 donne 3/6 victoires à B, C et D. C et D ont chacun +55 points de différentiel moyen au lieu de 0 pour B. Ce lot a servi à déclencher des essais plus larges, pas à sélectionner un profil officiel.

Reproduction d’un groupe de 50 parties. Remplacer la seed par 20261207, 20270301 ou 20270415 pour les autres groupes, et remplacer `A:C` par `A:D` pour la variante combinée.

```powershell
npm run benchmark:advanced-rules -- --variant=classic-reference --match=A:C --pairs=25 --seed=20260917
```

Le temps de décision exclut l’application du coup et les sondes. Des groupes ont tourné en parallèle sur la même machine. Comparer les temps d’un bras à ceux de son adversaire dans le même groupe. Pour A et B, la sonde vérifie deux tirages bruts aux entames après deux et cinq plis. Ses proportions ne représentent pas toutes les simulations du moteur. Pour C et D, les volumes portent sur toutes les décisions où la simulation contrainte a été appelée.

| Classique, A puis variante | Parties | Victoires | Différentiel moyen de la variante | Contrats réussis | Chutes provoquées | Premiers plis gagnés | Entames atout productives | Atouts adverses retirés |
|---|---:|---|---:|---|---|---|---|---|
| A–B | 48 | 24–24 | −0,83 | 120/149 · 120/149 | 29/149 · 29/149 | 91/149 · 91/149 | 121/139 · 123/139 | 180 · 182 |
| A–C | 200 | 95–105 | +36,10 | 456/627 · 480/637 | 157/637 · 171/627 | 366/635 · 377/629 | 514/590 · 553/647 | 784 · 839 |
| A–D | 200 | 95–105 | +36,30 | 456/627 · 481/638 | 157/638 · 171/627 | 366/634 · 378/631 | 514/590 · 557/642 | 784 · 842 |

Une entame productive est une entame volontaire à l’atout en attaque sur laquelle au moins un adversaire fournit atout. B a remplacé deux entames atout par un maître de côté après épuisement des atouts adverses, D en a remplacé dix. Les quatre groupes d’A–B sont de six paires chacun (`--match=A:B --pairs=6`). La purge seule améliore légèrement cette mesure sur ce lot, sans gain de victoires.

| Groupe classique (50 parties par bras) | Victoires C | Diff. C | Victoires D | Diff. D |
|---|---:|---:|---:|---:|
| 20260917 | 24 | +35,60 | 24 | +31,80 |
| 20261207 | 29 | +47,40 | 29 | +49,80 |
| 20270301 | 25 | +20,60 | 25 | +21,00 |
| 20270415 | 27 | +40,80 | 27 | +42,60 |

| Classique | Mondes vérifiés par la sonde V4, dont incompatibles | Mondes admis par le candidat | Tirages rejetés | Appels Monte Carlo contraints | Replis |
|---|---|---:|---:|---:|---:|
| A–B | A 596, dont 262 et B 596, dont 267 | — | — | — | — |
| A–C | 2 548, dont 1 103 | 359 758 | 23 009 | 9 559 | 0 |
| A–D | 2 548, dont 1 103 | 359 212 | 23 173 | 9 540 | 0 |

Les durées sont des plages des quatre mesures par groupe, en millisecondes. Les valeurs d’un même duel sont directement comparables. Les duels ont tourné à des moments et sous des charges différents.

| Duel | Bras | Moyenne carte | p95 carte | p99 carte | Moyenne / p95 / p99 enchère |
|---|---|---:|---:|---:|---|
| A–B | A | 38,47–57,72 | 120,53–207,36 | 135,39–280,11 | 0,14–0,20 / 0,26–0,37 / 0,50–0,89 |
| A–B | B | 38,43–57,15 | 119,44–210,43 | 132,10–270,62 | 0,16–0,20 / 0,26–0,37 / 0,59–1,15 |
| A–C | A | 44,78–46,50 | 148,59–154,40 | 213,46–226,51 | 0,12–0,14 / 0,26–0,27 / 0,38–0,44 |
| A–C | C | 44,54–46,21 | 149,77–153,08 | 216,88–227,67 | 0,13–0,14 / 0,26–0,27 / 0,39–0,47 |
| A–D | A | 37,41–39,06 | 119,58–122,52 | 168,52–181,05 | 0,11–0,12 / 0,21–0,23 / 0,34–0,41 |
| A–D | D | 36,90–38,78 | 118,83–122,77 | 169,26–177,71 | 0,11–0,12 / 0,21–0,23 / 0,33–0,40 |

Le duel direct C–D a donné 12 victoires par bras et le même différentiel sur 24 parties, à partir de 20260917 et 20270301 (`--match=C:D --pairs=6` par groupe). Chacun réussit 58 contrats sur 76, force 18 chutes sur 76 et retire 89 atouts adverses. Les positions guidées montrent des divergences de purge, peu fréquentes ou sans effet sur ces scores de match.

Le petit contrôle toutes options (`--variant=all-compatible --match=A:D --pairs=3`) donne 4 victoires à A et 2 à D, avec un différentiel de −248,33 par partie pour D. D réussit 9/16 contrats contre 13/17 pour A. D accepte 6 825 mondes et en rejette 8 259. Il se replie six fois sur 260 appels Monte Carlo faute de monde valide dans le budget. La sonde A trouve 57 mondes incompatibles sur 62. Le résultat est défavorable à D sur ce lot. Six parties ne permettent pas d’en attribuer la cause à un mode ou à un type d’annonce.

La simulation contrainte explique la majeure partie de l’écart observé en classique. La purge corrige des coups précis et n’ajoute aucune victoire dans ces lots. Le différentiel est favorable à C et D dans les quatre groupes, mais 105 victoires sur 200 ne suffisent pas à établir une supériorité générale, surtout après le signal défavorable en variantes. La suite prioritaire est de mieux échantillonner les annonces publiques, puis de revalider C séparément de D dans les règles étendues.

## Limites

Les annonces masquées peuvent rendre les mondes valides rares, notamment en début de donne personnalisée. Le repli explique cette limite mais ne cherche pas encore les combinaisons d’annonces directement dans le solveur. Les enchères reposent sur une pondération heuristique dans la branche avancée, et leur intérêt reste à mesurer séparément. Les continuations et l’utilité de chaque contrat restent celles de V4. Réparer la distribution n’élimine donc pas les erreurs d’évaluation ni les préférences dues aux égalités de l’heuristique. La purge reste conservatrice si le dernier atout extérieur peut encore être chez le partenaire ou si un seul atout propre doit servir à couper.

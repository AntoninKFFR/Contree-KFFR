# Phase 3 de l’issue #156 — fiabilisation des simulations

Cette phase prolonge le [rapport de phase 2](bot-v4-constrained-monte-carlo.md). A désigne V4, C la simulation contrainte et D la simulation contrainte avec purge. Les trois profils utilisent les mêmes enchères V4.1.

## Génération des mondes

- Une annonce révélée fixe les cartes qui la prouvent. Un cent indique au moins cinq cartes consécutives. Le générateur réserve les cinq dernières si la hauteur est visible et laisse le moteur détecter des suites de cinq à huit cartes.
- Une annonce masquée admet plusieurs combinaisons. Le générateur recense les suites de longueur minimale et les rangs de carré compatibles. Un carré masqué de 100 peut être composé de dames, de rois, de 10 ou d’as. Une combinaison retenue ne devient une obligation que dans le monde en cours de construction.
- Le générateur choisit des combinaisons disjointes, puis affecte les autres cartes selon les domaines et les quotas. Une combinaison impossible ne conduit à aucun tirage accepté. Le rejeu complet vérifie encore les coups, la liste des annonces et le camp gagnant. Cette seconde étape élimine notamment les mains qui ajouteraient une annonce absente de la vue publique.
- Une Belote révélée fixe le roi et la dame de sa couleur. Si un honneur éligible a été joué sans la déclaration automatique attendue, les deux honneurs ne sont pas attribués à ce joueur. Les options de la table déterminent si cela s’applique, y compris couleur par couleur en Tout Atout.
- En Générale, trois joueurs participent à chaque pli. Le quatrième garde huit cartes et déclare dès le début si les annonces sont autorisées. Le solveur vérifie les quotas des quatre sièges et le moment où les annonces sont résolues.
- Les tests de fourniture, coupe et montée restent communs au moteur. Quand la fourniture est facultative, la validation rejoue le coup avec la main complète. La distribution guidée ne modifie ni la légalité des actions ni le budget de simulations.

Dans une position avec plusieurs interprétations, la proposition aléatoire n’est pas uniforme sur tous les mondes compatibles. Elle peut aussi épuiser le budget avant de réunir assez de mondes. Le validateur refuse toute incompatibilité. La trace distingue zéro monde, une décision avec quelques mondes et une décision qui atteint son objectif. « Partiel » désigne entre un monde et un de moins que la cible. « Sous la moitié » en désigne strictement moins de la moitié, avec au moins un monde. Les replis à zéro sont comptés séparément. Le test de permutation des mains adverses couvre la décision et les tirages, et le test d’annonces masquées vérifie aussi l’indépendance vis-à-vis des détails privés.

## Méthode de benchmark

Chaque configuration commence avec 10 seeds et deux parties par seed, en inversant les camps. Le classique utilise des seeds indépendantes de la phase 2. Les modes SA et TA sont autorisés et restent soumis aux enchères V4.1. Le premier contrat des lots Capot et Générale est imposé à la couleur sur une donne aléatoire, puis les enchères redeviennent normales. Cela exerce leurs règles même quand ils ne seraient presque jamais demandés naturellement. Leurs taux de réussite comprennent cette mise sous contrainte et ne mesurent pas la qualité de l’annonce volontaire.

Le dossier [des résultats JSON](bot-v4-phase3-data) contient les scores de chaque partie, la seed, le camp du candidat, les totaux de contrats, les diagnostics et l’histogramme de mondes valides. Une comparaison appariée conserve ensemble les deux parties de chaque seed lors de chacun des 5 000 rééchantillonnages. Les intervalles à 95 % décrivent la variabilité sur les seeds observées. Les intervalles larges et les événements rares demandent de rester prudent. Les temps sont mesurés par décision sur la même machine pour les deux bras d’un duel. Les duels ont tourné en parallèle, ce qui élargit la queue des latences.

```powershell
npm run benchmark:advanced-rules -- --variant=classic-reference --match=A:C --pairs=10 --seed=31960001
```

Les autres identifiants sont `announcements`, `no-trump`, `all-trump`, `capot`, `generale-stress` et `all-compatible`. Remplacer `A:C` par `A:D` pour D. Le script ajoute l’offset historique de configuration. Le JSON donne la seed réellement jouée.

Les premiers lots ont laissé des intervalles assez larges pour couvrir à la fois un gain et une perte. Un second lot de 20 parties a été lancé pour chaque configuration et chaque candidat, avec `--seed=31990001`. Pour recalculer les totaux et intervalles à partir des deux lots indépendants :

```powershell
npx vite-node --config vitest.config.ts scripts/summarizeAdvancedRulesBenchmark.ts reports/bot-v4-phase3-data
```

Le fichier `all-compatible-AD-phase2-seeds.json` est une comparaison séparée sur les trois seeds et six parties de la phase 2. Il ne fait pas partie des intervalles ci-dessous. Sur ce lot, D passe de 2/6 à 3/6 victoires, de −248,33 à +28,33 points par partie, de 54,8 % à 43,6 % de tirages rejetés et de 6/260 à 0/280 replis. Le jeu diffère entre les versions, donc les appels Monte Carlo ne sont pas exactement les mêmes. En phase 3, 99/280 décisions ont reçu moins de mondes que demandé, dont 14 sous la moitié de leur cible.

## Résultats sur 40 parties par duel

Les colonnes contrats, Coinches et Surcoinches donnent les nombres réussis sur les nombres joués. Une Coinche réussie fait chuter le contrat, y compris si le contrat a ensuite été surcoinché. Une Surcoinche réussie signifie que le camp preneur fait son contrat.

Aucun des 560 matchs principaux n’a eu de Coinche ou de Surcoinche. Le taux de réussite de ces enchères est donc non estimable. Un lot ciblé de contrats contrés et surcontrés complétera la comparaison avant toute décision de déploiement.

| Configuration | Variante | Victoires sur 40 (IC 95 % du taux en %) | Diff. points/partie (IC 95 %) | Contrats V4 · variante | Coinches V4 · variante | Surcoinches V4 · variante |
|---|---|---|---|---|---|---|
| Classique | C | 21 · [42,5 ; 62,5] | 21,5 · [-70 ; 115,75] | 94/124 · 101/131 | 0/0 · 0/0 | 0/0 · 0/0 |
| Classique | D | 20 · [37,5 ; 62,5] | 7,25 · [-88,5 ; 107] | 95/125 · 101/132 | 0/0 · 0/0 | 0/0 · 0/0 |
| Annonces | C | 25 · [52,5 ; 72,5] | 93 · [0,25 ; 187,25] | 88/114 · 96/117 | 0/0 · 0/0 | 0/0 · 0/0 |
| Annonces | D | 25 · [52,5 ; 72,5] | 93,25 · [0,25 ; 187,5] | 88/114 · 96/117 | 0/0 · 0/0 | 0/0 · 0/0 |
| Sans Atout | C | 19 · [37,5 ; 55] | 11,75 · [-72,75 ; 89,75] | 90/122 · 92/126 | 0/0 · 0/0 | 0/0 · 0/0 |
| Sans Atout | D | 19 · [37,5 ; 55] | 14,75 · [-69,5 ; 91,5] | 90/123 · 92/126 | 0/0 · 0/0 | 0/0 · 0/0 |
| Tout Atout | C | 22 · [40 ; 67,5] | 106,75 · [-11,75 ; 221] | 94/115 · 104/118 | 0/0 · 0/0 | 0/0 · 0/0 |
| Tout Atout | D | 22 · [40 ; 67,5] | 107,25 · [-11,75 ; 222] | 94/115 · 104/118 | 0/0 · 0/0 | 0/0 · 0/0 |
| Capot imposé | C | 20 · [40 ; 60] | 2,75 · [-79,5 ; 87,25] | 61/101 · 62/102 | 0/0 · 0/0 | 0/0 · 0/0 |
| Capot imposé | D | 20 · [40 ; 60] | 2,75 · [-79,5 ; 87,25] | 61/101 · 62/102 | 0/0 · 0/0 | 0/0 · 0/0 |
| Générale imposée | C | 21 · [40 ; 65] | 12,5 · [-127 ; 142,25] | 52/97 · 56/96 | 0/0 · 0/0 | 0/0 · 0/0 |
| Générale imposée | D | 21 · [40 ; 65] | 12,5 · [-127 ; 142,25] | 52/97 · 56/96 | 0/0 · 0/0 | 0/0 · 0/0 |
| Toutes options | C | 20 · [40 ; 60] | 32,25 · [-114 ; 184,25] | 75/103 · 76/102 | 0/0 · 0/0 | 0/0 · 0/0 |
| Toutes options | D | 20 · [40 ; 60] | 23,5 · [-123,75 ; 177] | 74/102 · 75/102 | 0/0 · 0/0 | 0/0 · 0/0 |

Pour voir ce qui s’est réellement joué dans chaque configuration spécialisée, voici les réussites des contrats du mode nommé, V4 puis variante.

| Mode de contrat | Variante | Contrats du mode réussis · V4 puis variante |
|---|---|---|
| Sans Atout | C | 2/6 · 3/6 |
| Sans Atout | D | 2/6 · 3/6 |
| Tout Atout | C | 25/31 · 30/31 |
| Tout Atout | D | 25/31 · 30/31 |
| Capot imposé | C | 1/20 · 1/20 |
| Capot imposé | D | 1/20 · 1/20 |
| Générale imposée | C | 1/20 · 0/20 |
| Générale imposée | D | 1/20 · 0/20 |

Les mesures de latence sont les plages des deux lots indépendants. Les chiffres enchère et les mesures de chaque lot figurent dans les JSON. Les rejets portent sur les tirages, les partiels et replis sur les décisions qui demandent des mondes.

| Configuration | Variante | Appels | Mondes valides/appel | Rejet | Partiels | Sous la moitié | Replis | Latence carte V4 · variante, moyenne / p95 / p99 en ms |
|---|---|---:|---:|---:|---:|---:|---:|---|
| Classique | C | 1 949 | 37,98 | 0 % | 0 | 0 | 0 | 62,27–85,56 / 206,32–290,51 / 244,93–344,34 · 61,55–88,3 / 204,32–292,42 / 252,02–349,1 |
| Classique | D | 1 955 | 37,99 | 0 % | 0 | 0 | 0 | 37,84–84,96 / 123,89–283,9 / 164,16–329,79 · 38,4–84,29 / 125,94–285,25 / 168,09–327,42 |
| Annonces | C | 1 761 | 33,93 | 43,4 % | 592 | 95 | 0 | 60,62–88,89 / 206–286,59 / 245,34–342,67 · 57,11–81,27 / 196–281,49 / 243,99–341,14 |
| Annonces | D | 1 754 | 33,92 | 43,4 % | 592 | 94 | 0 | 44,65–77,56 / 153,7–266,52 / 187,26–314,89 · 40,08–74,65 / 144,26–256,28 / 181,39–319,97 |
| Sans Atout | C | 1 967 | 36,42 | 0 % | 0 | 0 | 0 | 59,99–85,65 / 210,33–294,83 / 258,7–349,37 · 60,97–87,66 / 209,51–306,32 / 250,86–354,98 |
| Sans Atout | D | 1 965 | 36,4 | 0 % | 0 | 0 | 0 | 38,04–78,94 / 127,06–276,91 / 177,24–328,15 · 38,24–79,4 / 129,02–278,92 / 173,5–335,09 |
| Tout Atout | C | 1 910 | 31,11 | 0 % | 0 | 0 | 0 | 48,52–66,76 / 193,02–283,75 / 237,61–337,8 · 47,81–68,88 / 196,17–287,7 / 240,56–349,98 |
| Tout Atout | D | 1 905 | 31,12 | 0 % | 0 | 0 | 0 | 45,1–63,62 / 190,46–258,2 / 293,35–320,31 · 46,3–62,05 / 192,24–251,89 / 292,09–318,97 |
| Capot imposé | C | 1 389 | 35,58 | 0 % | 0 | 0 | 0 | 58,24–89,45 / 192,47–296,31 / 244,03–335,83 · 57,16–87,82 / 193,13–296,63 / 240,67–345,44 |
| Capot imposé | D | 1 386 | 35,59 | 0 % | 0 | 0 | 0 | 56,51–71,72 / 186,83–247,07 / 279,8–312,49 · 54,59–70,28 / 185,18–253,04 / 269,66–321,32 |
| Générale imposée | C | 1 496 | 33,62 | 0 % | 0 | 0 | 0 | 52,28–86,06 / 183,21–286,94 / 226,97–341,68 · 54,2–87,5 / 188,8–291,24 / 227,68–335,65 |
| Générale imposée | D | 1 495 | 33,62 | 0 % | 0 | 0 | 0 | 50,99–58,77 / 174,49–209,26 / 248,35–268,02 · 51,23–60,96 / 175,02–212,92 / 250,1–262,68 |
| Toutes options | C | 1 717 | 27,76 | 44,1 % | 564 | 111 | 2 | 38,13–80,35 / 181,73–311,89 / 232,22–358,49 · 35,69–74,11 / 174,6–302,57 / 227,03–369,99 |
| Toutes options | D | 1 708 | 27,72 | 44,1 % | 562 | 110 | 2 | 39,43–46,89 / 180,48–196,2 / 249,1–267,94 · 37,33–42,71 / 170,67–184,91 / 245,82–264,03 |

Le signal en Annonces (25/40 pour les deux variantes) mérite un lot de confirmation indépendant. La borne score est à peine au-dessus de zéro et les intervalles sont exploratoires sur sept configurations corrélées entre C et D. En Tout Atout le différentiel est favorable mais l’intervalle couvre zéro. Le classique indépendant est compatible avec un gain comme une perte. Il ne reproduit pas assez nettement les 200 parties de phase 2 pour les considérer comme une preuve de promotion.

### Recommandation

Garder V4. Les variantes passent les contrôles de légalité et d’indépendance des mains cachées. Les comparaisons locales ne montrent pas un surcoût systématique qui justifierait de les écarter, mais elles ne mesurent pas la charge serveur réelle. Les annonces laissent de nombreuses décisions avec un échantillon partiel malgré la baisse des replis. Le sacrifice d’As constaté pour C et D reste un motif concret de reporter la promotion. Poursuivre C pour isoler l’effet du solveur. Garder D comme candidat tactique et comparer les deux après des tests sur les défausses au dernier siège, un lot d’Annonces indépendant et une mesure sous charge représentative du serveur.

## Scénarios tactiques

Rejouer les nouvelles positions avec `npx vitest run tests/botPhase3Tactics.test.ts`. Un tour est un coup de carte. L’historique est produit par des coups légaux avec la seed de donne plus 50000.

| Position | Rejeu | A | C | D | Observation |
|---|---|---|---|---|---|
| Défausse sur le partenaire | 31971001, tour 19 | 10♣ | 10♣ | 10♣ | Charge sûre du pli à la dernière place. |
| Dix sacrifié | 31971006, tour 7 | 10♠ | 8♠ | 8♠ | C et D économisent le 10 dans un pli adverse déjà gagné. |
| As sacrifié | 31971049, tour 11 | 7♦ | A♦ | A♦ | Régression de C et D, qui donnent 11 points au dernier siège alors qu’une défausse sans points est légale. |
| Surcoupe | 31971007, tour 15 | A♥ | A♥ | A♥ | Plus petit atout légal qui monte, les deux majeurs restent en main. |
| Coupe chère | 31971008, tour 3 | 10♥ | 10♥ | 10♥ | Une coupe par le 8 est légale et suffit à gagner le pli. À étudier selon la valeur de garder le 10 pour reprendre la main. |
| Chicane publique du partenaire | 31971008, tour 16 | A♦ | A♦ | A♦ | Entame dans une couleur où le partenaire peut couper. La chicane est observable. Une intention de signaler la couleur reste une hypothèse. |
| Protection et reprise de main | 102, quatre plis | 8♣ | 8♣ | J♥ | D garde l’initiative et tire pour protéger un maître exposé. Rejeu de phase 2. |
| Dernier atout adverse | 878, quatre plis | 10♠ | 9♠ | K♥ | D purge le dernier atout adverse. Rejeu de phase 2. |
| Trois cartes | 31971010, tour 20 | 10♣ | J♠ | J♠ | Divergence d’entame à vérifier en tenant compte des dernières reprises. |
| Deux cartes | 31971001, tour 24 | A♥ | A♥ | A♥ | Choix partagé lorsqu’il ne reste que l’as et le 7 d’atout en main. |

Priorité tactique. Lorsqu’un adversaire tient déjà le pli au dernier siège, isoler les sacrifices d’As et de 10 que le gain attendu sur les plis suivants ne justifie pas. Examiner ensuite le coût des coupes et les reprises en fin de donne. Tester la communication du partenaire sur des suites de plis avant d’en tirer une règle générale. Ce chantier d’observation ne change pas les heuristiques de jeu.

## Retour à V4

`OFFICIAL_V4_CARD_MODE` dans `bots/simpleBot.ts` vaut `"v4"`. Le sélecteur commun sait également jouer `"constrained"` ou `"constrained-with-purge"`. Une décision ultérieure du propriétaire peut modifier cette seule valeur et valider le même parcours côté serveur. Un retour à `"v4"` rétablit le choix de carte officiel sans renommer le profil ni changer les enchères. Les tests comparent les trois chemins sur les mêmes positions et vérifient celui que le bot officiel exécute aujourd’hui.

La [phase 4](bot-v4-phase4.md) reprend les positions tactiques ci-dessus et mesure un départage expérimental.

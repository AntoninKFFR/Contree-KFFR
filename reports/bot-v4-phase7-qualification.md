# Qualification technique de E · clôture de la phase 7

**Décision proposée au 8 décembre 2026.** E (`advanced_rules_v4_tactical`) franchit les deux seuils préenregistrés et les contrôles techniques ciblés. Il peut être proposé comme base de V5, sous réserve de la validation du propriétaire et des contrôles de bascule ci-dessous. A (`advanced_rules_v4`) reste le bot officiel. Le code de décision audité et benchmarké est celui de `204d756ec249e718f362582ad02f4309ebcafd0d`. Cette qualification ajoute des tests, deux scripts de vérification et ce rapport.

## Résultats et intégrité des archives

Les huit fichiers de groupe correspondent octet pour octet à leurs empreintes SHA-256, enregistrées à la fois dans les fichiers compagnons et dans `summary.json`. Les 700 seeds sont distinctes et chaque seed contient exactement deux parties, avec inversion vérifiée des deux camps. Les effectifs, les variantes, le score FFB, la cible de 1 000, l’absence d’enchère forcée, les contrats et les totaux de manche sont contrôlés par les invariants du lanceur. La vérification historique conservée dans le résumé couvre 145 JSON lisibles et 1 310 seeds distinctes, sans intersection. Un fichier historique vide est identifié. Le SHA-256 du protocole compact est `7650b0de92ede28a32c19c6cd262edb745d214531ca51149c315821cc2fcfeb7`. [Protocole préenregistré](bot-v4-phase7-protocol.md)

| Lot | Victoires E | IC95 victoire | Diff. E − A | IC95 du diff. | Paires 0/1/2 victoires E | p exact contre 50 % |
|---|---:|---|---:|---|---|---:|
| Classique | 528/1 000 (52,8 %) | [50,70 % ; 54,90 %] | +37,68 | [+16,31 ; +58,27] | 46 / 380 / 74 | 0,013376 |
| Annonces | 212/400 (53,0 %) | [49,75 % ; 56,25 %] | +55,425 | [+25,075 ; +85,425] | 18 / 152 / 30 | 0,111403 |

Le bootstrap conserve le couple de parties par seed et tire à l’intérieur de chaque groupe (10 000 réplications). Le test exact bilatéral oppose 74 à 46 paires en classique, et 30 à 18 avec annonces. En classique, le taux dépasse 52 %, la borne basse dépasse 50 % et p est inférieur à 0,05. Avec annonces, la borne basse dépasse la marge fixée à 45 %. Cet intervalle inclut 50 %, donc la supériorité en victoire avec annonces reste incertaine.

| Lot | Seed de départ | Victoires E | IC95 victoire | Diff. moyen | SHA-256 brut |
|---|---:|---:|---|---:|---|
| 7A | 73210001 | 131/250 (52,4 %) | [48,0 % ; 56,8 %] | +43,00 | `267dd05cc30d99a9d07355220cb19ea558759c67ac5d5e40f644fc433425ba1f` |
| 7A | 73220001 | 127/250 (50,8 %) | [46,4 % ; 55,2 %] | +9,92 | `0fcb969361973d6baae20c423b4bc916d573b0178f832109b935aa388dce1e65` |
| 7A | 73230001 | 136/250 (54,4 %) | [50,0 % ; 58,8 %] | +42,36 | `8b5f54ba6e14c9857d5f00117137d1086fb002918d95d709782ad26d2e03041c` |
| 7A | 73240001 | 134/250 (53,6 %) | [49,6 % ; 57,6 %] | +55,44 | `aaa3f3c25e848f7dd47e43610f0c4845c06535917e85951e998bfd8a889c60ce` |
| 7B | 73251001 | 53/100 (53 %) | [46 % ; 60 %] | +66,30 | `79bac94da1673b64f93a97aaa84cb4517e81b135d25fefcdb7cb33501959857e` |
| 7B | 73252001 | 55/100 (55 %) | [48 % ; 62 %] | +82,20 | `9869bbee4a3455ad5157410efc7213782f735dc9b111d1e6aa1dd30155366e8f` |
| 7B | 73253001 | 51/100 (51 %) | [44 % ; 58 %] | +24,30 | `6bbabcdf5c46400130e101230e0a1af45eef1b3942d440b1502f9ed6e01f4185` |
| 7B | 73254001 | 53/100 (53 %) | [47 % ; 59 %] | +48,90 | `38c2327e23fca6c5d0b98703bcd7a2972a6b683a70862b2a87d8aeddfd6ac5cd` |

En retirant chacun des groupes, les différentiels restent positifs. En classique, 52,27–53,47 % et +31,76 à +46,93 points. Deux exclusions ramènent la borne basse à 50 % ou en dessous (73230001 et 73240001). Avec annonces, 52,33–53,67 % et +46,50 à +65,80 points. La borne basse reste au-dessus de 45 % dans les quatre cas. Réussite des contrats en classique, E 2 347/3 114 (75,37 %) et A 2 292/3 129 (73,25 %). Avec annonces, E 909/1 165 (78,03 %) et A 861/1 144 (75,26 %). Ces taux décrivent les contrats effectivement joués dans chaque trajectoire.

## Simulations et latences

| E | Décisions Monte Carlo | Mondes valides / demandés | Rejets / tentatives | Partielles | Sous demi-cible | Replis précoces | Zéro monde |
|---|---:|---:|---:|---:|---:|---:|---:|
| Classique | 47 061 | 1 772 742 / 1 772 742 | 0 | 0 | 0 | 0 | 0 |
| Annonces | 17 138 | 582 934 / 644 194 | 448 799 / 1 031 733 (43,50 %) | 5 707 (33,30 %) | 916 | 227 | 6 (0,035 %) |

Moyenne de 37,67 mondes valides par décision en classique et 34,01 avec annonces. Les six replis à zéro monde correspondent au budget épuisé. Aucune contradiction d’attribution n’est enregistrée dans ces deux lots. La contrainte d’annonce conserve un coût de filtrage important. Le test construit vérifie qu’un budget épuisé produit un repli explicite et un coup légal.

| Lot | Mesure jeu de la carte, plage des quatre groupes | A | E |
|---|---|---:|---:|
| Classique | Moyenne | 31,92–32,17 ms | 31,58–32,14 ms |
| Classique | p95 | 100,61–101,71 ms | 100,68–101,98 ms |
| Classique | p99 | 107,06–109,54 ms | 107,22–110,49 ms |
| Annonces | Moyenne | 31,51–34,37 ms | 29,28–31,59 ms |
| Annonces | p95 | 101,25–110,95 ms | 101,83–110,01 ms |
| Annonces | p99 | 107,71–122,92 ms | 108,52–123,94 ms |

Les moyennes d’enchères sont de 0,06 ms en classique et 0,08–0,09 ms avec annonces. Les archives conservent les quantiles de groupe, sans p50 ni durées individuelles pour reconstituer des quantiles agrégés. Les mesures proviennent du poste de benchmark. Une régression notable en classique n’apparaît pas sur ce poste. La charge serveur concurrente reste à vérifier.

## Légalité, confidentialité et tests reproductibles

- Les 8 554 manches fournissent 55 991 actions d’enchères. Le rejeu reconstruit les donnes au SHA benchmarké, vérifie le siège actif et le choix V4.1, applique chaque action et compare les contrats des manches jouées. Il retrouve le même résultat de manche sur quatre manches complètes, soit 128 cartes rejouées avec contrôle de légalité à chaque tour, dans les deux orientations de la première seed de chaque lot. Les archives ne contiennent pas l’historique exhaustif des cartes. Les scores et contrats des 1 400 parties sont vérifiés sur les bruts, la légalité carte par carte est couverte par cet échantillon et les tests.
- Aucune Coinche, Surcoinche, annonce de Capot ou de Générale naturelle dans les enchères rejouées. Les scénarios construits couvrent la demande de Coinche et la Surcoinche par V4.1, les multiplicateurs et les objectifs à points. E joue un Capot couleur demandé puis réalisé, une Générale en couleur, Sans Atout et Tout Atout avec trois sièges actifs, des contrats à points SA/TA, ainsi qu’une manche avec Belote/Rebelote et un cent. Ces scénarios établissent le fonctionnement des chemins, sans estimation du gain ni de la fréquence en partie naturelle.
- Le sélecteur tactique et les simulations utilisent la projection du siège actif, sa main, le journal public, les cartes tombées et les annonces visibles. Les tests de permutation de cartes adverses et d’annonces masquées de la suite contrainte restent des points de contrôle. Les routes authentifiées renvoient uniquement la main autorisée. En local, Solo et Multi jouent le 8 d’atout distinctif de E, puis libèrent les traces Bot Review après la fin de manche avec les seules cartes tombées. Le Solo web anonyme possède localement la donne synthétique. Le même sélecteur borné au siège actif doit y être utilisé à la bascule.
- Le test de reprise Multi active un siège humain déconnecté et vérifie que E joue le même coup légal que sur un siège bot. Le scénario partenaire humain vérifie le chargement du 10 de trèfle dans son pli gagné, puis son action autorisée. Les tests de transport couvrent les projections, la reprise et la restitution du contrôle. Le transport Solo natif est testé avec le moteur de serveur en boucle locale. Il reprend la version de session et reçoit la vue publique.
- Les cartes et les enchères restent des chemins distincts. A et E partagent `advanced-rules` (V4.1) dans le registre des benchmarks. Le rejeu le confirme sur les enchères archivées. La correction des exercices utilise ses versions propres de V4.1 et la suite de tests des entraînements est conservée. [Tests ciblés](../tests/botPhase7Qualification.test.ts) · [Transport Solo natif](../tests/mobileSoloTransport.test.ts)

Avec `$archives` pointant sur le dossier `Resultats\qualification-204d756`, depuis ce worktree muni des dépendances :

```powershell
node scripts/phase7/auditQualification.mjs "$archives"
npx --no-install vite-node --config vitest.config.ts scripts/phase7/auditQualificationReplay.ts "$archives"
npm test -- tests/botPhase7Qualification.test.ts tests/mobileSoloTransport.test.ts tests/constrainedMonteCarlo.test.ts
```

Le premier script vérifie les empreintes et recalcule les statistiques, les résultats par groupe et l’analyse de sensibilité. Le second reconstruit les enchères et joue uniquement quatre manches. Les deux scripts lisent les archives sans les modifier.

## Contrôles locaux

| Contrôle | Résultat |
|---|---|
| Tests Vitest du dépôt | 2 098 réussis sur 208 fichiers. Contrôle ciblé final, 30 tests réussis, avec la permutation explicite des mains cachées pour E. |
| Lanceur et intégration HTTP locale | Trois tests du lanceur sur les archives de smoke. Solo et Multi authentifiés contre E et vérification des exports Bot Review. |
| Web | Lint, typecheck, build Next.js et 92 scénarios Playwright réussis. |
| Expo iOS | Typecheck, 73 tests unitaires, 52 tests de navigation, export Metro, contrôle du graphe et de la configuration native réussis. Un test de navigation Solo a dépassé 5 s au premier passage concurrent. La suite a réussi en relance sans modifier le test ni son délai. |
| Git | `git diff --check`. Le worktree de benchmark reste propre à `204d756`. |

## Plan de promotion soumis au propriétaire

Proposition d’identifiant `advanced_rules_v5`, nom affiché **V5**, version de politique de carte **5.0.0**. Faire de cet identifiant un alias du moteur E qualifié, avec les mêmes budgets, règles et sélecteurs. Garder les identifiants historiques A et E exécutables, en particulier le registre et les lettres des benchmarks. L’éventuelle version de calibration Elo reste une décision distincte. Prévoir des tests d’égalité des décisions V5/E et des traces d’enchères V5/V4.1 sur les positions figées.

| Entrée de bascule | Travail à prévoir |
|---|---|
| `bots/profiles.ts`, `bots/simpleBot.ts`, `simulation/botRegistry.ts` | Déclarer le nouvel alias officiel et choisir le moteur de carte par profil. Conserver un routage explicitement indépendant vers la doctrine V4.1. Garder A et E dans le registre et les scripts. |
| `lib/solo/useSoloGameLoop.ts`, `lib/server/soloGame.ts`, `lib/server/soloService.ts` | Couvrir le timer du Solo anonyme, le Solo authentifié et sa reprise. Garder les projections et formats d’API utilisés par Expo. |
| `lib/server/multiplayerGame.ts`, `lib/server/multiplayerService.ts` | Passer par la même résolution de politique pour les sièges bots, le remplacement et le coup automatique d’une échéance humaine. Ce dernier appelle aujourd’hui le sélecteur officiel directement et le sélecteur expérimental local ne le couvre pas. Attacher le choix à la partie ou vider les parties en cours avant une bascule. Vérifier la restitution du siège. |
| `lib/server/botRatings.ts`, `lib/multiplayerHistory.ts` | Décider explicitement du traitement du nouvel identifiant à la création des parties classées. Tester les instantanés et les historiques A. Éviter qu’un profil inconnu utilise implicitement la calibration de secours. |
| `bots/botReview.ts`, Bot Review et docs de référence | Reconnaître V5 dans les traces et les vues, conserver la lecture des captures A/E et mettre à jour le catalogue du bot officiel. |
| `bots/strategy/advancedRulesBidding.ts`, lecture des enchères, `engine/training`, entraînement Duo et ses projections Expo | Garder les identifiants de doctrine, les règles de correction et les versions des exercices V4.1. Couvrir les routes ainsi que les contenus de formation partagés dans le bundle natif. |

Faire porter la bascule et son retour arrière sur un choix cohérent de moteur, d’identité officielle et de métadonnées. Préférer une bascule aux frontières des parties avec un profil figé pendant la partie. Le retour à A affecte alors les nouvelles parties. Si la persistance du profil ne peut pas être mise en place dans le périmètre retenu, organiser la fin des parties ouvertes avant chaque changement de politique. Conserver les parties et les historiques déjà enregistrés.

Le principal risque résiduel est la qualité du nombre de mondes dans les décisions avec annonces. Les contrats rares, le jeu avec une personne et la charge concurrente disposent d’une couverture plus faible que le classique. Avant la bascule, vérifier sur appareil iOS le Solo et le Multi contre la politique effectivement sélectionnée, y compris interruption, reprise, échéance et retour d’un humain, puis vérifier les métadonnées de classement dans un environnement isolé. Les contrôles Expo menés ici couvrent la configuration et le bundle Metro iOS. Ils ne constituent pas une validation sur appareil.

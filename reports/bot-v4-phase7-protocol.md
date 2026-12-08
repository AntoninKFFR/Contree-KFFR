# Qualification de E · protocole de phase 7

**Protocole arrêté le 8 décembre 2026 avant les parties de qualification.** Le [paramétrage JSON](../scripts/phase7/protocole.json) est le document machine. Son SHA-256 après sérialisation JSON compacte est `7650b0de92ede28a32c19c6cd262edb745d214531ca51149c315821cc2fcfeb7`. Les critères ci-dessous sont figés pour ces lots. Toute nouvelle expérimentation requiert un protocole et un dossier séparés.

## Décision de phase 6

Le SHA `204d756ec249e718f362582ad02f4309ebcafd0d` reste la référence. V4 (A, `advanced_rules_v4`) reste officiel. E (`advanced_rules_v4_tactical`) reste expérimental. Aucun choix de carte, budget Monte Carlo, paramètre d’enchères, barème ou routage produit ne change.

L’audit de phase 6 a validé 6 000 parties et les 24 fichiers bruts. Dans la confrontation directe historique A/E de phase 4, E fait 55/100 en classique avec +41,10 points par partie, IC apparié [−14,40 ; +97,10]. Avec annonces, E fait 7/20 et −90,50. Ces lots restent des références exploratoires. H a fait 52,9 % et +41,88 contre A en phase 6. Ce résultat appartient à H. Face à G ou E, ses continuations ajoutent environ 14 % de temps de décision sans bénéfice mesuré. G fait 50 % face à E sous les deux règles et joue peu de plans distincts. F fait 50,7 % et +7,21 face à E. Son signal de score est sensible au retrait du dernier groupe. Ces résultats orientent le nouveau plan d’expérience, sans incorporer les observations historiques dans les IC de phase 7. [Phase 4](bot-v4-phase4.md) · [Phase 6](bot-v4-phase6.md)

## Plan de comparaison

| Lot | Configuration | Parties | Paires | Bases des quatre groupes |
|---|---|---:|---:|---|
| 7A | Contrée classique | 1 000 | 500 | 73210001, 73220001, 73230001, 73240001 |
| 7B | Annonces de phase 6 | 400 | 200 | 73251001, 73252001, 73253001, 73254001 |

Chaque groupe 7A contient 125 seeds consécutives à partir de sa base. Un groupe 7B en contient 50. Chaque seed joue deux parties avec A et E échangés entre les camps. Pas d’enchère forcée. Score FFB, cible de 1 000 points, mêmes enchères V4.1 `advanced-rules` pour A et E. 7B reprend `announcements` de `benchmarkAdvancedRules.ts`, soit tierces, cinquantes, cents et carrés qui comptent au seuil de réussite, avec les autres options du classique. Aucun groupe ou partie n’est exclu après observation. Tout brut qui ne satisfait pas les invariants bloque la synthèse.

Le worktree du benchmark reste détaché et propre au SHA de référence, y compris pendant les parties. Le rejeu contrôle les quatre groupes, chaque inversion des camps, le contrat couleur, l’absence d’ouverture forcée, les scores FFB, le seuil terminal et le total des manches. Les seeds sont inédites entre lots et par rapport au corpus historique disponible (1 310 identifiants distincts contrôlés à la préparation). Ce corpus inclut les rapports du worktree, ses résultats locaux, les archives phase 6 dans Documents et les rapports du dépôt principal. Les seuls tirages de validation sont deux paires disjointes, 73999001 en classique et 73999002 avec annonces. Aucun résultat de smoke n’entre dans les 1 400 parties.

## Critères préenregistrés

- **Mesure principale.** Taux de victoire de E, moyenne de la fraction de victoires par seed sur les deux camps. Mesure secondaire, différentiel moyen du score E moins A par partie. Rapporter l’IC bilatéral à 95 % et les trois nombres de paires à zéro, une ou deux victoires de E.
- **7A, supériorité.** Critère atteint si la borne basse du taux est strictement supérieure à 50 %, le test exact bilatéral sur les paires discordantes donne `p < 0,05` et le taux observé atteint 52 %. Les deux points observés servent de seuil minimal de pertinence produit, cumulé à la preuve statistique. Si la borne haute est strictement sous 50 %, signal défavorable. Dans les autres cas, conclusion indécise.
- **7B, non-infériorité.** Marge fixée à **5 points de pourcentage** relativement à la parité, soit seuil à **45 %**. Un recul supérieur à une victoire sur 20 parties face à A serait trop grand pour accepter les règles avec annonces. Critère atteint si la borne basse bilatérale à 95 % est strictement supérieure à 45 %. Borne haute strictement sous 45 %, signal défavorable. Sinon, échantillon non concluant. Avec 200 paires, la demi-largeur peut atteindre environ 6,9 points dans le cas de dispersion maximale. Le test exact est rapporté contre 50 % comme diagnostic et ne teste pas la marge de 45 %.
- **Calcul.** 10 000 réplications du bootstrap avec remise, par seed entière. Pour l’agrégat, on rééchantillonne à l’intérieur de chaque groupe et on conserve les poids par groupe. Les intervalles par groupe et après exclusion successive de chacun des quatre groupes sont présentés. Le test exact est un test binomial symétrique sur les paires où E gagne deux parties ou n’en gagne aucune. Une paire à une victoire pour chaque camp reste dans le bootstrap. Un intervalle bootstrap constant ne prouve pas l’équivalence hors échantillon.
- **Décision produit.** Les deux critères statistiques sont nécessaires pour qualifier E aux deux configurations. Ils ne déclenchent aucune promotion. Lire le différentiel et la sensibilité par groupe, les contrats, les replis, la légalité et les latences avant la décision. Les mesures de diagnostic ne font pas l’objet de tests confirmatoires supplémentaires. Un lot indécis ne devient pas validé et sa taille n’est pas changée après lecture.

7B rapporte les contrats demandés et réussis, les tirages valides et rejetés, le nombre moyen de mondes, les décisions partielles, sous la demi-cible, les replis précoces `fewWorlds` et les replis à zéro (`noAssignment` ou `budgetFallback`). Pour A, l’absence de télémétrie contrainte produit un taux de rejet non applicable. Les sondes historiques `legacyValid` et `legacyInvalid` sont conservées dans les bruts. Les scripts épinglés enregistrent moyenne, p95, p99 et CPU par groupe, sans échantillons de latence par décision ni p50. Le p50 reste donc `null` et les percentiles ne sont pas agrégés entre groupes.

## Exécution Windows et reprise

Le lanceur appelle le script existant `benchmarkAdvancedRules.ts` une fois par groupe via `vite-node`, avec `--match=A:E --pairs=… --seed=… --variant=… --exact-seed --sha=…`. Le lanceur Phase 6 `benchmarkBotsLocal.cmd` sait exécuter des groupes, mais ne propose pas de reprise dans un dossier fixe. La surcouche utilise ses mêmes configurations et enregistre chaque groupe indépendamment.

```cmd
"C:\Users\Antonin\Documents\Contree-KFFR-Benchmarks-Phase7\Lancer-Phase7.cmd"
```

La commande sans argument lance les huit groupes après validation du smoke. Relancer la même commande après une interruption. Chaque groupe est écrit dans un fichier temporaire, validé, renommé et accompagné d’une empreinte SHA-256. Au redémarrage, les fichiers finalisés sont vérifiés et sautés. Un temporaire déjà complet est récupéré. Les temporaires incomplets sont conservés et seul le groupe interrompu est rejoué. Deux lanceurs simultanés sont bloqués. Le `summary.json` global apparaît uniquement lorsque les huit groupes sont validés. Un groupe terminé se trouve dans `bruts\7A-classique\` ou `bruts\7B-annonces\` sous `Resultats\qualification-204d756\`. `--prepare` s’arrête après le smoke et vérifie aussi la reprise de ses deux groupes.

## Chantier F2 · 315 divergences déjà observées

Le [rejeu d’enchères F2](../scripts/phase7/audit-F2.ts) reconstitue 315 premières divergences d’enchère de la phase 6, toutes de 100 à 110. Les trajectoires adverses qui suivent le passe sont observées, et ne constituent pas une connaissance disponible avant le choix.

| Strate | Cas | Reprise adverse après le passe | Contrats gagnés par E cédés par F | Chutes du camp évitées avec F |
|---|---:|---:|---:|---:|
| Ensemble | 315 | 44 | 14 | 39 |
| Adversaire ayant annoncé | 268 | 44 | 14 | 34 |
| Aucune annonce adverse au préfixe | 47 | 0 | 0 | 5 |
| Main propre d’au moins quatre atouts | 85 | 17 | 4 | 5 |
| As extérieur ou dix protégé | 191 | 18 | 4 | 25 |
| Sans As extérieur ni dix protégé | 124 | 26 | 10 | 14 |

Les deux indices de fit et de contrôle se recoupent. Ils décrivent des ressources de la main propre et n’établissent pas que le partenaire a une carte donnée. La reprise adverse ne débouche que dans 17 cas sur un contrat du camp E cédé. Dans 14 de ces 17, E avait réussi son contrat dans l’inversion. F évite aussi 39 chutes dans l’inversion, par un contrat inférieur réalisé ou par changement de preneur dit « adverse ». Les observations appariées proviennent d’histoires qui divergent après la décision, leur effet ne s’attribue donc pas mécaniquement au seul palier.

- **62650062, manche 6.** Après concurrence à 90 et soutien à 100, E réalise 110♠ à 111. F passe et laisse 110♦ à l’adversaire, qui fait 168. Écart −440 au camp considéré. La main propre avait trois atouts, un As extérieur et un fit qualifié de fort.
- **62650005, manche 4.** Après une enchère adverse à 90, l’adversaire ne reprend pas. Avec deux atouts et un As extérieur, F garde 100♣, réalisé à 119. Dans l’inversion E relance 110♣ et chute à 102. Écart +450. Le fit évalué est également fort. Un seuil de longueur ou d’As seul ne sépare donc pas les deux trajectoires.

**Piste F2.** Conserver une base prudente pour la deuxième confirmation et ajuster seulement sur préfixes gelés, en croisant ressources propres, qualité de l’appui et possibilité réelle de reprise d’un rival qui a déjà parlé. Mesurer séparément la protection d’un contrat gagnable et les chutes évitées. Les seuils de Coinche et la Surcoinche restent un sous-chantier distinct. Les archives phase 5 donnent 4/4 Coinches de maîtrise à l’entame dans le cas ciblé à 120, les passes de contrôle sans entame ou avec Belote possible, et 4/4 Surcoinches réussies avec huit maîtres en soutien dans les deux doctrines. Phase 6 couvre aussi les preuves construites à 110–130. Zéro Coinche ou Surcoinche naturelle dans les six lots phase 6. Aucune modification F2 ni nouveau duel long n’est demandé avant la qualification A/E.

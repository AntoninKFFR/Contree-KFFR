# Audit V4.1 du jeu de la carte (#156)

La [phase 2](bot-v4-constrained-monte-carlo.md) compare séparément la simulation contrainte et la purge, y compris le choix de carte qui met fin à la purge.

Le profil officiel `advanced_rules_v4` utilise les enchères V4.1. En couleur ordinaire, il choisit la carte par Monte Carlo V1, à partir de l’heuristique `main`, puis applique des garde-fous V4. Les contrats doublés, Capot, Générale, Sans Atout et Tout Atout empruntent la branche avancée, avec des retours heuristiques selon le mode et le stade de la donne. Solo et Multijoueur appellent les mêmes fonctions sur le même état. Les tests comparent les transitions réelles des deux services en enchère et en jeu, y compris le remplacement d’un humain par un bot. Un humain qui laisse expirer son délai passe en enchère, alors qu’un bot à sa place fait une enchère stratégique.

## Pourquoi V4 laisse des atouts en circulation

- `getRemainingTrumps` compte les atouts non joués, donc inclut ceux du bot. `shouldDrawTrump` compare ce total au seul nombre de J/9/A détenus et exige certains signaux de coupe. Le compte ne représente ni les atouts hors de la main ni ceux qui peuvent être chez les adversaires. La chicane du partenaire peut aussi augmenter le niveau de risque de la couleur, même si couper profiterait au camp.
- `chooseMainLead` traite les encaissements tardifs avant la purge. Avec la seed 735 et cinq plis joués par l’heuristique, le preneur conserve J♥/9♥ et le 10♦ maître exposé. L’heuristique et V4 jouent 10♦, alors qu’au moins un atout adverse subsiste.
- Monte Carlo V1 prend au plus quatre candidats, dont l’heuristique et les cartes légales extrêmes en points, puis les classe selon le score moyen du camp après continuation heuristique. La répartition simulée uniforme peut contredire une chicane publique. La seed 302 reproduit un remplacement concret du J♥ maître de l’heuristique par le 10♦. La seed 1 reproduit le cas inverse à l’ouverture, V4 remplaçant A♣ par A♥ alors que J♥ et 9♥ restent dehors. Un désaccord prouve un changement de décision, pas à lui seul une perte de points.
- Le chemin avancé tente de respecter les chicanes et pondère les répartitions par le contrat. Son repli glouton peut quand même placer une carte chez un joueur déduit chicane. Le chemin V1 reconstruit toutes les mains simulées à partir des 32 cartes, de la main propre et des plis publics. La taille de la main du partenaire inactif d’une Générale est toujours huit et se déduit désormais du contrat, y compris en replay.

La variante du registre `advanced_rules_v4_trump_candidate` ajoute une décision avant la simulation sur certaines entames en attaque à la couleur. Elle compte séparément les atouts propres et extérieurs, borne ceux qui peuvent être chez les adversaires avec les chicanes publiques et les places restantes, puis cherche une séquence de maîtres contigus. Elle peut tirer avec deux maîtres successifs pour protéger une carte maîtresse exposée. Sans chicane publique, elle demande au moins trois atouts propres et deux maîtres hors atout. Un dernier atout certainement adverse peut être tiré avec le maître et une réserve. Si ces conditions manquent, le choix V4 s’applique. Le profil de production reste V4, avec les mêmes budgets de simulation.

## Positions rejouables

Lancer `npx vitest run tests/botTrumpPurge.test.ts`. Les historiques sont produits par le moteur à partir d’une donne seedée et de coups légaux. « Aléatoire » utilise la seed de donne plus 50000. Le numéro indiqué est le nombre de plis terminés avant la décision.

| Position | Rejeu | V4 | Candidat |
|---|---|---|---|
| Preneur J♥/9♥/A♥/7♥ et deux As de côté | Main construite, ouverture | Profil de référence | J♥, trois maîtres d’atout consécutifs |
| Preneur reprend la main | 275, pli 3, heuristique | 9♣ | J♥ |
| Preneur garde le contrôle en fin de donne | 735, pli 5, heuristique | 10♦ | J♥ |
| Partenaire reprend la main | 102, pli 4, heuristique | 8♣ | J♥ |
| Partenaire peut ouvrir la purge | 4, pli 0 | A♦ | J♥ |
| Dernier atout certainement chez l’adversaire | 878, pli 4, aléatoire | 10♠ | K♥, retire l’atout adverse et garde la main |
| Le dernier atout extérieur peut seulement être chez le partenaire | 51, pli 3, aléatoire | J♣ | J♣ |
| Le valet seul ne donne pas une suite maîtresse | 23, pli 0 | A♠ | A♠ |
| Un seul atout propre reste disponible pour couper | 7, pli 6, aléatoire | 10♦ | 10♦ |
| Défense, tirer risque d’aider le preneur | 1, pli 1, aléatoire | 9♠ | 9♠ |
| Monte Carlo V1 écarte l’atout maître heuristique | 302, pli 4, aléatoire | 10♦, heuristique J♥ | Cas d’audit de la sélection V1 |

Une décision carte exportée depuis Bot Review se compare avec `npx vite-node --config vitest.config.ts scripts/reviewTrumpLead.ts <export.json> [decisionId]`. Le script accepte un scénario ou un bundle. Il affiche la carte capturée, l’heuristique, V4, le candidat et les raisons de la purge ou du retour à V4. La trace contient des comptes et des déductions publiques. Les tests sérialisent et rejouent les positions divergentes sans ajouter les mains adverses. Les anciens exports ne capturent pas tous les états intermédiaires de Belote et d’annonces, à prendre en compte pour un replay en variantes.

## Autres domaines stratégiques

| Domaine | Comportement vérifié et suites |
|---|---|
| Enchères, soutien | La conversation V3.1 tient compte du message et de la couleur du partenaire. V4.1 plafonne à 80 la fondation longue sans J ni 9 et compare SA/TA si autorisés. La trace d’enchère reste exploitable dans Bot Review. Comparer les plafonds et le fit sur des donnes ciblées avant de changer la doctrine. |
| Coinche / Surcoinche | Vérification de l’équipe, du contrat et du ruleset. La Coinche classique demande J/9 et une estimation défensive suffisante, avec un chemin de surenchère évidente. La Surcoinche demande une marge, fondée principalement sur la main propre. Il faudra des donnes où ces actions sont effectivement prises pour en mesurer la pertinence. |
| Entames, maîtres, As et 10 | Le maître de chaque couleur vient du rang et des cartes jouées. V4 évite d’entamer sous son As sûr dans le cas nominal et bride les entames atout défensives, avec une exception tardive sous contrôle. Le calcul historique du risque agrège encore les atouts du camp et de l’adversaire. À étendre progressivement au choix des couleurs et à la protection des 10. |
| Coupes et surcoupes | Le moteur impose les cartes légales selon le ruleset. L’heuristique cherche un gain bon marché et économise les gros atouts. L’historique de non-surcoupe n’exclut pas encore les rangs impossibles des mondes V1. Tester chaque déduction avec les variantes qui autorisent la défausse. |
| Défausse et partenaire | L’heuristique protège As, 10 et atouts forts et peut charger le pli du partenaire s’il tient la main. En milieu de pli, cette protection dépend encore d’une évaluation grossière des joueurs qui restent à parler. Vérifier les charges prématurées et les reprises de main en troisième position. |
| Fin de manche, objectif | Monte Carlo V1 simule un résultat en points du camp. La branche avancée pondère la réussite des contrats doublés et traite le Capot comme huit plis du camp, la Générale comme huit plis personnels. V4 peut déjà purger avec l’atout maître avant de jouer ses maîtres de côté sur ces objectifs. Vérifier les fins à deux ou trois cartes et les entames où il reste un choix entre assurer le contrat et viser le Capot. |

## Mesures appariées en classique

`npm run benchmark:advanced-rules -- --trump --pairs=12 --variant=classic-reference` compare V4.1 à la variante sur les seeds 20260917 à 20260928, avec inversion des camps. Le lot initial de deux paires avait donné les mêmes résultats pour les deux stratégies, avec 18 atouts adverses retirés chacune. Le lot élargi inclut ces deux premières paires.

| Mesure (24 parties) | V4 | Candidat |
|---|---:|---:|
| Victoires | 12 / 24 | 12 / 24 |
| Contrats couleur réussis | 58 / 76 | 58 / 76 |
| Contrats adverses mis en chute | 18 / 76 | 18 / 76 |
| Premiers plis remportés par le camp qui entame | 41 / 76 | 41 / 76 |
| Entames atout volontaires en attaque | 75 | 76 |
| Entames atout volontaires retirant au moins un atout adverse | 65 | 66 |
| Atouts adverses retirés sur ces entames | 93 | 94 |
| Entames atout volontaires en défense | 1 | 1 |
| Coinches réussies / tentées | 0 / 0 | 0 / 0 |
| Carte, moyenne / p95 / p99 | 32,88 / 102,92 / 120,19 ms | 32,56 / 102,71 / 113,39 ms |
| Enchère, moyenne / p95 | 0,11 / 0,16 ms | 0,10 / 0,15 ms |

La purge est mesurée à partir des cartes effectivement jouées sur le pli, jamais à partir des mains cachées. Le premier pli remporté est un indicateur simple d’entame, sans mesure de sa valeur à long terme. Les timings locaux dépendent de la charge de la machine. Un atout supplémentaire retiré et des scores à égalité ne justifient pas de promouvoir la variante. Les scénarios établissent le comportement attendu et le benchmark situe sa fréquence. Les priorités suivantes sont des lots ciblés avec Coinches observées, des cas de reprises de main et de défausse où les mondes V1 contredisent la table, puis une mesure appariée de toute modification de l’échantillonnage.

Le lot de contrôle `--trump --pairs=2 --variant=all-compatible` reproduit également les mêmes résultats des deux côtés sur quatre parties. Pour chaque stratégie, deux victoires, 6/9 contrats couleur, 0/2 Tout Atout, 5/11 chutes provoquées et 18 atouts adverses retirés. Aucun SA, Capot, Générale ou Coinche n’a été joué sur ce lot. Le p95 carte est de 100,77 ms pour V4 et de 103,14 ms pour le candidat.

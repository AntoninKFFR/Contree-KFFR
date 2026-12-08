# V4 · Phase 5 · Enchères et parties humaines

PR [#158](https://github.com/AntoninKFFR/Contree-KFFR/pull/158) · Issue [#156](https://github.com/AntoninKFFR/Contree-KFFR/issues/156) · Base `4d45ffb5826dca89e5f055835b34c005d04c15ce`. Les résultats au jeu de la carte sont dans le [rapport de phase 4](bot-v4-phase4.md).

## Jouer localement contre E

Depuis la branche `codex/156-bot-trump-audit`, avec Node, Docker Desktop démarré, PowerShell 7 et la CLI Supabase installés. Le parcours a été vérifié avec la CLI 2.117.0.

```powershell
npm ci
pwsh -NoProfile -File scripts/startLocalBotPlaytest.ps1 -Bot tactical
```

1. Ouvrir [l'application locale](http://127.0.0.1:3105). Créer un compte de test local via « Créer un compte » sur `/login` si nécessaire et le confirmer via [la boîte mail locale](http://127.0.0.1:56424). Se connecter sur ce même hôte.
2. En Solo, démarrer une partie connecté. En Multi, créer une table, se déclarer prêt et démarrer. Les places libres deviennent des bots. Un second joueur peut utiliser un autre profil de navigateur et son compte local sur le même poste.
3. Noter la donne, le pli et le coup à commenter. Après la fin de la manche, ouvrir `.local-bot-playtest/bot-review/` dans le checkout. Les dossiers `solo-…` et `multi-…` contiennent les JSON Bot Review publics rejouables. Un abandon ou un Capot interrompu peut laisser certaines décisions privées sans export.
4. Pour comparer à A sur les mêmes règles classiques en local, redémarrer le lanceur avec `-Bot v4`. Pour arrêter aussi la base dédiée, utiliser `supabase stop --workdir .local-bot-playtest`.

```powershell
npx vite-node --config vitest.config.ts scripts/reviewTrumpLead.ts CHEMIN_DU_JSON
npx vite-node --config vitest.config.ts scripts/testLocalBotPlaytest.ts
```

Le lanceur configure une instance dédiée de Supabase sur le port 56421 et écoute en loopback sur 3105. Il récupère les clés locales en mémoire depuis la CLI et réutilise le schéma versionné. Le sélecteur serveur refuse une base distante, se désactive dans un build de production et sous Vercel. Le Solo authentifié et les sièges bot ou repris du Multi utilisent E au jeu de la carte. Les enchères de ces parties suivent V4.1. Les statistiques éventuelles appartiennent à cette base locale. Une session Solo anonyme ne démarre pas sous le lanceur E, pour éviter de jouer par erreur la variante anonyme V4.

Le test HTTP authentifié charge le rejeu de phase 4 `31971008`, tour 3, puis utilise les vrais endpoints Solo et Multi. Dans les deux cas, le serveur joue le 8♥ et sa réponse contient uniquement la projection du joueur. Sur les deux parcours, le fichier de cette décision apparaît après la fin de la manche. Avant l'export, le serveur vérifie que chaque carte de la main du bot dans le rapport a été jouée publiquement par ce siège. Les décisions de la manche sont conservées en mémoire du serveur local jusqu'à l'export. Le rapport peut être perdu au redémarrage du serveur avant la fin de la manche.

## Pourquoi V4.1 coinche rarement

La [phase 3](bot-v4-phase3.md) avait observé zéro Coinche et zéro Surcoinche sur 560 parties. La [validation historique des règles avancées](bot-advanced-rules.md) avait précédemment mesuré une chute sur six Coinches et motivé un durcissement. La [doctrine V4.1](bidding-doctrine-v4-1.md) a ensuite ajouté la branche du contrat excessif. Elle délègue à V3.1 les enchères de couleur, notamment les sondes d'une majeure, le soutien et la confirmation de la couleur du partenaire. [Doctrine conversationnelle V3](auction-doctrine-v3.md)

Un criblage indépendant a joué **les enchères seules** de 10 000 premières donnes classiques avec V4.1 aux quatre sièges (seeds 52600001 à 52610000). Une occasion désigne un tour où le contrat adverse est légalement coinchable, ce qui peut se produire plusieurs fois par donne.

| Filtre | Occasions observées |
|---|---:|
| Contrat en couleur coinchable | 37 286 |
| Enchère adverse de 80 à 110 | 36 000 |
| Enchère adverse de 120 ou 130 | 1 286 |
| Parmi ces 1 286, main avec J et 9 d'atout | 0 |
| Enchère adverse à 140 ou plus | 0 |
| Capot coinchable | 2 |
| Coinche / Surcoinche jouée | 0 / 0 |

La branche classique exige au moins 120, J–9 et une estimation d'au moins 4,5 plis. Dans cet échantillon, la hauteur du contrat puis l'absence de J–9 éliminent toutes les occasions avant le seuil de 4,5. La branche de contrat excessif, réservée à 140 et plus, ne s'applique jamais. Cela distingue les filtres qui expliquent le zéro observé de la question encore ouverte sur la justesse de l'estimation.

Dans `advancedRulesEvaluation.ts`, l'estimateur compte 0,85 pour le premier contrôle d'une couleur (J à l'atout, A ailleurs), 0,70 pour le second s'il accompagne le premier, et 0,40 à partir de quatre atouts déclarés. Le 9 seul ou une séquence de quatre maîtres ne reçoivent pas une estimation distincte de quatre plis. Le nombre reste une heuristique, utile même lorsqu'un adversaire prend l'entame. L'évaluation de défense consulte surtout la couleur et la hauteur du contrat adverses. Les passes, le soutien rival et l'ordre du premier pli ne modulent pas cette estimation. Les enchères publiques structurent en revanche les propositions de soutien et de relance dans V3.1.

## Cas déterministes et variante proposée

| Situation | Choix vérifié |
|---|---|
| J seul ou 9 seul sans force extérieure | Passe. |
| J ou 9 avec trois atouts et des contrôles extérieurs | Sonde à 80♥. |
| Partenaire à 80♥, trois atouts dont J et A à côté | Soutien à 100♥. |
| Ouverture personnelle 80♥ et confirmation à 90♥ | Relance à 100♥. Dans la même position, 110♥ mène à 120♥ et 130♥ fait passer. |
| Partenaire à 80♣, alternative cœur autonome | Changement à 90♥. |
| Quatre atouts maîtres en défense sur 160♥ | Coinche V4.1 déjà justifiée. |
| Quatre maîtres, entame et un As extérieur sur 120♥ | V4.1 passe. La variante expérimentale coinche. |
| Même contrat, Belote adverse possible et aucun As extérieur | La borne atteint 120. La variante passe. Sans entame, elle passe également dans le rejeu. |
| Équipe coinchée avec une main de huit maîtres | Surcoinche, ou Capot si les enchères sont encore ouvertes. |

La variante d'enchères reste réservée au script et aux tests. Elle prend la même décision que V4.1 sauf quand V4.1 passe, que le défenseur a l'entame et que le total offensif maximal reste strictement inférieur au contrat si le défenseur encaisse ses maîtres. Elle respecte la fourniture obligatoire et le dix de der, ajoute une Belote adverse si elle est encore possible et écarte les tables où les annonces comptent dans le seuil. Elle conserve une annonce concurrente existante et utilise seulement la main propre et l'enchère publique. À 120♥ avec J–9–A–10♥ et A♣, tirer en tête les quatre maîtres force les huit atouts à tomber. Les 62 points d'atout et les 11 points de l'As laissent au plus `162 − 73 + 20 = 109` points au preneur, Belote comprise. La réussite reste conditionnée à la ligne de jeu. Le candidat ne change pas le jeu à la carte pour l'exécuter.

Sur quatre répartitions cachées de cette position à 120♥, avec le **même moteur de cartes V4** de part et d'autre, V4.1 passe et la variante gagne ses **4/4 Coinches**. Le différentiel moyen de manche du défenseur passe de **+270 à +550**, sous l'effet du multiplicateur. Le contrôle sans As, le contrôle sans entame et le contrat excessif déjà coinché donnent les mêmes enchères dans les deux bras. Les deux doctrines donnent aussi 4/4 Surcoinches réussies sur les quatre répartitions avec une main de huit maîtres en soutien, et 0/4 contrats réussis sur le lot où la confirmation partenaire à 90♥ est imposée. Sur ce lot, les contrats finissent deux fois à 100 et deux fois à 120. La main du partenaire est générée sans condition sur la force de son enchère, ce qui limite ce lot à un contrôle de la réaction au message public. La variante ne produit **aucune** nouvelle Coinche sur les 10 000 enchères naturelles observées. Les 4/4 sur des cas choisis valident le scénario, sans démontrer une fréquence ou un gain global. Un benchmark de 100 parties n'a pas été lancé.

```sh
npx vitest run tests/botPhase5Bidding.test.ts tests/advancedRulesBiddingTrace.test.ts tests/botHumanDoctrineV31.test.ts
npx vite-node --config vitest.config.ts scripts/auditPhase5Bidding.ts
```

[Audit brut JSON, hauteurs, scores, soutiens et contrats doublés](bot-v4-phase5-data/bidding-audit.json)

## Entraînement et test du dernier pli

Les générateurs `engine/training/bidding.ts` et `engine/training/bidReading.ts`, ainsi que les projections Duo, restent à V4.1. En cas de promotion ultérieure, il faudrait versionner explicitement la doctrine et les générateurs concernés, comparer les corrections exercice par exercice, regénérer les graines et les explications pédagogiques qui changent, et conserver la lecture et la correction des exercices et séries déjà stockés à leur version initiale.

Le défaut CI de phase 4 apparaissait après le début de la capture de collecte (à 1 320 ms), proche de l'échéance réelle de 1 500 ms. Le rendu et l'écriture de la capture pouvaient consommer la marge de 180 ms. La fixture web suspend désormais l'horloge pendant les captures et avance entre les étapes. Elle vérifie toujours l'absence de résultat pendant la collecte et son apparition au moins 1 400 ms après confirmation du quatrième coup. Aucun délai applicatif ni retry supplémentaire. Les douze tests web ont réussi localement, ainsi que trois passages supplémentaires des quatre cas de largeur 932.

La validation locale comprend 98 tests ciblés, le rejeu HTTP Solo et Multi, le test Playwright du dernier pli, typecheck, lint et la vérification des espaces Git. Les validations du SHA en tête sont dans les [checks de la PR #158](https://github.com/AntoninKFFR/Contree-KFFR/pull/158/checks).

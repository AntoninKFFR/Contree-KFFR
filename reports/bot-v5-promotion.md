# Préparation de V5

V5 (`advanced_rules_v5`, politique de carte 5.0.0) exécute directement `chooseTacticalCard`, comme E au SHA qualifié `204d756ec249e718f362582ad02f4309ebcafd0d`. Les identifiants historiques A et E restent disponibles. Les décisions, budgets, enchères V4.1, exercices et barèmes suivent leur code antérieur. [Qualification de phase 7](bot-v4-phase7-qualification.md)

## Bascule et retour arrière

- V4 est le choix par défaut. `NEXT_PUBLIC_KFFR_NEW_GAME_BOT_PROFILE=advanced_rules_v5` sélectionne V5 pour les nouvelles parties. Next intègre cette variable à la compilation pour que le Solo anonyme hors ligne utilise la même sélection. Pour revenir à V4, retirer la variable ou la régler sur `advanced_rules_v4`, puis reconstruire l’application web et redémarrer les serveurs concernés. Les clients web déjà ouverts doivent charger le nouveau bundle avant de démarrer un Solo anonyme. En configuration de développement, relancer la preview suffit.
- En Solo authentifié et en Multi, le profil est enregistré dans l’instantané JSON existant à la création. Il survit à la reprise, aux changements de manche, à l’échéance et aux remplacements. Une revanche démarre une nouvelle partie et relit le profil courant. Les anciennes parties sans champ restent en V4. Conserver un serveur qui comprend les deux profils pendant un retour arrière.
- Les sièges bots et les instantanés de classement portent le même identifiant que la partie. V5 a un identifiant initial de calibration explicite et reprend la valeur initiale 1 000 de V4. Les formules et les historiques existants restent identiques. Les échéances aux enchères continuent de passer comme auparavant. Les enchères des sièges bots ou remplacés utilisent V4.1.
- Bot Review associe les captures à V5 et ne les écrit qu’après la manche si les cartes ont toutes été jouées. Aucune migration, modification des exercices ou modification graphique.

## Preview isolée PC et iPhone

La preview utilise uniquement la base Docker locale `contree-kffr-playtest` existante. Les deux comptes de test sont locaux et distincts. Sur l’iPhone, utiliser une version d’Expo Go compatible SDK 58 et se connecter avec le même compte Expo que sur le PC. [Connexion Expo Go](https://docs.expo.dev/troubleshooting/expo-go-sign-in-required/) L’appareil et le PC doivent être sur le même Wi-Fi privé. Autoriser Expo Go à accéder au réseau local. La preview utilise HTTP sur le LAN. Utiliser uniquement les comptes de test locaux sur ce réseau.

| Accès | Adresse ou emplacement |
|---|---|
| PC | `http://localhost:3115` |
| Expo Go | Scanner `.local-bot-playtest/Expo-Go-V5.png` dans le worktree. Lien de secours `exp://192.168.1.10:8086`. |
| Comptes | `.local-bot-playtest/comptes-v5.json`, entrées `pc` et `iphone`. |
| Journaux | `.local-bot-playtest/web.log`, `metro.log`, `bot-review/`. |

Pour relancer depuis le worktree, après avoir démarré Docker et installé les dépendances web et mobiles :

```powershell
$stack = "$env:USERPROFILE/.codex/worktrees/contree-bots/Contree-KFFR/.local-bot-playtest"
./scripts/startV5Preview.ps1 -LanIp 192.168.1.10 -Stack $stack
node node_modules/vite-node/vite-node.mjs --config vitest.config.ts scripts/testV5Preview.ts $stack accounts
```

Si l’IPv4 Wi-Fi change, passer sa nouvelle valeur. Les PID du serveur web et de Metro sont dans `processes.json`. En cas de redémarrage, fermer les processus de cette preview, puis relancer le script. Pour vérifier le retour arrière, passer `-Bot advanced_rules_v4`. Pour retrouver V5, relancer avec la valeur par défaut.

## Validation manuelle

1. **Solo PC.** Commencer une partie classique avec le compte PC. Vérifier sur l’onglet Réseau du navigateur que la réponse de création ou de reprise porte `data.state.botProfile = advanced_rules_v5`. Jouer une manche et une suivante. Recharger en cours de manche et retrouver la situation et le profil.
2. **Solo iPhone.** Scanner le QR, se connecter avec le compte iPhone. Jouer une manche classique puis une avec annonces. Mettre Expo Go en arrière-plan, le rouvrir et vérifier la reprise. Vérifier l’affichage du dernier pli, la réaction des bots et l’absence de coup doublé.
3. **Multi PC/iPhone.** Créer une table sur PC, rejoindre par code sur iPhone, choisir deux sièges et lancer. Vérifier les deux sièges bots, le même pli sur les deux appareils et les mains propres distinctes. Sur PC, vérifier `data.game.botProfile` dans la réponse de la table. Tester une échéance de carte puis mettre l’iPhone hors ligne, attendre l’indication de déconnexion et confier son siège au bot. Reconnecter l’iPhone et vérifier la restitution du contrôle.
4. **Retour arrière.** Garder une session Solo ou Multi V5 en cours, redémarrer la preview avec V4, puis rouvrir cette session. Son profil doit rester V5. Créer une nouvelle partie ou lancer une revanche pour vérifier V4. Restaurer ensuite V5.
5. Pour signaler un problème, relever l’heure, le code de table ou l’identifiant de session, la manche, le pli et l’action attendue. Joindre la capture Bot Review si disponible. Garder les identifiants de connexion et jetons locaux hors des captures.

## Contrôles automatisés

La suite ciblée compare les coups et les traces V5/E sur les positions figées, la doctrine V4.1, la persistance du profil, le retour arrière, les sièges bots, la reprise, l’échéance et la projection privée. La vérification HTTP rejoue une position où E et A divergent et envoie deux actions concurrentes sur une même version, en Solo puis en Multi. Le test de charge est borné à des décisions de carte sur les mêmes positions et rapporte les timings HTTP bruts.

```powershell
npm test -- tests/botV5Promotion.test.ts tests/botPhase7Qualification.test.ts tests/mobileSoloTransport.test.ts
node node_modules/vite-node/vite-node.mjs --config vitest.config.ts scripts/testV5Preview.ts $stack verify
node node_modules/vite-node/vite-node.mjs --config vitest.config.ts scripts/testV5Preview.ts $stack load
```

### Charge locale

144 décisions HTTP Solo authentifiées, après un appel de chauffe, sur les mêmes positions pour V4 et V5. Chaque cellule contient 24 mesures. Les calculs incluent l’authentification, la lecture et l’écriture locales, le moteur et la sérialisation. Les décisions utilisent des sessions distinctes par vague, avec les profils alternés. Le serveur mesuré est la preview Next.js en mode développement. Aucun échec de réponse ni écart de coup ou de version. Deux demandes du même tour ont aussi été acceptées sans double mutation en Solo et Multi lors du contrôle séparé.

| Requêtes en parallèle | Profil | Moyenne | p50 | p95 | p99 |
|---:|---|---:|---:|---:|---:|---:|
| 1 | V4 | 163,13 ms | 172,06 ms | 220,87 ms | 256,95 ms |
| 1 | V5 | 179,26 ms | 174,00 ms | 247,40 ms | 449,87 ms |
| 4 | V4 | 448,77 ms | 467,28 ms | 538,99 ms | 541,16 ms |
| 4 | V5 | 470,66 ms | 459,85 ms | 589,73 ms | 590,64 ms |
| 8 | V4 | 883,34 ms | 945,74 ms | 963,20 ms | 965,03 ms |
| 8 | V5 | 815,63 ms | 893,66 ms | 928,05 ms | 929,93 ms |

À cet effectif, le p99 correspond au maximum. Le résultat à huit requêtes établit que ces vagues se terminent correctement sur ce PC. Ces mesures ne déterminent ni la capacité en production ni un avantage de latence de V5. Les valeurs brutes sont dans `.local-bot-playtest/latences-v5.json`.

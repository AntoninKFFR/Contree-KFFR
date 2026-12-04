# Validation iPhone — PR 154 (issue 153)

La PR reste DRAFT jusqu’à cette validation physique. Les captures du dossier sont rendues par les composants React Native Web ; aucun iPhone physique n’a été piloté pendant le développement. L’export iOS et les tests React Native ne remplacent pas ce contrôle.

## Ouvrir la branche dans Expo Go

Dans le worktree `C:\Users\Antonin\.codex\worktrees\ios-training\Contree-KFFR`, ouvre la branche `feat/153-ios-training`. Lance `npm run tunnel` depuis `apps/mobile`. Le serveur affiche « Using Expo Go » et le manifeste annonce le SDK 58.

Utilise le QR affiché par le serveur actuel. Scanne-le avec l’appareil photo de l’iPhone, puis ouvre le lien dans Expo Go compatible SDK 58. Connecte Expo Go au même compte Expo que le CLI. Laisse le PC et Metro actifs pendant le test. Après un redémarrage, utilise le QR du nouveau tunnel.

Les fichiers `EXPO-GO.json` et `expo-go-qr.png` de ce dossier documentent le tunnel SDK 57 du 22 octobre. Pour la reprise, utilise le QR et le SHA fournis avec le rapport du 4 décembre.

Connecte ton compte existant puis passe en paysage. Les records vérifiés se lisent sur le compte ; les déblocages locaux du navigateur ne sont pas importés sur le téléphone. Les clés locales sont isolées par identité.

## Premier passage sur iPhone 15

1. Connecte ton compte KFFR, vérifie les accès Solo, Multijoueur et Entraînement, puis ouvre le catalogue.
2. Termine les dix questions de « Valeur d’un pli » et vérifie les cartes, les corrections et le score.
3. Essaie un exercice de mémorisation. Observe les cartes, sélectionne ta réponse et lis la correction.
4. Ouvre « Faire son annonce ». Vérifie la main, les contrôles et les explications après ta réponse.
5. Ferme Expo Go, rouvre le projet et retrouve le record local. Un score d’au moins 8/10 débloque le niveau suivant de « Valeur d’un pli ».
6. Avec un autre compte KFFR existant sur le web, crée un Duo et partage le code. Vérifie que la correction apparaît après les deux réponses, puis essaie la reprise après un passage en arrière-plan.
7. Reviens à l’accueil, ouvre Solo puis Multijoueur, et vérifie la navigation et la lisibilité de la table en paysage.

## Parcours à valider

| Parcours | Résultat attendu |
| --- | --- |
| Accueil → Entraînement → retour | Catalogue complet ; aucune barre inférieure ; Solo et Multijoueur restent accessibles. |
| Catalogue / petit et grand iPhone | Défilement, encoche, Safe Areas, textes et cibles tactiles sans chevauchement. Tester aussi texte iOS agrandi, VoiceOver et Réduire les animations. |
| Valeur d’un pli | Clavier, effacement, aide, dix corrections, résultat ; 8/10 débloque le niveau suivant ; relance de l’app conserve le résultat local. |
| Survie / Blitz après déblocage | Vies / bonus / pénalités, expiration, retour d’arrière-plan sans gain artificiel de temps, double tap sans double validation. |
| Tas | Débutant / Normal verrouillé puis débloqué, Libre avec vitesse conservée, Manuel ; belote et dix de der ; pause des cartes en arrière-plan. |
| Mémoire | Les quatre axes et tous niveaux débloqués ; observation puis réponse ; sélection/désélection et attribution aux joueurs ; corrections avec cartes natives. |
| Jeu des autres | Grille tactile joueur/couleur et nombre d’atouts au niveau 3 ; correction et progression. |
| Annonces / lecture | Quatre niveaux chacun, décisions légales, cases indépendantes, doctrine et main d’illustration ; conventions lisibles et retour. |
| En partie | Configurer axes et budget, lancer une vraie partie Solo, répondre après un pli, constater la pause des bots, lire la correction, reprendre et consulter le bilan. |
| Records | Distinguer local et compte ; réseau coupé → résultat local conservé ; session expirée → message ; absence d’amis et classement du compte réel. |
| Changement de compte | Aucune main, réponse privée, progression ou session Duo du précédent compte visible. |
| Duo iPhone hôte ↔ PC invité | Code, deux comptes réels, prêts, dix questions, réponses différentes, correction seulement après les deux réponses, résultat. |
| Duo PC hôte ↔ iPhone invité | Même parcours, invitation existante si ami disponible, reprise après arrière-plan / réseau coupé / fermeture. |
| Duo iPhone ↔ iPhone | Même parcours sur deux appareils et deux comptes, réponses privées avant révélation, fin et nouvelle session. |
| Non-régression | Une manche Solo et une partie Multijoueur, annonces, dernier pli, scores, arrière-plan/reprise et déconnexion. |

Consigner modèle, version iOS, version Expo Go, commit, orientation, résultat et capture d’un défaut éventuel. Ne pas fusionner la PR avant accord du propriétaire.

## Limites connues

Le backend de séries ne possède pas de clé d’idempotence globale. Le journal natif évite un renvoi après résultat réseau ambigu ; il cherche une confirmation dans l’historique autorisé. Un message d’incertitude peut donc persister au lieu de créer une deuxième série. Aucune migration n’a été ajoutée. Les invitations utilisent les mécanismes existants, sans notifications push inventées.

Le simulateur EAS n’a pas été lancé : le projet n’est pas lié à un projet EAS. Aucun lien EAS, build signé ou dépense n’a été créé.

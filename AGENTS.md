# Consignes de validation

La CI est décrite dans [docs/ci.md](docs/ci.md). Son point d’entrée est .github/workflows/e2e-smoke.yml. Les autres workflows sont réutilisables et appelés selon scripts/ci/select.mjs.

- Mission classique, exécuter les validations locales pertinentes, commit, push et PR en brouillon, puis arrêter sans attendre la CI.
- Mission /goal, poursuivre jusqu’au succès de tous les checks nécessaires sur le dernier SHA, y compris Vercel.
- Pour toute modification de sélection CI, exécuter node --test scripts/ci/select.test.mjs et actionlint. Vérifier les changements documentaires, web, natifs, partagés et inconnus.
- Avant une release, lancer la validation exhaustive manuelle sur son SHA et attendre tous les résultats.
- Conserver public-smoke et Vercel, les checks requis de main. Le garde doit échouer si une suite sélectionnée échoue ou n’est pas exécutée. Une suite ignorée reste explicitement skipped.
- Conserver les quatre lots responsive et leurs deux navigateurs. Les fichiers inconnus doivent déclencher la couverture exhaustive.
- Réutiliser uniquement un build de même SHA et même configuration publique. Les clés des Supabase locaux imposent des builds authentifiés distincts.


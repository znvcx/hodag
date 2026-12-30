# Hodag : règles de travail

## Journal des nouveautés (obligatoire)
- Toute modification que l'utilisateur peut remarquer a son entrée, dans le même commit :
  `node scripts/changelog.mjs "Résumé simple du changement"` puis `git add src/changelog.json CHANGELOG.md`.
- Une entrée dit ce que l'utilisateur voit, en une phrase claire, sans jargon, à la deuxième personne (« ta », « tes »). Un sujet par commit, une entrée par sujet.
- `src/changelog.json` est la seule source. L'application la lit (bouton « Nouveautés ») ; `CHANGELOG.md` et les notes de publication sont générés, jamais modifiés à la main.
- `.githooks/commit-msg` refuse un commit qui touche `src/` ou `assets/` sans entrée, sauf s'il commence par `refactor`, `test`, `docs`, `chore`, `build`, `ci` ou `style`. Activation après un clone : `git config core.hooksPath .githooks`.

## Publier une version
1. `npm run verif` et `npm test`.
2. `node scripts/changelog.mjs --release X.Y.Z`, puis commit `chore: version X.Y.Z`.
3. Pousser le commit sur `main` et attendre que le workflow `Tests` soit au vert.
4. `npm run build`.
5. `node scripts/changelog.mjs --notes X.Y.Z > dist/notes.md`, puis créer sur GitHub la version `vX.Y.Z` en ciblant ce commit, avec ces notes et les deux exécutables de `dist/`, sans les renommer. L'application propose les mises à jour à partir de là.

## Avant un commit
- `npm run verif` et `npm test`.

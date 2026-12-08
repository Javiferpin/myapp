#!/usr/bin/env bash
# Compila MyApp y la publica en la rama gh-pages (GitHub Pages)
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
cp dist/index.html dist/404.html
touch dist/.nojekyll
TMP=$(mktemp -d)
cp -r dist/. "$TMP"
cd "$TMP"
git init -q -b gh-pages
git add -A
git -c user.name="${GIT_NAME:-Javiferpin}" -c user.email="${GIT_EMAIL:-javiferpin@users.noreply.github.com}" commit -q -m "Publicación de MyApp" ${COMMIT_TRAILER:+-m "$COMMIT_TRAILER"}
git push -f https://github.com/Javiferpin/myapp gh-pages
echo "Publicado en https://javiferpin.github.io/myapp/"

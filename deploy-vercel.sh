#!/bin/sh
set -eu
cd "$(dirname "$0")"
scope=14komals-projects
project=shopzy
# Only deploy from the existing project link. Never create or relink a project.
node <<'JS'
const link = require("./.vercel/project.json");
if (link.projectName !== "shopzy" ||
    link.orgId !== "team_DGIa0G7Zdu4e3rL3uUsHhYZC" ||
    link.projectId !== "prj_LaB5kAmCRnj3T4FnUPgzItOwM2wD") {
  throw Error("Expected the existing 14komals-projects/shopzy link");
}
JS
(
  cd frontend
  npm ci --include=dev
  npm test
  if [ -n "${SHOPZY_API_ORIGIN:-}" ]; then
    npm run build
  else
    npm run build:preview
  fi
)
node verify-vercel.mjs
vercel project inspect "$project" --scope "$scope" --json | node -e '
const p = JSON.parse(require("fs").readFileSync(0,"utf8"));
const link = require("./.vercel/project.json");
if (p.id !== link.projectId || p.rootDirectory !== "frontend") {
  throw Error("Confirm existing Vercel project and Root Directory frontend before deploying");
}'
if [ -n "${SHOPZY_API_ORIGIN:-}" ]; then
  node --input-type=module -e 'const url=process.env.SHOPZY_API_ORIGIN.replace(/\/+$/,""); if(!url.startsWith("https://")||new URL(url).origin!==url||!Array.isArray(await (await fetch(url+"/api/products")).json())) throw Error("Invalid SHOPZY_API_ORIGIN")'
  vercel env add SHOPZY_API_ORIGIN --scope "$scope" --project "$project" --environment production --value "$SHOPZY_API_ORIGIN" --force --yes
fi
url=$(vercel --prod --scope "$scope" --project "$project" --yes)
node verify-vercel.mjs "${url%/}"

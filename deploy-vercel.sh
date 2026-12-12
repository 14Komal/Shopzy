#!/bin/sh
set -eu
cd "$(dirname "$0")"
project=shopzy
repo=https://github.com/14Komal/Shopzy.git
[ "$(git remote get-url origin)" = "$repo" ] || { echo "Unexpected Git origin" >&2; exit 1; }
vercel whoami >&2
npm --prefix frontend test >&2
npm --prefix frontend run build >&2
if [ -z "${SHOPZY_API_ORIGIN:-}" ]; then
  node preview.mjs
fi

# Create only on the initial run. Subsequent runs use the linked project.
if [ ! -f .vercel/project.json ]; then
  vercel project create "$project" >&2
  vercel link --project "$project" --yes >&2
  vercel git connect "$repo" --project "$project" --yes >&2
fi
node -e 'if(require("./.vercel/project.json").projectName!=="shopzy")throw Error("Unexpected Vercel project")'
if [ -n "${SHOPZY_API_ORIGIN:-}" ]; then
  node --input-type=module -e 'const url=process.env.SHOPZY_API_ORIGIN.replace(/\/+$/,""); if(!url.startsWith("https://")||new URL(url).origin!==url||!Array.isArray(await (await fetch(url+"/api/products")).json())) throw Error("Invalid SHOPZY_API_ORIGIN")'
  vercel env add SHOPZY_API_ORIGIN --project "$project" --environment production --value "$SHOPZY_API_ORIGIN" --force --yes >&2
fi
url=$(vercel deploy --project "$project" --prod --yes)
node verify-vercel.mjs "${url%/}"

#!/usr/bin/env bash
# Deploys the status page to the Cloudflare account of Cocreiamo. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")"
export CLOUDFLARE_ACCOUNT_ID=540c2311e3ecc1e8f0b56f857a1619c3 WRANGLER_HIDE_BANNER=true
# The sign-in is checked first: the other commands need it.
wrangler whoami | grep -q "$CLOUDFLARE_ACCOUNT_ID" || { echo "Sign in first: wrangler login"; exit 1; }

database() { wrangler d1 list --json | sed -n '/^\[/,$p' | jq -r '.[] | select(.name == "status-page").uuid'; }
id="$(database)"
[[ -n "$id" ]] || { wrangler d1 create status-page --location weur > /dev/null; id="$(database)"; }
[[ -n "$id" ]] || { echo "The database status-page could not be created"; exit 1; }
sed -i "s/^database_id = .*/database_id = \"$id\"/" wrangler.toml worker/wrangler.toml
wrangler d1 execute status-page --remote --yes --file init.sql > /dev/null

(cd worker && wrangler deploy)
npx @cloudflare/next-on-pages
# The server code sits beside the public files and must not be served as one of them.
printf '_worker.js\n_routes.json\n' > .vercel/output/static/.assetsignore
wrangler deploy

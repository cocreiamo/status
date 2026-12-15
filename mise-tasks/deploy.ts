#!/usr/bin/env node
//MISE description="Deploy the status page, signed in with wrangler login. Safe to run again"
//MISE depends=["build"]
// The build comes first: when it fails, nothing online has changed yet.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const ACCOUNT = "540c2311e3ecc1e8f0b56f857a1619c3";
const DATABASE = "status-page";
const env = { ...process.env, CLOUDFLARE_ACCOUNT_ID: ACCOUNT, WRANGLER_HIDE_BANNER: "true" };

const run = (args: string[], cwd = ".") => void execFileSync("npx", args, { cwd, env, stdio: "inherit" });
const read = (args: string[]) => execFileSync("npx", args, { env, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

function databaseId(): string | undefined {
    const answer = read(["wrangler", "d1", "list", "--json"]);
    const databases = JSON.parse(answer.slice(answer.indexOf("["))) as { name: string; uuid: string }[];
    return databases.find((each) => each.name === DATABASE)?.uuid;
}

// The sign-in is checked first: the other commands need it.
if (!read(["wrangler", "whoami"]).includes(ACCOUNT)) throw new Error("Sign in first: npx wrangler login");

let id = databaseId();
if (!id) {
    run(["wrangler", "d1", "create", DATABASE, "--location", "weur"]);
    id = databaseId();
}
if (!id) throw new Error(`The database ${DATABASE} could not be created`);
for (const file of ["wrangler.toml", "worker/wrangler.toml"]) {
    writeFileSync(file, readFileSync(file, "utf8").replace(/^database_id = .*$/m, `database_id = "${id}"`));
}
run(["wrangler", "d1", "execute", DATABASE, "--remote", "--yes", "--file", "init.sql"]);

run(["wrangler", "deploy"], "worker");
// The server code sits beside the public files and must not be served as one of them.
writeFileSync(".vercel/output/static/.assetsignore", "_worker.js\n_routes.json\n");
run(["wrangler", "deploy"]);

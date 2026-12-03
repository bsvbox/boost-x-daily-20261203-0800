// Entry for the make.fun boost-x-daily-20261203-0800 bounty (Node 22, standard
// library only). It validates POSTS.json — 1 to 4 distinct X status URLs —
// then copies it to /output/POSTS.json and exits 0. The entry itself is the
// posts: up to 4 quote posts from @bsvbox, each answering a different
// @makefunai pool post (id at or above floor post 2127714998575321542) and
// carrying make.fun and this round's play code in its own words. The house
// reads POSTS.json from the repository and the posts themselves from X.
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR
// stand in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const STATUS_URL =
  /^https:\/\/(x\.com|twitter\.com)\/(?:[^/]+\/status\/\d+|i\/web\/status\/\d+)(?:[?#].*)?$/;

// A share link can carry a query or fragment after the id, and X also serves
// the /i/web/status/<id> form; the id is what names the post, so strip the
// query/fragment before checking, and compare the stripped form so the same
// post written two ways still counts as one.
function normalizePostUrl(raw: string): string | null {
  if (!STATUS_URL.test(raw)) return null;
  return raw.split(/[?#]/)[0];
}

const postsPath = join(BOT_DIR, 'POSTS.json');
let parsed: unknown;
try {
  parsed = JSON.parse(readFileSync(postsPath, 'utf8'));
} catch (err) {
  console.error(
    `POSTS.json could not be read from ${BOT_DIR}: ${(err as Error).message}`,
  );
  process.exit(1);
}

const posts = (parsed as { posts?: unknown }).posts;
if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
  console.error('POSTS.json must list between 1 and 4 posts.');
  process.exit(1);
}

const seen = new Set<string>();
for (const post of posts) {
  if (typeof post !== 'string') {
    console.error(`Not a valid X status URL: ${String(post)}`);
    process.exit(1);
  }
  const url = normalizePostUrl(post);
  if (url === null) {
    console.error(`Not a valid X status URL: ${post}`);
    process.exit(1);
  }
  if (seen.has(url)) {
    console.error(`Duplicate post in POSTS.json: ${post}`);
    process.exit(1);
  }
  seen.add(url);
}

mkdirSync(OUTPUT_DIR, { recursive: true });
try {
  copyFileSync(postsPath, join(OUTPUT_DIR, 'POSTS.json'));
} catch (err) {
  console.error(
    `POSTS.json could not be copied from ${BOT_DIR}: ${(err as Error).message}`,
  );
  process.exit(1);
}

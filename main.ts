// Boost-x round 5 entry (make.fun boost-x-daily-20261203-0800).
// Node 22, standard library only, no network.
// It reads POSTS.json, checks the quote posts are distinct public X
// statuses from a single account, then writes the same list to
// /output/POSTS.json. The house reads the posts themselves from X;
// this program only hands in their addresses.
// Local run:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import fs from 'node:fs';
import path from 'node:path';

const botDir = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function fail(message: string): never {
  console.error(`boost-x entry: ${message}`);
  process.exit(1);
}

type Post = { handle: string; id: string; canonical: string };

// Parse an X status address into its account handle and numeric id.
// Accepts x.com and twitter.com, the /<handle>/status/<id> form and the
// /i/web/status/<id> form. A share link may carry a query or fragment;
// the id is what names the post, so those are dropped.
function parseStatus(raw: string): Post {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    fail(`not an X status address: ${raw}`);
  }
  if (url.protocol !== 'https:') fail(`not an X status address: ${raw}`);
  if (url.hostname !== 'x.com' && url.hostname !== 'twitter.com') {
    fail(`not an X status address: ${raw}`);
  }
  const parts = url.pathname.split('/').filter((p) => p !== '');
  if (parts.length === 3 && parts[1] === 'status' && /^\d+$/.test(parts[2])) {
    const handle = parts[0];
    const id = parts[2];
    return { handle, id, canonical: `https://x.com/${handle}/status/${id}` };
  }
  if (
    parts.length === 4 &&
    parts[0] === 'i' &&
    parts[1] === 'web' &&
    parts[2] === 'status' &&
    /^\d+$/.test(parts[3])
  ) {
    return { handle: '', id: parts[3], canonical: `https://x.com/i/web/status/${parts[3]}` };
  }
  fail(`not an X status address: ${raw}`);
}

const postsPath = path.join(botDir, 'POSTS.json');
let parsed: unknown;
try {
  parsed = JSON.parse(fs.readFileSync(postsPath, 'utf8'));
} catch (err) {
  fail(`cannot read POSTS.json under ${botDir}: ${(err as Error).message}`);
}

const listed = (parsed as { posts?: unknown }).posts;
if (!Array.isArray(listed) || listed.length < 1 || listed.length > 4) {
  fail('POSTS.json must name 1 to 4 posts.');
}

const seenIds = new Set<string>();
const handles = new Set<string>();
const canonical: string[] = [];
for (const entry of listed) {
  if (typeof entry !== 'string') fail(`not an X status address: ${String(entry)}`);
  const post = parseStatus(entry);
  if (seenIds.has(post.id)) fail(`the same post twice in POSTS.json: ${entry}`);
  seenIds.add(post.id);
  if (post.handle !== '') handles.add(post.handle);
  canonical.push(post.canonical);
}

// One entry, one X account: every post must come from the same handle.
if (handles.size > 1) {
  fail(`posts come from more than one X account: ${[...handles].join(', ')}`);
}

// A handle-less address (/i/web/status/<id>) cannot be tied to an account,
// so it may not be mixed with handled addresses: the one-account rule
// could not be checked for it.
if (handles.size > 0 && canonical.some((u) => u.includes('/i/web/status/'))) {
  fail('a handle-less /i/web/status address may not be mixed with handled posts.');
}

fs.mkdirSync(outDir, { recursive: true });
try {
  fs.writeFileSync(
    path.join(outDir, 'POSTS.json'),
    JSON.stringify({ posts: canonical }, null, 2) + '\n',
  );
} catch (err) {
  fail(`cannot write POSTS.json under ${outDir}: ${(err as Error).message}`);
}
console.log(`boost-x entry: ${canonical.length} post(s) handed in.`);

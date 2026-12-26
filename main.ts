// Boost-X Daily 20261226 entry validator and POSTS.json copier.
// Skeleton state: POSTS.json may hold an empty list before Arif posts.
// Final state: 1-4 distinct https://x.com/Arifegy2/status/<id> URLs.
// Copies POSTS.json to MAKEFUN_OUTPUT_DIR when set; exits 0 only on pass.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const botDir = process.env.MAKEFUN_BOT_DIR || here;
const postsPath = join(botDir, "POSTS.json");
const textsPath = join(botDir, "POST_TEXTS.md");
const playCode = "makefun-condor-jungle-lanyard";
const floorId = 2134386836470653401n;
const poolIds = [
  "2136913966940979525",
  "2136913656755486731",
  "2135384093546119391",
  "2135383758165700942",
];

let checks = 0;
let failures = 0;
function check(ok: boolean, label: string): void {
  checks += 1;
  if (ok) {
    console.log(`PASS ${label}`);
  } else {
    failures += 1;
    console.log(`FAIL ${label}`);
  }
}

// X weighted length: URLs count 23, most characters count 1,
// characters in the wide ranges count 2.
function weightedLength(text: string): number {
  const withoutUrls = text.replace(/https?:\/\/\S+/g, " ".repeat(23));
  const withDomain = withoutUrls.replace(/make\.fun/g, " ".repeat(23));
  let total = 0;
  for (const ch of withDomain) {
    const cp = ch.codePointAt(0) ?? 0;
    const wide =
      cp > 0x1100 &&
      (cp <= 0x115f ||
        cp === 0x2329 ||
        cp === 0x232a ||
        (cp >= 0x2e80 && cp <= 0xa4cf) ||
        (cp >= 0xac00 && cp <= 0xd7a3) ||
        (cp >= 0xf900 && cp <= 0xfaff) ||
        (cp >= 0xfe30 && cp <= 0xfe6f) ||
        (cp >= 0xff00 && cp <= 0xff60) ||
        (cp >= 0xffe0 && cp <= 0xffe6) ||
        cp >= 0x1f300);
    total += wide ? 2 : 1;
  }
  return total;
}

const rawPosts = readFileSync(postsPath, "utf8");
let parsed: { posts?: unknown } = {};
try {
  parsed = JSON.parse(rawPosts) as { posts?: unknown };
  check(true, "POSTS.json parses as JSON");
} catch {
  check(false, "POSTS.json parses as JSON");
}
const posts = Array.isArray(parsed.posts) ? parsed.posts : null;
check(posts !== null, "POSTS.json has a posts array");
const list: string[] = (posts ?? []).map((p) => String(p));
check(list.length <= 4, `at most 4 posts listed (got ${list.length})`);
check(new Set(list).size === list.length, "listed posts are distinct");
const urlPattern = /^https:\/\/x\.com\/Arifegy2\/status\/(\d+)$/;
for (const url of list) {
  const match = url.match(urlPattern);
  check(match !== null, `post URL shape ${url}`);
  if (match) {
    check(BigInt(match[1]) > floorId, `post id above pool floor ${match[1]}`);
  }
}
if (list.length === 0) {
  console.log("NOTE skeleton: no posts yet, waiting for Gas before posting");
}

check(existsSync(textsPath), "POST_TEXTS.md exists");
const textsRaw = existsSync(textsPath) ? readFileSync(textsPath, "utf8") : "";
const quoted: string[] = [];
for (const line of textsRaw.split("\n")) {
  const trimmed = line.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length > 2) {
    quoted.push(trimmed.slice(1, -1));
  }
}
check(quoted.length === 4, `four drafted quote texts (got ${quoted.length})`);
check(new Set(quoted).size === quoted.length, "drafted texts are distinct");
quoted.forEach((text, index) => {
  const n = index + 1;
  check(text.includes("make.fun"), `text ${n} carries make.fun`);
  check(text.includes("@makefunai"), `text ${n} tags @makefunai`);
  check(text.trimEnd().endsWith(playCode), `text ${n} ends with the play code`);
  const weight = weightedLength(text);
  check(weight <= 280, `text ${n} weighted length ${weight}/280`);
});
for (const id of poolIds) {
  check(
    textsRaw.includes(`https://x.com/makefunai/status/${id}`),
    `pool target ${id} named in POST_TEXTS.md`,
  );
}

const outputDir = process.env.MAKEFUN_OUTPUT_DIR;
if (outputDir) {
  mkdirSync(outputDir, { recursive: true });
  copyFileSync(postsPath, join(outputDir, "POSTS.json"));
  console.log(`copied POSTS.json to ${join(outputDir, "POSTS.json")}`);
}

console.log(
  failures === 0
    ? `OK ${checks}/${checks} checks passed`
    : `FAILED ${failures}/${checks} checks`,
);
process.exit(failures === 0 ? 0 : 1);

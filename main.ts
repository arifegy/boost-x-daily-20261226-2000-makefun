// Validator Boost-X 20261226 — tanpa dependensi eksternal.
// Jalan: node main.ts  (Node >= 22.6 type-stripping; terverifikasi Node 24)
const fs = require("fs");
const path = require("path");

const dir = typeof __dirname !== "undefined" ? __dirname : process.cwd();
const PLAY_CODE = "makefun-condor-jungle-lanyard";
const FLOOR = 2134386836470653401n;

let passed = 0;
let total = 0;
function check(name, ok, detail) {
  total += 1;
  if (ok) passed += 1;
  console.log((ok ? "PASS" : "FAIL") + " " + name + (detail ? " — " + detail : ""));
}

// Panjang tertimbang X: URL = 23, karakter lebar (CJK/emoji) = 2, lainnya = 1.
function isWide(cp) {
  return (
    (cp >= 0x1100 && cp <= 0x115f) || // Hangul Jamo
    (cp >= 0x2e80 && cp <= 0xa4cf) || // CJK radicals .. Yi
    (cp >= 0xac00 && cp <= 0xd7a3) || // Hangul syllables
    (cp >= 0xf900 && cp <= 0xfaff) || // CJK compat ideographs
    (cp >= 0xfe30 && cp <= 0xfe6f) || // CJK compat forms
    (cp >= 0xff00 && cp <= 0xff60) || // Fullwidth forms
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x1f300 && cp <= 0x1faff) || // Emoji / pictographs
    (cp >= 0x20000 && cp <= 0x3fffd) // CJK ext B+
  );
}
function weightedLength(text) {
  let len = 0;
  const rest = text.replace(/https?:\/\/\S+/g, function () {
    len += 23;
    return "";
  });
  for (const ch of rest) {
    len += isWide(ch.codePointAt(0)) ? 2 : 1;
  }
  return len;
}

// --- Baca input ---
let posts = [];
try {
  const raw = JSON.parse(fs.readFileSync(path.join(dir, "POSTS.json"), "utf8"));
  posts = Array.isArray(raw) ? raw : raw.posts || [];
} catch (e) {
  check("POSTS.json terbaca", false, String(e && e.message ? e.message : e));
}
let md = "";
try {
  md = fs.readFileSync(path.join(dir, "POST_TEXTS.md"), "utf8");
} catch (e) {
  check("POST_TEXTS.md terbaca", false, String(e && e.message ? e.message : e));
}

// --- Validasi POSTS.json ---
check("tepat 4 post", posts.length === 4, "ditemukan " + posts.length);
const postRe = /^https:\/\/x\.com\/Arifegy2\/status\/(\d+)$/;
const postIds = [];
posts.forEach(function (url, i) {
  const m = typeof url === "string" ? url.match(postRe) : null;
  check("post " + (i + 1) + " pola URL @Arifegy2", !!m, String(url));
  if (m) postIds.push(BigInt(m[1]));
});
check(
  "ID post unik",
  postIds.length === posts.length && new Set(postIds.map(String)).size === postIds.length
);
let increasing = postIds.length === posts.length;
for (let i = 1; i < postIds.length; i++) {
  if (!(postIds[i] > postIds[i - 1])) increasing = false;
}
check("ID post strictly increasing", increasing, postIds.map(String).join(" < "));

// --- Validasi teks quote ---
const texts = [];
const textRe = /"([^"\n]+)"/g;
let tm;
while ((tm = textRe.exec(md)) !== null) texts.push(tm[1]);
check("tepat 4 teks quote", texts.length === 4, "ditemukan " + texts.length);
texts.forEach(function (text, i) {
  const n = i + 1;
  check("teks " + n + ' mengandung "make.fun"', text.includes("make.fun"));
  check("teks " + n + ' mengandung "@makefunai"', text.includes("@makefunai"));
  const words = text.trim().split(/\s+/);
  check(
    "teks " + n + " kata terakhir = play code",
    words[words.length - 1] === PLAY_CODE,
    words[words.length - 1]
  );
  const w = weightedLength(text);
  check("teks " + n + " panjang tertimbang <= 280", w <= 280, String(w));
});
check("teks quote unik", new Set(texts).size === texts.length);

// --- Validasi target pool ---
const targets = [];
const targetRe = /https:\/\/x\.com\/makefunai\/status\/(\d+)/g;
let gm;
while ((gm = targetRe.exec(md)) !== null) targets.push(BigInt(gm[1]));
check("tepat 4 target pool", targets.length === 4, "ditemukan " + targets.length);
targets.forEach(function (id, i) {
  check("target " + (i + 1) + " id > floor " + FLOOR.toString(), id > FLOOR, id.toString());
});
check("target pool unik", new Set(targets.map(String)).size === targets.length);
let quotesAfterTargets =
  postIds.length === targets.length && postIds.length > 0;
for (let i = 0; i < Math.min(postIds.length, targets.length); i++) {
  if (!(postIds[i] > targets[i])) quotesAfterTargets = false;
}
check(
  "ID post > target pool urutan sama (quote sesudah target terbit)",
  quotesAfterTargets,
  postIds.map(function (id, i) {
    return id.toString() + " > " + (targets[i] ? targets[i].toString() : "?");
  }).join("; ")
);

console.log(passed + "/" + total + " PASS");
process.exit(passed === total ? 0 : 1);

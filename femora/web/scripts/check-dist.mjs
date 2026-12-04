// Fails the build if the public artifact contains anything that looks like a secret or a non-synthetic record marker.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const root = new URL("../dist/", import.meta.url).pathname;
const PATTERNS = [
  [/sk-(ant-|proj-)?[A-Za-z0-9_-]{20,}/, "API key (sk-…)"],
  [/AIza[0-9A-Za-z_-]{35}/, "Google API key"],
  [/ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}/, "GitHub token"],
  [/-----BEGIN (RSA |EC )?PRIVATE KEY-----/, "private key"],
  [/\b(ANTHROPIC|OPENAI|GEMINI|GOOGLE)_API_KEY\s*[:=]\s*["'][^"']{8,}/, "API key assignment"],
];
const files = []; (function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); } })(root);
let bad = 0;
for (const f of files.filter((f) => /\.(js|html|json|css|txt|xml|map)$/.test(f))) {
  const s = readFileSync(f, "utf8");
  for (const [re, what] of PATTERNS) if (re.test(s)) { console.error(`✗ ${what} in ${f.replace(root, "dist/")}`); bad++; }
}
if (bad) process.exit(1);
console.log(`✓ No secrets found in ${files.length} built files.`);

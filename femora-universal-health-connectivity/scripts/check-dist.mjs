// Fails the build if the published bundle contains anything that looks like a secret or a private-model call.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const PATTERNS = [
  [/sk-[A-Za-z0-9_-]{20,}/, "OpenAI-style secret key"], [/sk-ant-[A-Za-z0-9_-]{10,}/, "Anthropic API key"],
  [/AIza[0-9A-Za-z_-]{35}/, "Google API key"], [/AKIA[0-9A-Z]{16}/, "AWS access key"], [/ghp_[A-Za-z0-9]{36}/, "GitHub token"],
  [/-----BEGIN (RSA |EC )?PRIVATE KEY-----/, "Private key"], [/api\.anthropic\.com|api\.openai\.com|generativelanguage\.googleapis\.com/, "Direct model API endpoint"],
  [/client_secret["']?\s*[:=]\s*["'][^"'<]{8,}/, "OAuth client secret"],
];
const files = []; const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); } };
walk("dist");
let bad = 0;
for (const f of files.filter((x) => /\.(js|html|css|json|map|txt)$/.test(x))) {
  const s = readFileSync(f, "utf8");
  for (const [re, name] of PATTERNS) if (re.test(s)) { console.error(`✗ ${name} pattern in ${f}`); bad++; }
}
if (bad) process.exit(1);
console.log(`check-dist: ${files.length} files scanned, no secrets or direct model endpoints found`);

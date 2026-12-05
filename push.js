// push files to github repo via contents API (no git needed)
// usage: node push.js <file1> [file2 ...]  -- files relative to hackathon/ or absolute
const fs = require('fs');
const path = require('path');
const REPO = 'hiLainhi/solana-launchpad-survival';
const TOKEN = process.env.GH_PAT; // not set yet - use cookie-based? API needs token. Use basic auth via UI session impossible.
// Fallback: use gh cli? not installed. Use REST with fine-grained token - need to create one.
// For now: create token via UI on 9224, then this script uses it.
if (!TOKEN) {
  console.log('NO_TOKEN: create PAT at https://github.com/settings/tokens/new then set GH_PAT');
  process.exit(2);
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function putFile(repoPath, contentB64, message) {
  const api = `https://api.github.com/repos/${REPO}/contents/${repoPath}`;
  const base = { headers: { 'Authorization': `Bearer ${TOKEN}`, 'User-Agent': 'dafeiyu-bot', 'Content-Type': 'application/json', 'Accept': 'application/vnd.github+json' } };
  // existing file -> update with sha
  let sha = null;
  const g = await fetch(api, base);
  if (g.ok) { sha = (await g.json()).sha; }
  const res = await fetch(api, {
    method: 'PUT',
    ...base,
    body: JSON.stringify({ message, content: contentB64, branch: 'main', ...(sha ? { sha } : {}) })
  });
  if (!res.ok) { const t = await res.text(); throw new Error(`PUT ${repoPath} -> ${res.status} ${t.slice(0, 200)}`); }
  return res.status;
}
async function main() {
  const files = process.argv.slice(2);
  for (const f of files) {
    const full = path.resolve(f);
    const rel = path.relative('C:/Users/Administrator/Documents/deepseek-harness/default-workspace/hackathon', full).replace(/\\/g, '/');
    const b64 = fs.readFileSync(full).toString('base64');
    const st = await putFile(rel, b64, `add ${rel}`);
    console.log(`OK ${st} ${rel}`);
    await sleep(800);
  }
}
main().catch(e => { console.error('ERR ' + e.message); process.exit(1); });

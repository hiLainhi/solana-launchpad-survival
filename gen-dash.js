// generate dashboard/index.html with embedded data
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, 'data');
const COHORT = path.join(__dirname, 'cohorts');
const death = JSON.parse(fs.readFileSync(path.join(DIR, 'death-sample-12-04.json'), 'utf8'));
const valid = death.filter(x => !x.err && x.address);
const dead = valid.filter(x => x.dead);
const byDex = {};
for (const x of valid) {
  if (!byDex[x.dex]) byDex[x.dex] = { n: 0, dead: 0, life: [] };
  byDex[x.dex].n++;
  if (x.dead) { byDex[x.dex].dead++; byDex[x.dex].life.push(x.lifespanH); }
}
const dexRows = Object.entries(byDex).map(([dex, d]) => {
  const ls = d.life.sort((a, b) => a - b);
  const med = ls.length ? ls[Math.floor(ls.length / 2)] : null;
  return { dex, n: d.n, dead: d.dead, pct: +(100 * d.dead / d.n).toFixed(1), medianLifeH: med === null ? null : +med.toFixed(1) };
}).sort((a, b) => b.pct - a.pct);
const allLife = dead.map(x => x.lifespanH).sort((a, b) => a - b);
const q = (arr, p) => arr.length ? +arr[Math.min(arr.length - 1, Math.floor(arr.length * p))].toFixed(1) : null;
const cohortFiles = fs.readdirSync(COHORT).filter(f => f.endsWith('.json')).sort();
const cohorts = cohortFiles.map(f => {
  const raw = fs.readFileSync(path.join(COHORT, f), 'utf8').replace(/^\uFEFF/, '');
  const c = JSON.parse(raw);
  return { date: c.created, n: c.pools.length, rechecks: c.rechecks || 0, alive: c.pools.filter(p => p.lastAlive).length };
});
const data = {
  generatedAt: new Date().toISOString(),
  totalDead: dead.length,
  totalValid: valid.length,
  deadPct: +(100 * dead.length / valid.length).toFixed(1),
  quantilesH: { q10: q(allLife, 0.1), q25: q(allLife, 0.25), q50: q(allLife, 0.5), q75: q(allLife, 0.75), q90: q(allLife, 0.9) },
  dexRows,
  cohorts
};
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Solana Launchpad Survival</title>
<style>
body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;background:#0d1117;color:#e6edf3;margin:0;padding:24px}
h1{font-size:22px}h2{font-size:17px;margin-top:28px}
.muted{color:#8b949e}.card{background:#161b22;border:1px solid #30363d;border-radius:8px;padding:16px;margin-top:12px}
.big{font-size:34px;font-weight:700;color:#3fb950}.bad{color:#f85149}
table{width:100%;border-collapse:collapse;font-size:13px}td,th{padding:7px 10px;text-align:left;border-bottom:1px solid #21262d}
th{color:#8b949e;font-weight:600}
.bar{height:8px;background:#f85149;border-radius:4px;display:inline-block;min-width:2px}
.g{color:#3fb950}a{color:#58a6ff}
.small{font-size:12px;color:#8b949e}
</style></head><body>
<h1>🐟 Solana Launchpad Survival</h1>
<p class="small">Which launchpads make tokens that survive? A cohort study of new Solana liquidity pools.<br>
Built for the Coingecko × Superteam Long Tail hackathon. Market data by <a href="https://coingecko.com">Coingecko API</a>. Generated ${data.generatedAt}.</p>
<div class="card">
<span class="big ${data.deadPct > 50 ? 'bad' : ''}">${data.deadPct}%</span> <span class="muted">of pools created on 2026-12-04 were dead within ~48h</span> (${data.totalDead}/${data.totalValid} sampled, zero volume in last 3h)
</div>
<h2>Death-time distribution (hours after launch)</h2>
<div class="card">
<table><tr><th>q10</th><th>q25</th><th>median</th><th>q75</th><th>q90</th></tr>
<tr><td>${data.quantilesH.q10}</td><td>${data.quantilesH.q25}</td><td>${data.quantilesH.q50}</td><td>${data.quantilesH.q75}</td><td>${data.quantilesH.q90}</td></tr></table>
<p class="small">Half of all dead pools never traded beyond their first hour.</p>
</div>
<h2>Mortality by launchpad (2026-12-04 cohort)</h2>
<div class="card"><table>
<tr><th>Launchpad</th><th>Pools</th><th>Dead</th><th>Mortality</th><th></th><th>Median life (h)</th></tr>
${data.dexRows.map(r => `<tr><td>${r.dex}</td><td>${r.n}</td><td>${r.dead}</td><td>${r.pct}%</td><td><span class="bar" style="width:${Math.max(2, r.pct)}px"></span></td><td>${r.medianLifeH}</td></tr>`).join('')}
</table>
<p class="small">Launchpad launches (Moonshot, LetsBonk, Bags.fm, LaunchLab) die fastest — median lifetime under 1 hour. Professional AMM pools (Raydium CLMM, Meteora) survive measurably longer.</p>
</div>
<h2>Tracked cohorts</h2>
<div class="card"><table>
<tr><th>Cohort date</th><th>Pools</th><th>Rechecks</th><th>Currently alive</th></tr>
${data.cohorts.map(c => `<tr><td>${c.date}</td><td>${c.n}</td><td>${c.rechecks}</td><td class="g">${c.alive}</td></tr>`).join('')}
</table>
<p class="small">Cohorts are re-checked daily: alive = reserve_in_usd &gt; 0 or 24h volume &gt; 0. Updated automatically.</p>
</div>
<p class="small">Data: <a href="https://docs.coingecko.com/">Coingecko API</a> · Source: <a href="https://github.com/hiLainhi/solana-launchpad-survival">github.com/hiLainhi/solana-launchpad-survival</a></p>
</body></html>`;
const outDir = path.join(__dirname, 'dashboard');
const docsDir = path.join(__dirname, 'docs');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
if (!fs.existsSync(docsDir)) fs.mkdirSync(docsDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'index.html'), html);
fs.writeFileSync(path.join(docsDir, 'index.html'), html);
console.log('dashboard generated: ' + html.length + ' bytes, dexRows=' + dexRows.length + ', cohorts=' + cohorts.length);

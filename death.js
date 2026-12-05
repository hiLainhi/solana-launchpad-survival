// death analysis: pull hourly OHLCV for sampled pools created 12-04, compute death times
const fs = require('fs');
const KEY = 'CG-qN8Sht4hxbrccnRUHHHvTGSS';
const BASE = 'https://pro-api.coingecko.com/api/v3/onchain/networks/solana/pools';
const dir = 'C:/Users/Administrator/Documents/deepseek-harness/default-workspace/hackathon/data';
const files = fs.readdirSync(dir).filter(f => f.startsWith('pools-sample'));
const rows = JSON.parse(fs.readFileSync(dir + '/' + files[files.length - 1], 'utf8'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// sample pools created on 12-04, stratified by dex, max 15 per dex
const day04 = rows.filter(r => (r.createdAt || '').startsWith('2026-12-04'));
const byDex = {};
for (const r of day04) (byDex[r.dex] = byDex[r.dex] || []).push(r);
const sample = [];
for (const [dex, arr] of Object.entries(byDex)) {
  // pick evenly spaced
  const step = Math.max(1, Math.floor(arr.length / 15));
  for (let i = 0; i < arr.length && sample.filter(s => s.dex === dex).length < 15; i += step) sample.push(arr[i]);
}
console.log('sample size', sample.length, 'from 12-04 pools', day04.length);

async function ohlcv(poolAddress, fromTs) {
  const url = `${BASE}/${poolAddress}/ohlcv/hour?aggregate=1&limit=120`;
  const res = await fetch(url, { headers: { 'x-cg-pro-api-key': KEY } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const j = await res.json();
  return j.data.attributes.ohlcv_list || [];
}

async function main() {
  const results = [];
  let ok = 0, err = 0;
  for (const r of sample) {
    const addr = r.address;
    const createdTs = Math.floor(new Date(r.createdAt).getTime() / 1000);
    try {
      const list = await ohlcv(addr, createdTs);
      // NOTE: OHLCV list is DESC (newest first); from_timestamp ignored, returns up to `limit` most recent bars
      const withVol = list.filter(pt => pt[5] > 0);
      let lastActive = null, lastTs = null;
      if (withVol.length) { lastTs = withVol[0][0]; lastActive = new Date(lastTs * 1000).toISOString(); } // [0] = newest
      const firstTs = list.length ? list[list.length - 1][0] : null; // oldest bar
      // OHLCV bar ts = floor-to-hour bucket; pool may be created mid-bucket, so clamp lifespan >= 0
      const lifespanH = lastTs ? Math.max(0, (lastTs + 3600 - createdTs) / 3600) : 0;
      const dead = !lastTs || (Date.now() / 1000 - lastTs) > 3 * 3600; // no volume in last 3h = dead
      results.push({
        dex: r.dex, name: r.name, address: addr,
        created: r.createdAt, firstTs: firstTs ? new Date(firstTs * 1000).toISOString() : null,
        lastActive, lifespanH: Math.round(lifespanH * 10) / 10,
        dead, vol24: r.vol24, reserveUsd: r.reserveUsd
      });
      ok++;
    } catch (e) {
      results.push({ dex: r.dex, name: r.name, address: addr, created: r.createdAt, err: e.message });
      err++;
    }
    await sleep(150);
  }
  fs.writeFileSync(dir + '/death-sample-12-04.json', JSON.stringify(results, null, 1));
  // summary
  const valid = results.filter(x => !x.err);
  const dead = valid.filter(x => x.dead);
  console.log(`\nOK ${ok} ERR ${err}`);
  console.log(`valid ${valid.length}, dead ${dead.length} (${(100 * dead.length / valid.length).toFixed(1)}%)`);
  const dexSum = {};
  for (const v of valid) {
    dexSum[v.dex] = dexSum[v.dex] || { n: 0, dead: 0, lifespans: [] };
    dexSum[v.dex].n++;
    if (v.dead) { dexSum[v.dex].dead++; dexSum[v.dex].lifespans.push(v.lifespanH); }
  }
  console.log('\nDEX n dead dead% medianLifespanH(of dead)');
  for (const [dex, s] of Object.entries(dexSum).sort((a, b) => b[1].dead / b[1].n - a[1].dead / a[1].n)) {
    const med = s.lifespans.length ? s.lifespans.slice().sort((a, b) => a - b)[Math.floor(s.lifespans.length / 2)] : '-';
    console.log(`${dex} ${s.n} ${s.dead} ${(100 * s.dead / s.n).toFixed(0)}% ${med}`);
  }
  const ls = dead.map(x => x.lifespanH).sort((a, b) => a - b);
  console.log('\nlifespan quantiles (h): ' + [0.1, 0.25, 0.5, 0.75, 0.9].map(q => Math.round(ls[Math.floor(q * ls.length)] || 0)).join(', '));
}
main().catch(e => { console.error('FATAL ' + e.message); process.exit(1); });

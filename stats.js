// quick stats on collected pool sample
const fs = require('fs');
const dir = 'C:/Users/Administrator/Documents/deepseek-harness/default-workspace/hackathon/data';
const files = fs.readdirSync(dir).filter(f => f.startsWith('pools-sample'));
const rows = JSON.parse(fs.readFileSync(dir + '/' + files[files.length - 1], 'utf8'));
console.log('TOTAL', rows.length, 'file', files[files.length - 1]);
const byDex = {};
for (const r of rows) {
  (byDex[r.dex] = byDex[r.dex] || []).push(r);
}
console.log('\nDEX\tpools\talive\tdead\tsurvive%\tmedianVol24USD\tmedianReserveUSD');
const alive = (r) => (r.vol24 !== null && r.vol24 !== undefined && r.vol24 > 0) || (r.reserveUsd !== null && r.reserveUsd > 0);
for (const [dex, arr] of Object.entries(byDex).sort((a, b) => b[1].length - a[1].length)) {
  const a = arr.filter(alive);
  const d = arr.filter(r => !alive(r));
  const med = (xs) => { if (!xs.length) return 'n/a'; const s = xs.slice().sort((p, q) => p - q); return Math.round(s[Math.floor(s.length / 2)]); };
  const vols = a.map(r => r.vol24).filter(v => v > 0);
  const res = a.map(r => r.reserveUsd).filter(v => v > 0);
  console.log(`${dex}\t${arr.length}\t${a.length}\t${d.length}\t${(100 * a.length / arr.length).toFixed(1)}%\t${med(vols)}\t${med(res)}`);
}
// by created date (only pools from 12-01 onwards)
console.log('\nDAY\tpools\talive\tsurvive%');
const byDay = {};
for (const r of rows) {
  const day = (r.createdAt || '').slice(0, 10);
  (byDay[day] = byDay[day] || []).push(r);
}
for (const day of Object.keys(byDay).sort()) {
  const arr = byDay[day];
  const a = arr.filter(alive);
  console.log(`${day}\t${arr.length}\t${a.length}\t${(100 * a.length / arr.length).toFixed(1)}%`);
}
// overall: how many have mcap, what share of alive have social/listed signals
const all = rows.filter(alive);
console.log('\nOVERALL alive', all.length, '/', rows.length, (100 * all.length / rows.length).toFixed(1) + '%');
console.log('alive with mcap:', all.filter(r => r.mcapUsd && r.mcapUsd > 0).length, 'with vol24:', all.filter(r => r.vol24 > 0).length);

// debug one pool's ohlcv vs created
const fs = require('fs');
const KEY = 'CG-qN8Sht4hxbrccnRUHHHvTGSS';
const dir = 'C:/Users/Administrator/Documents/deepseek-harness/default-workspace/hackathon/data';
const res = JSON.parse(fs.readFileSync(dir + '/death-sample-12-04.json', 'utf8'));
const bad = res.filter(x => !x.err && x.dead && x.lifespanH < 0);
console.log('neg-lifespan count', bad.length);
const probe = bad.slice(0, 3);
async function ohlcv(addr) {
  const url = `https://pro-api.coingecko.com/api/v3/onchain/networks/solana/pools/${addr}/ohlcv/hour?aggregate=1&limit=120`;
  const r = await fetch(url, { headers: { 'x-cg-pro-api-key': KEY } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  return j.data.attributes.ohlcv_list || [];
}
async function main() {
  for (const p of probe) {
    const list = await ohlcv(p.address);
    console.log(`\n${p.dex} ${p.name} created=${p.created} addr=${p.address}`);
    console.log(`bars=${list.length} first=${list[0] ? list[0][0] : '-'} last=${list[list.length - 1] ? list[list.length - 1][0] : '-'}`);
    const withVol = list.filter(pt => pt[5] > 0);
    console.log(`withVol=${withVol.length} newestVol=${withVol[0] ? withVol[0][0] : '-'}`);
    const createdTs = Math.floor(new Date(p.created).getTime() / 1000);
    console.log(`createdTs=${createdTs} newestTs=${withVol[0] ? withVol[0][0] : '-'} diffH=${withVol[0] ? (withVol[0][0] - createdTs) / 3600 : '-'}`);
    // show first 3 bars
    for (const b of list.slice(0, 3)) console.log('  bar ' + b.join(','));
    await new Promise(r => setTimeout(r, 500));
  }
}
main().catch(e => { console.error('ERR ' + e.message); process.exit(1); });

// Solana launchpad survival study - sample collection
// Fetch pools by dex sorted by creation time, store snapshots
// NOTE: must run with HTTPS_PROXY=http://127.0.0.1:7890 + NODE_USE_ENV_PROXY=1 (coingecko blocked direct)
const fs = require('fs');
const KEY = 'CG-qN8Sht4hxbrccnRUHHHvTGSS';
const BASE = 'https://pro-api.coingecko.com/api/v3/onchain/pools/megafilter';
const OUT = 'C:/Users/Administrator/Documents/deepseek-harness/default-workspace/hackathon/data';
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function getPools(network, dex, page, perPage) {
  const url = `${BASE}?networks=${network}&dexes=${dex}&sort=pool_created_at_desc&per_page=${perPage}&page=${page}&include=base_token,quote_token,dex`;
  const res = await fetch(url, { headers: { 'x-cg-pro-api-key': KEY } });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${await res.text().then(t => t.slice(0, 200))}`);
  const j = await res.json();
  return j.data || [];
}

async function main() {
  const dexs = ['pump-fun', 'raydium', 'raydium-clmm', 'moonshot', 'daos-fun', 'virtuals-solana', 'boop-fun', 'clanker-solana', 'memefun', 'letsbonk-fun', 'pumpswap', 'raydium-launchlab', 'meteora', 'meteora-dlmm-pro', 'stonkfun', 'token-mill', 'bags-fm', 'zora', 'heaven'];
  const rows = [];
  for (const dex of dexs) {
    let page = 1;
    let stop = false;
    while (!stop && page <= 8) {
      try {
        const pools = await getPools('solana', dex, page, 20);
        if (!pools.length) { stop = true; break; }
        for (const p of pools) {
          const a = p.attributes || {};
          const rel = p.relationships || {};
          rows.push({
            poolId: p.id,
            dex,
            name: a.name,
            address: a.address,
            createdAt: a.pool_created_at,
            priceUsd: a.base_token_price_usd,
            fdvUsd: a.fdv_usd,
            mcapUsd: a.market_cap_usd,
            reserveUsd: a.reserve_in_usd,
            vol24: a.volume_usd ? a.volume_usd.h24 : null,
            txns24: a.transactions ? a.transactions.h24 : null,
            baseToken: rel.base_token ? rel.base_token.data.id : null,
            quoteToken: rel.quote_token ? rel.quote_token.data.id : null
          });
        }
        const oldest = pools[pools.length - 1].attributes.pool_created_at;
        console.log(`${dex} page ${page}: ${pools.length} pools, oldest ${oldest}`);
        if (new Date(oldest) < new Date('2026-12-01T00:00:00Z')) stop = true;
        page++;
        await sleep(300);
      } catch (e) {
        console.log(`${dex} page ${page} ERR ${e.message}`);
        stop = true;
      }
    }
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = `${OUT}/pools-sample-${stamp}.json`;
  fs.writeFileSync(file, JSON.stringify(rows, null, 1));
  console.log(`TOTAL ${rows.length} rows -> ${file}`);
}
main().catch(e => { console.error('FATAL ' + e.message); process.exit(1); });

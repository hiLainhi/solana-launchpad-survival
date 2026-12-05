// daily cohort checker: for each tracked cohort, re-check pool liveness
// usage: node daily.js            -> collect today's new pools + recheck all existing cohorts
//        node daily.js recheck    -> only recheck existing cohorts
const fs = require('fs');
const path = require('path');
const KEY = 'CG-qN8Sht4hxbrccnRUHHHvTGSS';
const BASE = 'https://pro-api.coingecko.com/api/v3/onchain';
const MEGA = 'https://pro-api.coingecko.com/api/v3/onchain/pools/megafilter';
const DIR = path.join(__dirname, 'data');
const COHORT = path.join(__dirname, 'cohorts');
if (!fs.existsSync(COHORT)) fs.mkdirSync(COHORT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function jget(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const ctrl = new AbortController();
      const tm = setTimeout(() => ctrl.abort(), 30000);
      const res = await fetch(url, { headers: { 'x-cg-pro-api-key': KEY }, signal: ctrl.signal });
      clearTimeout(tm);
      if (res.status === 429 || res.status === 408) { await sleep(8000); continue; }
      if (res.status >= 400 && res.status < 500) throw new Error('HTTP ' + res.status);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (e) {
      if (String(e.message).startsWith('HTTP ')) throw e; // client errors: fail fast, no retry
      if (i === tries - 1) throw e;
      await sleep(2000);
    }
  }
}
const DEXES = ['pump-fun','pumpswap','raydium','raydium-clmm','moonshot','meteora','meteora-dlmm-pro','raydium-launchlab','letsbonk-fun','bags-fm','stonkfun','daos-fun','virtuals-solana','boop-fun','token-mill','memefun','clanker-solana','zora','heaven'];
async function collectNewPools(today) {
  const rows = [];
  for (const dex of DEXES) {
    let got = 0, page = 1;
    console.log('dex ' + dex);
    while (page <= 5) {
      try {
        const j = await jget(`${MEGA}?networks=solana&dexes=${dex}&sort=pool_created_at_desc&per_page=20&page=${page}&include=base_token,quote_token,dex`);
        const list = (j.data || []);
        let found = 0;
        for (const p of list) {
          const created = p.attributes.pool_created_at || '';
          if (created.startsWith(today)) { found++; rows.push(p); }
        }
        got += found;
        if (found < list.length || !list.length) break; // older than today
        page++;
        await sleep(300);
      } catch (e) { console.log('  dex-err ' + dex + ': ' + e.message); break; }
    }
    await sleep(300);
  }
  return rows;
}
function isAlive(pool) {
  // strict activity definition: at least one trade in the last hour (h1 volume > 0)
  const a = pool.attributes || {};
  const h1 = a.volume_usd && a.volume_usd.h1 ? parseFloat(a.volume_usd.h1) : 0;
  return h1 > 0;
}
async function recheckCohorts(nowIso) {
  const files = fs.readdirSync(COHORT).filter(f => f.endsWith('.json'));
  for (const f of files) {
    const fp = path.join(COHORT, f);
    const cohort = JSON.parse(fs.readFileSync(fp, 'utf8').replace(/^\uFEFF/, ''));
    let alive = 0, changed = 0;
    for (const entry of cohort.pools) {
      if (entry.status === 'dead') continue; // already dead, skip
      try {
        const j = await jget(`${BASE}/networks/solana/pools/${entry.address}`);
        const aliveNow = isAlive(j.data || {});
        if (aliveNow !== entry.lastAlive) changed++;
        entry.lastAlive = aliveNow;
        entry.lastChecked = nowIso;
        if (aliveNow) alive++;
      } catch (e) {
        entry.checkErr = String(e.message).slice(0, 80);
        if (String(e.message).includes('404')) { entry.lastAlive = false; entry.lastChecked = nowIso; } // delisted = dead
      }
      await sleep(200);
    }
    cohort.rechecks = (cohort.rechecks || 0) + 1;
    cohort.updatedAt = nowIso;
    fs.writeFileSync(fp, JSON.stringify(cohort, null, 2));
    console.log(`${f}: alive=${alive}/${cohort.pools.length} (recheck #${cohort.rechecks}, changed=${changed})`);
  }
}
async function main() {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const nowIso = now.toISOString();
  const mode = process.argv[2] || 'full';
  if (mode !== 'recheck') {
    const rows = await collectNewPools(today);
    if (rows.length) {
      const cohort = {
        created: today,
        createdAt: nowIso,
        source: 'megafilter',
        pools: rows.map(p => ({
          address: p.id,
          name: p.attributes.name || '',
          dex: p.attributes.dex_id || (p.relationships && p.relationships.dex && p.relationships.dex.data && p.relationships.dex.data.id) || '',
          base: p.relationships && p.relationships.base_token && p.relationships.base_token.data && p.relationships.base_token.data.id || '',
          quote: p.relationships && p.relationships.quote_token && p.relationships.quote_token.data && p.relationships.quote_token.data.id || '',
          created: p.attributes.pool_created_at || '',
          lastAlive: isAlive(p),
          lastChecked: nowIso,
          status: 'tracking'
        }))
      };
      fs.writeFileSync(path.join(COHORT, `cohort-${today}.json`), JSON.stringify(cohort, null, 2));
      console.log(`new cohort ${today}: ${rows.length} pools`);
    } else {
      console.log(`no new pools for ${today} yet`);
    }
  }
  await recheckCohorts(nowIso);
  console.log('DONE');
}
main().catch(e => { console.error('ERR ' + e.message); process.exit(1); });

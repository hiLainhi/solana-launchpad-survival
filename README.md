# Solana Launchpad Survival

**Which launchpads make tokens that survive?** A cohort study of new Solana liquidity pools: created on 1–15 Dec 2026, tracked to see which survive 7 and 30 days with real liquidity and volume.

Built for the [Coingecko API × Superteam "Long Tail" hackathon](https://superteam.fun/earn/hackathon/long-tail) (Analytics, Data & Media track), 1–15 Dec 2026.

## What it does

- Collects every new Solana pool via the Coingecko API **Megafilter for Pools** endpoint (`/onchain/pools/megafilter?networks=solana`, `sort=pool_created_at_desc`), grouped by DEX/launchpad.
- Re-checks each cohort daily: is the pool still alive (reserve > 0, 24h volume > 0)?
- Reconstructs death times from hourly **pool OHLCV** (`/onchain/networks/solana/pools/{pool}/ohlcv/hour`): last hour bucket with nonzero volume = time of death.
- Publishes survival curves per launchpad, death-time distributions, and a daily-updated dashboard.

## How Coingecko API is used

All market data comes from the Coingecko Pro API (Analyst plan):

| Data | Endpoint |
| --- | --- |
| New pool discovery (by DEX, sorted by creation) | `GET /api/v3/onchain/pools/megafilter?networks=solana&dexes=…&sort=pool_created_at_desc` |
| Hourly price/volume history per pool | `GET /api/v3/onchain/networks/solana/pools/{pool}/ohlcv/hour` |
| DEX directory | `GET /api/v3/onchain/networks/solana/dexes` |
| Token spot prices | `GET /api/v3/onchain/simple/networks/solana/token_price/{addresses}` |

Data is attributed to Coingecko wherever shown, per the [attribution guide](https://docs.coingecko.com/).

## How Solana is used

The study is built entirely on **Solana onchain data** served by the Coingecko API: liquidity pools, DEXes, token prices, and hourly OHLCV for tokens launched across Solana launchpads (Pump.fun, PumpSwap, Raydium, Raydium LaunchLab, Moonshot, Meteora, and more). The findings describe the Solana launch ecosystem's long-tail economics.

## Demo

- 3-minute demo video: <https://hilainhi.github.io/solana-launchpad-survival/demo.mp4>
- Live dashboard: <https://hilainhi.github.io/solana-launchpad-survival/>

## Setup

```bash
# Node 20+
export COINGECKO_API_KEY=your_key_here        # .env.example pattern; never commit real keys
node daily.js          # collect today's new pools + re-check all cohorts
node death.js          # per-pool hourly OHLCV -> death times (data/death-sample-*.json)
node stats.js          # survival stats by DEX and by creation day
node gen-dash.js       # rebuild the static dashboard from cohorts/
```

Outputs land in `data/` and `cohorts/`.

## Findings so far (as of 6 Dec 2026)

- Sample of 1,670 pools created 1–5 Dec across 15 Solana launchpads.
- Of 116 pools created on 4 Dec sampled from pools still indexed by GeckoTerminal, **87% had zero volume in the last 3 hours** — i.e. dead within ~48h of launch.
- Death is fast: median death lifetime of dead pools is under ~5 hours; quantiles show 25% die within the first hour.
- Survival varies by launchpad (Meteora and Raydium CLMM pools survive measurably longer than Moonshot/LetsBonk/Bags.fm/LaunchLab launches).
- Survivorship bias warning: pools fully drained/delisted disappear from the megafilter, so real survival is even lower than measured.

## Dashboard

`dashboard/` contains a static HTML dashboard rendering the JSON in `data/` (open `dashboard/index.html`).

## License

MIT

# OmniDesk

One unified workspace for the four trading projects on this desktop:

| Source folder | Original stack | What OmniDesk shows |
| --- | --- | --- |
| `trading/` | Node 22 signal board (WhatsApp/Telegram/OCR) | Signal board, signal parser, paste-to-parse workflow |
| `Trading/` (Julia) | MySure SMC strategy, backtester and bot | Real backtest output and strategy diagnostics |
| `scripts/trading/` | 8 × Pine v6 indicators/strategies | Searchable source library with copy/download |
| `BNB-OmniPilot/` | Python multi-agent Binance system | Read-only agent stack and local analysis preview |
| `OpenScalp/` | C# .NET read-only QUIK bridge | Market-depth view and bridge status |

OmniDesk is a **read-only analytics layer plus a local paper-trading book**. It never places a real order, never reads an exchange key, and never connects to the WhatsApp/Telegram sessions in the source folders.

## License

```
When I was making this only me and GOD knew it
but now Only GOD knows
```

## Quick start

```bash
cd OmniDesk
npm install
npm run dev        # http://localhost:5173
```

Production build:

```bash
npm run build      # type-check + Vite build
npm run preview
```

Requirements: Node 20+ (developed on Node 22/26) and a modern browser.

## Pages

- **Overview** — live public tickers, aggregate paper equity, open signals, backtest highlight, system status.
- **Signal board** — 18 curated demo messages: 15 trading signals plus 3 non-trading items (news, cinema, action-required). Includes filters, stats, copy, and a paste-to-parse modal that runs the same regex parser as `trading/src/trading.js`.
- **Strategies** — all 8 Pine v6 files, lazily loaded per selection, with copy and download.
- **Backtests** — six real MySure datasets (BTC/ETH × 1h/4h/30m) generated from the Julia engine: candle chart with entry/exit markers, equity curve, trade ledger and an honest diagnosis card.
- **Paper desk** — create unlimited accounts, each with its own balance, leverage, margin mode, fee/slippage model and risk limits. Market/limit orders, TP/SL, liquidation, fills and an equity curve are simulated locally.
- **Market depth** — Binance public depth/trade streams when reachable, with a simulated local ladder and tape as fallback. Includes the OpenScalp QUIK bridge status/config.
- **AI agents** — 9 OmniPilot agent descriptors, the analysis pipeline, hard risk limits, and a local rule-based console (`analyze BTC`, `risk`, `backtest`, `scan`, `mode`).
- **Settings** — data source, refresh interval, defaults, backup export/import, reset, provenance and security notes.
- **Scanner** — real-time SMC analysis across 20 symbols × 3 timeframes (FVG, IFVG, OTE, CHoCH, BOS, Premium/Discount)
- **Strategy Builder** — visual block-based strategy designer (25 block types)
- **Backtest Lab** — walk-forward analysis, Monte Carlo simulation, Pine script & Strategy Builder backtesting
- **Autopilot** — dual-channel (signal parser + agent model) with auto-fill/review modes
- **Auth** — local demo profile; the shipped app auto-enters a local workspace so the paper engine is immediately usable

## Paper engine

- Accounts, positions, orders, fills, settings and pasted signals persist in `localStorage` (`omnidesk.v1` and `omnidesk.signals.v1`).
- Fills use the current mark ± configured slippage. Fees are charged on open and close.
- Isolated liquidation uses `entry × (1 − 1/leverage + 0.5%)` for longs (mirrored for shorts).
- A daily-loss guard blocks new orders after the configured loss limit.
- Three demo accounts are seeded on first run: Momentum 10×, Swing 3× and Spot 1×.
- Export a JSON backup from Settings before clearing browser data.

Nothing in the paper engine is wired to an exchange. There is no API-key input anywhere in the app.

## Optional cloud API

The deployed app is **local-first**: accounts, positions, fills, signals and preferences live in your browser, and no server is required. The `api_backup/` folder contains an older, optional Turso/libSQL API (auth, trades, strategies, backtests) that is **not** deployed by this Vite build. It is kept as a reference, not as a security boundary.

If you decide to deploy that API yourself:

- Treat every value in `.env` as compromised if it was ever committed. Rotate the Turso token and `SESSION_SECRET` before deploying.
- Do not describe the app as multi-user or as encrypting API keys unless that API is actually deployed and audited.
- Keep withdrawal permissions disabled on any exchange key you configure outside this app.

## Deploy to Vercel (Free Tier)

```bash
# 1. Push to GitHub
git init && git add . && git commit -m "OmniDesk local-first paper desk" && git push -u origin main

# 2. Deploy the static Vite build
vercel --prod
```

The frontend needs no environment variables. The optional API in `api_backup/` is not part of the default deployment; if you deploy it separately, set its Turso and session variables in the Vercel dashboard and never commit them.

## Data provenance

- **Backtests** were produced by the actual Julia MySure engine on cached Binance candles, then exported to `src/data/backtests/*.json`. Fee 0.04%/side, risk 0.5% equity, TP1 50% at 1R, TP2 at 2R, stop-first bar-close exits.
- **All six current datasets are negative** (e.g. BTC 1h: 19 trades, 21.05% win rate, PF 0.29, net −$682.29). The Backtest page says so explicitly. They are lab results, not a deployable edge.
- **Pine sources** are copied verbatim from `scripts/trading/`. BlueAlgo and PhenLabs are third-party reference indicators; MySure SMC is the strategy ported to Julia.
- **Signals** are a curated demo board. `trading/data/notifications.db` was inspected but contained 84 rows without genuine trading signals, so it is not used as signal data.
- **Agents/risk limits** mirror the descriptors and `.env` values of `BNB-OmniPilot` (max order $1,000, 5% drawdown, 20 trades/day, 1% slippage, SIMULATION). The chat is a local rule engine, not the Python orchestrator.
- **Market data** comes from Binance's public REST/WebSocket endpoints. If those are geo-blocked or rate-limited, the app labels the feed as simulated and uses a seeded local tape. Simulated prices are plausible-looking placeholders, not market data.

## Security

- OmniDesk itself contains no exchange credentials and never asks for an API key.
- Never commit `.env` files. `.env` and local SQLite/session artifacts are ignored by git, but any value that was ever tracked should be rotated.
- If you keep source projects with live keys on the same machine, rotate those keys and keep withdrawal permissions disabled. OmniDesk does not read them.
- `OpenScalp` is read-only by design: its `ITradingTerminal` exposes subscriptions and ticket info, not order entry.
- All order routing in OmniDesk is a local simulator.

## Project structure

```
OmniDesk/
  index.html
  vite.config.ts
  vercel.json
  setup-turso-secure.sh
  schema.sql
  src/
    App.tsx                 # hash router + page switch + AuthProvider
    main.tsx
    entry.tsx
    styles.css              # dark terminal design system
    types.ts
    components/             # Shell, charts, modal, badges, toasts…
    pages/                  # Overview, Signals, Scanner, Strategies, StrategyBuilder,
                            # Backtest, BacktestLab, Desk, Market, Agents, Automation, Settings, Auth
    state/                  # AppContext, AuthContext
    lib/
      paper.ts              # order/position/margin/PnL engine
      priceFeed.ts          # Binance REST/WS + simulated fallback
      signalParser.ts       # regex signal parser
      indicators.ts         # SMA/EMA/RSI/ATR/MACD/BB + market read
      storage.ts            # localStorage + backup helpers
      format.ts             # symbols, number/date formatting
      smc.ts                # SMC analysis (FVG, IFVG, OTE, CHoCH, BOS)
      scanner.ts            # multi-symbol scanner
      backtestEngineV2.ts   # Pine/Strategy/Walk-forward/Monte Carlo
      strategyBuilder.ts    # visual strategy graph
      strategyCodeGen.ts    # TypeScript code generation
      tursoApi.ts           # type-safe Turso client
    data/
      backtests/*.json      # real MySure engine output
      pine/*.txt            # 8 Pine v6 sources
      signals.json
      strategies.json
      agents.json
      systems.json
  api/
    auth.ts                 # register/login/logout/me
    lib/auth.ts             # PBKDF2 + JWT
    turso/
      keys.ts               # API keys CRUD
      trades.ts             # trade history
      strategies.ts         # strategy CRUD
```

## Limitations

- This is a research and rehearsal tool, not investment advice or an execution system.
- The demo signal board does not ingest live messages; use the paste modal for new text.
- Backtest results are historical and negative for the current parameter set. Past performance does not imply future returns.
- The Python OmniPilot API and the .NET QUIK bridge are not required at runtime; their status cards are descriptive.

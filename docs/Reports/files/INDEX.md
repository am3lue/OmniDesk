# File inventory

This directory contains one Markdown document per project file (106 files).

| File | Type | Verdict |
|---|---|---|
| [`.env`](.env.md) | `none` | **Critical fail** — committed secrets. |
| [`.env.example`](.env.example.md) | `.example` | **Partial** — safe placeholders, missing warning. |
| [`.gitattributes`](.gitattributes.md) | `none` | **See document** |
| [`.gitignore`](.gitignore.md) | `none` | **Fail** — `.env` is not ignored. |
| [`.vercel/README.txt`](.vercel/README.txt.md) | `.txt` | **See document** |
| [`.vercel/project.json`](.vercel/project.json.md) | `.json` | **See document** |
| [`DEPLOYMENT.md`](DEPLOYMENT.md.md) | `.md` | **Fail** — the deployment steps cannot produce the described login flow with the current code. |
| [`README.md`](README.md.md) | `.md` | **Fail** — useful product narrative, materially false security and sync claims. |
| [`api_backup/auth.ts`](api_backup/auth.ts.md) | `.ts` | **Critical fail** — not deployed and broken against schema. |
| [`api_backup/lib/auth.ts`](api_backup/lib/auth.ts.md) | `.ts` | **Critical fail** — signature check is a tautology. |
| [`api_backup/turso/keys.ts`](api_backup/turso/keys.ts.md) | `.ts` | **Critical fail** — plaintext secrets and withdraw permission. |
| [`api_backup/turso/strategies.ts`](api_backup/turso/strategies.ts.md) | `.ts` | **Fail** — unvalidated and undeployed. |
| [`api_backup/turso/trades.ts`](api_backup/turso/trades.ts.md) | `.ts` | **Fail** — unvalidated and undeployed. |
| [`auth`](auth.md) | `none` | **See document** |
| [`auth-wal`](auth-wal.md) | `none` | **See document** |
| [`index.html`](index.html.md) | `.html` | **Partial** — good SEO, overstated product claims. |
| [`login`](login.md) | `none` | **See document** |
| [`login-wal`](login-wal.md) | `none` | **See document** |
| [`package-lock.json`](package-lock.json.md) | `.json` | **See document** |
| [`package.json`](package.json.md) | `.json` | **Partial** — build works; no quality gates. |
| [`public/favicon-16.png`](public/favicon-16.png.md) | `.png` | **Data/asset** |
| [`public/favicon-32.png`](public/favicon-32.png.md) | `.png` | **Data/asset** |
| [`public/favicon.ico`](public/favicon.ico.md) | `.ico` | **Data/asset** |
| [`public/icon-192.png`](public/icon-192.png.md) | `.png` | **Data/asset** |
| [`public/icon-512.png`](public/icon-512.png.md) | `.png` | **Data/asset** |
| [`public/icon-512.svg`](public/icon-512.svg.md) | `.svg` | **Data/asset** |
| [`public/manifest.json`](public/manifest.json.md) | `.json` | **Partial** — missing screenshot asset. |
| [`public/og-generator.html`](public/og-generator.html.md) | `.html` | **Data/asset** |
| [`public/robots.txt`](public/robots.txt.md) | `.txt` | **Data/asset** |
| [`public/safari-pinned-tab.svg`](public/safari-pinned-tab.svg.md) | `.svg` | **Data/asset** |
| [`public/sitemap.xml`](public/sitemap.xml.md) | `.xml` | **Data/asset** |
| [`public/sw.js`](public/sw.js.md) | `.js` | **Fail** — cache-first for authenticated/API GETs. |
| [`schema.sql`](schema.sql.md) | `.sql` | **Fail** — no constraints/RLS and insert/schema mismatches. |
| [`setup-turso-secure.sh`](setup-turso-secure.sh.md) | `.sh` | **Partial** — better secret handling, still brittle parsing. |
| [`setup-turso.sh`](setup-turso.sh.md) | `.sh` | **Partial** — works, but prints a non-expiring token and pipes curl to bash. |
| [`src/App.tsx`](src/App.tsx.md) | `.tsx` | **Partial** — clean router, no error boundary, eager imports. |
| [`src/components/AreaChart.tsx`](src/components/AreaChart.tsx.md) | `.tsx` | **Partial** — good visual, no accessibility. |
| [`src/components/Badge.tsx`](src/components/Badge.tsx.md) | `.tsx` | **Pass** — simple and consistent. |
| [`src/components/CandleChart.tsx`](src/components/CandleChart.tsx.md) | `.tsx` | **Partial** — performant canvas, no accessibility. |
| [`src/components/Modal.tsx`](src/components/Modal.tsx.md) | `.tsx` | **Partial** — Escape/scroll lock, no focus trap. |
| [`src/components/NotificationCenter.tsx`](src/components/NotificationCenter.tsx.md) | `.tsx` | **Partial** — compiles now; logic issues remain. |
| [`src/components/PageHead.tsx`](src/components/PageHead.tsx.md) | `.tsx` | **Pass** — simple and consistent. |
| [`src/components/Shell.tsx`](src/components/Shell.tsx.md) | `.tsx` | **Partial** — good shell; clock re-render and static badge. |
| [`src/components/Sparkline.tsx`](src/components/Sparkline.tsx.md) | `.tsx` | **See document** |
| [`src/components/Stat.tsx`](src/components/Stat.tsx.md) | `.tsx` | **See document** |
| [`src/components/SymbolIcon.tsx`](src/components/SymbolIcon.tsx.md) | `.tsx` | **See document** |
| [`src/components/ToastStack.tsx`](src/components/ToastStack.tsx.md) | `.tsx` | **Partial** — no `aria-live`. |
| [`src/data/agents.json`](src/data/agents.json.md) | `.json` | **Data/asset** |
| [`src/data/backtests/btcusdt_1h.json`](src/data/backtests/btcusdt_1h.json.md) | `.json` | **Data/asset** |
| [`src/data/backtests/btcusdt_30m.json`](src/data/backtests/btcusdt_30m.json.md) | `.json` | **Data/asset** |
| [`src/data/backtests/btcusdt_4h.json`](src/data/backtests/btcusdt_4h.json.md) | `.json` | **Data/asset** |
| [`src/data/backtests/ethusdt_1h.json`](src/data/backtests/ethusdt_1h.json.md) | `.json` | **Data/asset** |
| [`src/data/backtests/ethusdt_30m.json`](src/data/backtests/ethusdt_30m.json.md) | `.json` | **Data/asset** |
| [`src/data/backtests/ethusdt_4h.json`](src/data/backtests/ethusdt_4h.json.md) | `.json` | **Data/asset** |
| [`src/data/pine/auto-fib-ranges.txt`](src/data/pine/auto-fib-ranges.txt.md) | `.txt` | **Data/asset** |
| [`src/data/pine/auto-fib-signals.txt`](src/data/pine/auto-fib-signals.txt.md) | `.txt` | **Data/asset** |
| [`src/data/pine/auto-fib-webhook.txt`](src/data/pine/auto-fib-webhook.txt.md) | `.txt` | **Data/asset** |
| [`src/data/pine/bluealgo-smc-pro.txt`](src/data/pine/bluealgo-smc-pro.txt.md) | `.txt` | **Data/asset** |
| [`src/data/pine/index.ts`](src/data/pine/index.ts.md) | `.ts` | **Data/asset** |
| [`src/data/pine/lesson5-demo.txt`](src/data/pine/lesson5-demo.txt.md) | `.txt` | **Data/asset** |
| [`src/data/pine/mysure-smc.txt`](src/data/pine/mysure-smc.txt.md) | `.txt` | **Data/asset** |
| [`src/data/pine/phenlabs-mtf-ifvg.txt`](src/data/pine/phenlabs-mtf-ifvg.txt.md) | `.txt` | **Data/asset** |
| [`src/data/pine/sure2-fib.txt`](src/data/pine/sure2-fib.txt.md) | `.txt` | **Data/asset** |
| [`src/data/signals.json`](src/data/signals.json.md) | `.json` | **Data/asset** |
| [`src/data/strategies.json`](src/data/strategies.json.md) | `.json` | **Data/asset** |
| [`src/data/systems.json`](src/data/systems.json.md) | `.json` | **Data/asset** |
| [`src/entry.tsx`](src/entry.tsx.md) | `.tsx` | **Pass** — correct root. |
| [`src/lib/automation.ts`](src/lib/automation.ts.md) | `.ts` | **Partial** — risk sizing is better here than in manual orders; still paper-only. |
| [`src/lib/backtestEngine.ts`](src/lib/backtestEngine.ts.md) | `.ts` | **Fail** — dead duplicate engine. |
| [`src/lib/backtestEngineV2.ts`](src/lib/backtestEngineV2.ts.md) | `.ts` | **Critical fail** — look-ahead, wrong R, fake walk-forward, fake Pine. |
| [`src/lib/format.ts`](src/lib/format.ts.md) | `.ts` | **See document** |
| [`src/lib/indicators.ts`](src/lib/indicators.ts.md) | `.ts` | **See document** |
| [`src/lib/paper.ts`](src/lib/paper.ts.md) | `.ts` | **Fail** — risk settings are decorative; liquidation naive. |
| [`src/lib/priceFeed.ts`](src/lib/priceFeed.ts.md) | `.ts` | **Fail** — “deterministic” claim is false; no resilience. |
| [`src/lib/scanner.ts`](src/lib/scanner.ts.md) | `.ts` | **See document** |
| [`src/lib/signalParser.ts`](src/lib/signalParser.ts.md) | `.ts` | **See document** |
| [`src/lib/smc.ts`](src/lib/smc.ts.md) | `.ts` | **Fail** — look-ahead displacement and unreachable FVG state. |
| [`src/lib/storage.ts`](src/lib/storage.ts.md) | `.ts` | **See document** |
| [`src/lib/strategyBuilder.ts`](src/lib/strategyBuilder.ts.md) | `.ts` | **Partial** — good model, weak validation. |
| [`src/lib/strategyCodeGen.ts`](src/lib/strategyCodeGen.ts.md) | `.ts` | **Fail** — generated code does not run. |
| [`src/lib/tursoApi.ts`](src/lib/tursoApi.ts.md) | `.ts` | **Partial** — clean wrapper for a non-existent backend. |
| [`src/lib/useElementWidth.ts`](src/lib/useElementWidth.ts.md) | `.ts` | **See document** |
| [`src/main.tsx.bak`](src/main.tsx.bak.md) | `.bak` | **Fail** — dead file. |
| [`src/pages/Agents.tsx`](src/pages/Agents.tsx.md) | `.tsx` | **Partial** — honest local preview, descriptive only. |
| [`src/pages/Auth.tsx`](src/pages/Auth.tsx.md) | `.tsx` | **Partial** — polished but unreachable. |
| [`src/pages/Automation.tsx`](src/pages/Automation.tsx.md) | `.tsx` | **Partial** — good controls, aggressive default. |
| [`src/pages/Backtest.tsx`](src/pages/Backtest.tsx.md) | `.tsx` | **Partial** — honest headline, inherited metric issues. |
| [`src/pages/BacktestLab.tsx`](src/pages/BacktestLab.tsx.md) | `.tsx` | **Fail** — misleading statistical labels and broken Pine load. |
| [`src/pages/Desk.tsx`](src/pages/Desk.tsx.md) | `.tsx` | **Fail** — manual risk bypass and destructive actions. |
| [`src/pages/Market.tsx`](src/pages/Market.tsx.md) | `.tsx` | **Partial** — good depth UI, random simulation. |
| [`src/pages/Notifications.tsx`](src/pages/Notifications.tsx.md) | `.tsx` | **Partial** — thin wrapper. |
| [`src/pages/Overview.tsx`](src/pages/Overview.tsx.md) | `.tsx` | **Partial** — good layout, duplicated math. |
| [`src/pages/Scanner.tsx`](src/pages/Scanner.tsx.md) | `.tsx` | **Partial** — clear UI, slow scan, dead notify toggle. |
| [`src/pages/Scanner.tsx.bak`](src/pages/Scanner.tsx.bak.md) | `.bak` | **Fail** — dead file. |
| [`src/pages/Settings.tsx`](src/pages/Settings.tsx.md) | `.tsx` | **Partial** — good backup/reset UX, unvalidated import. |
| [`src/pages/Signals.tsx`](src/pages/Signals.tsx.md) | `.tsx` | **Pass** — good demo board. |
| [`src/pages/Strategies.tsx`](src/pages/Strategies.tsx.md) | `.tsx` | **Pass** — useful source library. |
| [`src/pages/StrategyBuilder.tsx`](src/pages/StrategyBuilder.tsx.md) | `.tsx` | **Partial** — impressive UX, untrustworthy output. |
| [`src/state/AppContext.tsx`](src/state/AppContext.tsx.md) | `.tsx` | **Fail** — god context, unvalidated import, margin mutation. |
| [`src/state/AuthContext.tsx`](src/state/AuthContext.tsx.md) | `.tsx` | **Critical fail** — demo auth is the product auth. |
| [`src/state/NotificationContext.tsx`](src/state/NotificationContext.tsx.md) | `.tsx` | **Fail** — push-only drop, quiet-hours bug, no backend. |
| [`src/styles.css`](src/styles.css.md) | `.css` | **Pass** — consistent design system; mobile tables need work. |
| [`src/types.ts`](src/types.ts.md) | `.ts` | **Partial** — broad types, no runtime validation. |
| [`tsconfig.json`](tsconfig.json.md) | `.json` | **Partial** — strict, but excludes the backend. |
| [`vercel.json`](vercel.json.md) | `.json` | **Fail** — no-op API rewrite, no CSP, no API directory. |
| [`vite.config.ts`](vite.config.ts.md) | `.ts` | **Pass** — reasonable for a demo; bundle size is the main issue. |

> The audit report is [../AUDIT.md](../AUDIT.md). The beginner-friendly version starts at [../baby/index.html](../baby/index.html).
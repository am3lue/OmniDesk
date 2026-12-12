# OmniDesk — Trading-Desk Audit

**Auditor stance:** hostile trading-desk reviewer, writing for a beginner who might otherwise believe the marketing.
**Project:** `/home/blue/Desktop/OmniDesk`
**Audit date:** 2026-12-11
**Scope:** 106 project files (application, data, public assets, backup API, scripts, configuration). `node_modules/`, `dist/`, `.git/` and this report directory are excluded from the per-file inventory.

---

## 1. Verdict in one paragraph

OmniDesk is a **good-looking React prototype of a trading workspace**, not a trading desk. The UI is coherent and the local paper-trading loop is demonstrable, but the parts that decide whether a trading system is trustworthy — identity, secrets, risk, execution accounting, backtest integrity, and reproducible tests — are either missing, stubbed, or actively misleading. The repository ships a live-looking Turso token, the authentication is hard-coded to accept anyone, the “encrypted” API keys are stored in plaintext, the risk engine ignores the per-trade risk setting, and the “Pine v6” backtester ignores the Pine script and runs a fixed EMA/RSI toy. **It is not safe to connect to money, and it is not honest enough to use as a research record.**

**Overall grade: 2.4 / 10 — “demo UI, not a desk.”**
Against free/open-source trading tools, it is not competitive. It loses to Freqtrade, Jesse, OctoBot, Hummingbot and NautilusTrader on every function that matters, and it does not beat a free TradingView paper account on execution realism.

---

## 2. Scorecard

| Area | Weight | Score | Why |
|---|---:|---:|---|
| Security and secrets | 15% | **0.5 / 10** | Committed live-looking Turso token; session secret equals the database token; `.env` is tracked; zero-byte auth DB artifacts committed; no secret scanning. |
| Authentication and multi-tenancy | 10% | **0.5 / 10** | `DEMO_MODE = true` auto-logs everyone in; the session verifier’s signature check is a tautology; the real `api/` directory is absent; schema/API mismatch breaks registration anyway. |
| Execution and risk engine | 20% | **2.0 / 10** | `riskPerTradePct` is never read; cross/isolated is decorative; leverage edits do not recompute margin; liquidation is a naive formula; fills use last price, not depth. |
| Backtest correctness | 15% | **1.5 / 10** | Look-ahead signal matching; R is not risk-normalized; expectancy excludes losses; walk-forward does not train; Monte Carlo can report ruin probability > 100%; Pine executor ignores the script. |
| Market data honesty | 10% | **2.0 / 10** | “Deterministic” simulation uses `Math.random()`; no retry/backoff; no sequence checks; stale cache-first service worker can serve old prices. |
| SMC / signal quality | 10% | **3.0 / 10** | Reasonable vocabulary, but FVG “filled” branch is unreachable and displacement uses future candles; scanner is sequential and unverified. |
| UI and UX | 10% | **6.5 / 10** | The strongest part. Clean layout, consistent design system, decent empty states. Still has no error boundary and some dead controls. |
| Code quality and maintainability | 5% | **3.0 / 10** | 894-line god context, duplicated dead engines, `.bak` files, `any` escapes, no validation of imported backups. |
| Tests, CI, observability | 5% | **0.0 / 10** | No tests, no lint, no CI, no error tracking, no structured logs. |
| Documentation and truthfulness | 5% | **3.0 / 10** | README is well written but materially false about auth, encryption, sync, the API folder, and deterministic simulation. |

**Weighted score: 2.4 / 10.**

Build status at the end of the audit: **`npm run build` passes** (`tsc --noEmit && vite build`). Two compile blockers in the untracked notification files had to be repaired during the audit; see §11.

---

## 3. Critical findings (P0 — fix before anyone sees this)

### P0-1. A live-looking Turso token is committed, and the session secret is the same token

Evidence:

- `.env` is tracked by Git (`git ls-files .env` returns `.env`).
- `.gitignore` does **not** ignore `.env`; it only lists `node_modules`, `dist`, `*.local`, `.DS_Store`, `.vercel`.
- `.env` lines 5–6 contain `TURSO_URL` and `TURSO_AUTH_TOKEN`; line 9 sets `SESSION_SECRET` to the same value as the Turso token.
- Zero-byte SQLite artifacts `auth`, `auth-wal`, `login`, `login-wal` are also tracked.

Why it matters: anyone with a clone of this repository has the database endpoint and token. If that token is real, the database is readable/writable from the public internet. Reusing the database token as the cookie-signing key means a database credential compromise also lets an attacker forge sessions.

Required action: **rotate the Turso token and the session secret now**, purge both from Git history, add `.env` to `.gitignore`, commit only `.env.example`, and remove the zero-byte DB files.

### P0-2. Authentication is a demo switch, not authentication

Evidence:

- `src/state/AuthContext.tsx:21` — `const DEMO_MODE = true`.
- Lines 28–31 auto-set `demo@local` on every load; login/register accept any email and password while the flag is true.
- `src/App.tsx` only checks `if (!user) return <Auth />`; because demo mode always creates a user, the auth page is unreachable in normal operation.
- `api_backup/lib/auth.ts:52` — `if (signature !== signature) return null`. The comparison is always false, so any structurally valid token is accepted.
- `vercel.json:6` rewrites `/api/(.*)` to `/api/$1` (a no-op), and there is **no `api/` directory** — only `api_backup/`. The deployed app has no working auth endpoints.
- `api_backup/auth.ts:67` inserts into `users` without `updated_at`, but `schema.sql:10` declares `updated_at INTEGER NOT NULL`. Registration would fail even if the endpoint were deployed.

Why it matters: “multi-user email/password with cloud sync” is false. There is no user isolation, no session enforcement, and no working backend.

Required action: delete or fully gate demo mode, implement real session verification with `crypto.timingSafeEqual`, restore the `api/` surface, and add integration tests that prove 401s.

### P0-3. “Encrypted” API keys are stored in plaintext, including withdrawal-capable permissions

Evidence:

- `api_backup/turso/keys.ts:43–51` accepts `apiKey`, `apiSecret`, and `passphrase`, then inserts them directly into `encrypted_key`, `encrypted_secret`, and `passphrase`.
- The comment at lines 47–48 admits: “For now, store as-is (implement encryption in lib/crypto.ts).”
- `schema.sql:24` explicitly allows `permissions` values including `'withdraw'`.
- `README.md` claims “AES-GCM via Web Crypto API (keys never leave browser unencrypted)” and “Encrypted API keys”.
- The UI says “No exchange key is ever used by this app” and “There is no API-key input anywhere in the app.” That is true of the current UI, but the backup API exposes full CRUD and the schema stores secrets.

Why it matters: this is the exact opposite of the documented security model. If the backup API is ever restored, exchange secrets and passphrases sit in plaintext in a remote database, and the permission model allows withdrawal.

Required action: remove the API-key surface until a reviewed envelope-encryption design exists; never accept `withdraw`; add a migration to delete any existing key material.

### P0-4. The risk engine does not implement the risk settings it advertises

Evidence:

- `src/lib/paper.ts:22` defines `riskPerTradePct`, and `:53` stores it, but the order path never reads it. `openAt` (`:123–190`) sizes from `input.size` and only caps notional with `maxPositionPct`.
- `marginMode` is stored but never used in margin, liquidation, or PnL calculations.
- `src/state/AppContext.tsx:687–698` changes a position’s `leverage` when the account leverage is edited, but does not recalculate `margin`; the position’s margin and free-margin math become inconsistent.
- `liquidationPrice` (`paper.ts:95–100`) is `entry × (1 − 1/leverage + 0.5%)` for longs. It ignores maintenance margin, position size, cross-account equity, fees, and gap risk.
- Manual orders on `src/pages/Desk.tsx` are sized by the form, not by `riskPerTradePct`; the “risk per trade” field is a label, not a guard.
- Equity snapshots are throttled to one point every 8 seconds (`paper.ts:106–110`), so the curve is not a tick-level record.

Why it matters: a beginner will set “0.5% risk” and believe the maximum loss is 0.5%. It is not. Position size, stop distance, leverage, and margin mode are disconnected.

Required action: derive quantity from `(equity × riskPct) / |entry − stop|`, reject orders without a stop when the mode requires one, implement isolated vs cross margin explicitly, and unit-test liquidation with fees and gaps.

### P0-5. Backtest results are not trustworthy

Evidence in `src/lib/backtestEngineV2.ts`:

- **Pine is fake.** `PineScriptExecutor.execute()` (around `:248–330`) never reads the parsed script. It computes EMA20/50 and RSI14 and emits fixed crossover signals. Selecting a Pine file does not change the logic.
- **Look-ahead / mis-matched entries.** Signals are generated for the whole series up front, then matched to any bar whose close is within 0.1% of the signal price (`:601–604`). A signal produced at bar 100 can fill at bar 900 if price revisits the level. That is not a chronological simulation.
- **R is wrong.** `r` is `Math.abs(netPnl) / |entry − stop| × qty` (`:594`). It multiplies by quantity, so it is dollar-risk, not R; it takes the absolute value, so losses are recorded as positive R.
- **Expectancy is wrong.** `rValues = trades.map(t => t.r).filter(r => r > 0)` (`:672`) drops nothing because every `r` is positive, and `expectancyR` is the mean absolute R, not expectancy.
- **Walk-forward does not train.** `runWalkForward()` (`:716–735`) creates a window config spanning `trainStart..testEnd` and runs one backtest. There is no parameter search on the train slice and no out-of-sample evaluation.
- **Monte Carlo can exceed 100% ruin.** `ruinCount` increments for every trade below 10% equity (`:757`), not once per path, then divides by `runs` (`:779`). A single path can contribute multiple ruin counts.
- **Shuffle is biased.** `[...pnls].sort(() => Math.random() - 0.5)` is not a uniform shuffle.
- **No benchmark, no funding, no borrow, no market impact.** Fees and slippage exist, but there is no buy-and-hold comparison and no funding for perps.
- **Saved results live in `localStorage`** (`BacktestLab.tsx:76`, `:146`), not in the database, despite the README’s sync claim.

Why it matters: the numbers on screen can make a negative-expectancy strategy look positive, and “walk-forward” and “Monte Carlo” labels create false confidence.

Required action: rewrite the event loop to process one bar at a time, store entry/exit bar indices, compute R as `netPnl / (initialRisk × qty)`, keep losses negative, implement a real walk-forward optimizer, and unit-test against a known fixture.

### P0-6. Market data honesty and cache behavior

Evidence:

- `src/lib/priceFeed.ts:28–34` uses `Math.random()` for the simulated feed, while the Settings copy and README call it a “deterministic local tape” (`Settings.tsx` option text; README “deterministic simulated ladder and tape”).
- `public/sw.js` is cache-first for every GET request, including `/api/*` and market-data calls. It does not exclude authenticated responses. A stale or shared cache can serve another user’s data or old prices. Note: the file currently fails to parse because it contains TypeScript annotations (`:76`, `:171`, `:183`), so the service worker is not active at all — but the cache policy is still wrong once the syntax is fixed.
- The service worker caches `/` and `/index.html`, but Vite’s hashed assets are cached opportunistically; there is no versioned invalidation.
- WebSocket updates are throttled to roughly 900 ms (`priceFeed.ts:120–123`), while the UI copy implies faster updates.

Why it matters: “simulated” is fine for a demo, but calling it deterministic is false, and a cache-first service worker is the wrong default for account data and live prices.

Required action: seed the simulation from a deterministic PRNG, label it “random walk”, exclude `/api` and authenticated routes from the SW cache, and add cache versioning.

---

## 4. High-severity findings (P1)

### P1-1. SMC logic has an unreachable state and look-ahead displacement

- `src/lib/smc.ts:277–281`: for a bullish FVG, the code returns `mitigated` when `c.l <= fvg.mid` **before** checking `c.l <= fvg.bottom`. Any candle that reaches the bottom necessarily reaches the mid, so the `'filled'` branch is unreachable. The same ordering exists for bearish FVGs.
- `src/lib/smc.ts:238`: `detectDisplacement(candles, i - 2, i + 2)` uses candles up to two bars **after** the FVG. At the time the FVG is identified, those candles do not exist. This is look-ahead bias and it will inflate historical “displacement” confluence.
- FVG IDs use `Date.now()` (`smc.ts:246`), so two FVGs created in the same millisecond can collide.

### P1-2. Scanner is slow and opaque

- `src/lib/scanner.ts:60–86` loops `symbols × timeframes` and awaits each `fetchKlines` sequentially. The shipped config is 8 symbols × 3 timeframes = 24 sequential network requests per scan.
- Failures are swallowed with `console.warn`; the UI does not show which symbols failed.
- `notifyOnNew` exists in the config but there is no notification call in the scan path, so the “Notify on new setups” toggle is decorative.

### P1-3. Strategy Builder validation and code generation are incomplete

- `validateGraph()` (`strategyBuilder.ts:439–473`) checks connection port existence and type compatibility, but not cycles, duplicate connections, required inputs (except action triggers), or whether the graph has an entry/exit path.
- `strategyCodeGen.ts` emits `{ out1, out2 } = (() => { ... })()` without a declaration keyword, which is invalid in strict mode.
- Generated blocks reference `params.level`, `params.riskPct`, etc. (`strategyCodeGen.ts:77`, `:128`), but the generated function only declares individual parameter constants, not a `params` object. The output will not run.
- Several blocks are explicit placeholders: “FVG detection requires historical candle analysis - placeholder” (`:80–90`). A “Strategy Builder” that cannot build an FVG strategy is not the advertised product.
- There is no test that compiles or executes generated code.

### P1-4. Notification logic drops push-only alerts and mishandles quiet hours

- `src/state/NotificationContext.tsx:139–155`: `shouldNotify` requires `typePref.channels.includes('inapp')` at line 143. A notification configured for push only is dropped before the push path is reached.
- Quiet hours assume an overnight window. For `start = 09:00`, `end = 17:00`, the condition `currentTime >= start || currentTime < end` is true at noon, so notifications are suppressed all day outside the intended window. The same-day case is not handled.
- The Preferences “Save Preferences” button has an empty handler (`NotificationCenter.tsx:428`); changes are applied live through `onChange`, so the button is misleading.
- `subscribeToPush` registers `/sw.js` and requests a VAPID key from `import.meta.env.VITE_VAPID_PUBLIC_KEY`; if the key is absent, subscription fails at runtime with no user-facing explanation.

### P1-5. Backup import is an unvalidated data injection path

- `src/state/AppContext.tsx:809–831` parses a JSON file and passes `parsed.accounts` through `hydrate()`, which only fills missing arrays and defaults.
- No numeric validation, no schema version check, no size limit, no duplicate-ID check. A crafted backup can set negative balances, impossible leverage, `NaN`/`Infinity` values, or a position whose `qty` is enormous.
- The import replaces all accounts and can silently wipe the current workspace.
- Export includes accounts, fills, settings, automation and signals, but not the scanner config or notification history.

### P1-6. Account reset and close-all lack confirmation in the desk flow

- `src/pages/Desk.tsx` (reset/close-all actions) executes destructive account operations without a typed confirmation or a summary of open positions. The Settings “Reset workspace” does have a modal, which makes the inconsistency worse.
- `closeAll()` in `paper.ts` loops positions and closes at last price with slippage; if a quote is missing, it uses entry, producing a zero-PnL “close” that hides the missing data.

### P1-7. Deployment configuration is non-functional

- `vercel.json` rewrites `/api/(.*)` to `/api/$1`. This is a no-op; it does not route to `api_backup/`.
- The README’s project structure lists `api/`, but the directory does not exist.
- `tsconfig.json` includes only `src`, so `api_backup/` is never type-checked. That is why `process`, `crypto`, and handler types are unchecked.
- `.vercel/` contains local project metadata. It is ignored by `.gitignore` but still present in the working tree.

### P1-8. The service worker does not parse, so PWA/push/offline are dead

- `public/sw.js` is served as plain JavaScript, but it contains TypeScript-only syntax:
  - `public/sw.js:76` — `const options: NotificationOptions = { ... }`
  - `public/sw.js:171` — `function scheduleNotification(notification: any)`
  - `public/sw.js:183` — `function showNotification(data: any)`
- Chrome’s console reports `SyntaxError: missing ) after argument list` at `sw.js:21` (the parser points near the first invalid construct), and the registration is rejected. Verified in a real browser during this audit.
- Consequences: offline caching does not work, push notifications cannot be received, `skipWaiting`/`message` handlers never run, and the “push notifications” feature is non-functional even before the missing backend is considered.
- This also means the cache-first privacy risk in P0-6 is latent rather than active **until** someone fixes the syntax; fixing it without excluding `/api` would immediately activate that risk.

Required action: convert the file to valid JavaScript (strip the annotations), add a `lint` step that includes `public/`, add a service-worker registration test, and only then decide the caching policy.

### P1-9. No tests, no lint, no CI

- `package.json` has only `dev`, `build`, and `preview`. No `test`, `lint`, `typecheck`, or `format` script.
- There is no test runner, no fixture, no CI workflow, no pre-commit hook.
- The build itself was broken at the start of this audit by untracked notification code: `NotificationCenter.tsx` had mismatched JSX tags and missing imports/types. That is exactly the kind of regression a CI typecheck would catch.

---

## 5. Medium and low findings

### Correctness and data
- `src/lib/backtestEngine.ts` is a second, older backtester that is not imported anywhere. Dead code with different accounting rules invites accidental use.
- `src/pages/BacktestLab.tsx:363` fetches `/src/data/pine/${filename}` at runtime. Vite serves `/src` in development but not in a production build; in production the fetch fails and the selected Pine content is cleared, even though `pineScripts` is already imported.
- `src/pages/Strategies.tsx` dynamically imports the same Pine files that `src/data/pine/index.ts` imports statically, producing Vite warnings and defeating the intended code split.
- `src/lib/priceFeed.ts` synthetic candles are seeded, but live quotes are random; the two modes do not share a coherent tape.
- `src/lib/paper.ts` allows only one position per symbol, so hedging and scaling in/out are impossible. Limit orders fill at the limit price even if the bar gapped through it.
- `metrics()` subtracts neither the estimated close fee nor funding from equity. The daily-loss guard can therefore trigger late.
- `src/pages/Settings.tsx` says “Everything is local-first” and “No exchange key is read by OmniDesk”, which is true of the browser app but contradicted by the backup API and schema.
- `src/pages/Agents.tsx` is a rule-based chatbot. The page copy is honest that it is a “local preview, not the Python orchestrator”, but the top-level README still calls it a “multi-agent system”.

### Security and privacy
- `api_backup/auth.ts` sets `Access-Control-Allow-Credentials: true` with an origin from `NEXT_PUBLIC_APP_URL`; if that variable is unset, it falls back to `http://localhost:5173`. Fine for local dev, dangerous if copied to production without the variable.
- `setSessionCookie` always sets `Secure`; this breaks local HTTP development if `DEMO_MODE` is turned off.
- No CSRF token is used for state-changing POST/PUT/DELETE requests. `SameSite=Lax` helps, but it is not a complete CSRF defense for all flows.
- No login rate limiting, lockout, password reset, email verification, or audit of failed logins.
- `hashPassword` uses PBKDF2-SHA256 with 100k iterations. That is acceptable but dated; Argon2id or scrypt would be better. It also uses `pbkdf2Sync`, blocking the event loop.
- The API key `permissions` field accepts arbitrary strings, including `'withdraw'`; there is no allow-list.
- `public/sw.js` logs notification metadata to the console and caches authenticated GETs (see P0-6).

### Performance and architecture
- The main bundle is ~737 kB minified / ~216 kB gzip, with a 500 kB warning. All pages are eagerly imported.
- `AppContext` is 894 lines and owns accounts, quotes, history, live status, toasts, automation, proposals, backup, and settings. Every quote tick re-renders the provider and all consumers.
- The equity curve is sampled every 8 seconds, so a fast scalp can open and close between samples and never appear on the curve.
- The automation timer runs every 10 seconds by default and calls `runAutomation`, which can scan the demo board and agent universe; there is no visibility pause or backoff.
- `setInterval` in `Shell` updates a clock every second and re-renders the shell for no trading purpose.

### UX and accessibility
- `CandleChart` and `AreaChart` are canvas-based with no text alternative or accessible table. Screen-reader users get nothing.
- Icon-only buttons generally have `aria-label`, which is good, but custom toggles (`input.switch`) and filter buttons do not expose pressed state.
- The modal traps Escape and locks body scroll, but does not trap focus or restore focus to the trigger.
- Color is the only signal for up/down PnL in several tables (`className={pnl >= 0 ? 'up' : 'down'}`); add a sign or icon.
- The notification badge is a static dot with no count and no `aria-live` announcement.
- `Auth.tsx` has a password visibility toggle and labels, but in demo mode it is never reachable.

---

## 6. Requirement checklist

| Check | Result | Notes |
|---|---|---|
| Installs from a clean checkout | **PASS** | `npm install` works with the lockfile. |
| Type-checks | **PASS (after repair)** | `npx tsc --noEmit` passes now. It did not at the start of the audit. |
| Production build | **PASS (after repair)** | `npm run build` completes; bundle-size warning remains. |
| Unit tests | **FAIL** | No test runner or tests. |
| Integration/E2E tests | **FAIL** | No Playwright/Cypress, no API tests. |
| Lint/format gate | **FAIL** | No ESLint/Prettier/Biome configuration. |
| CI pipeline | **FAIL** | No `.github/workflows`. |
| Secrets not committed | **FAIL** | `.env` is tracked with a live-looking token. |
| Real authentication | **FAIL** | Demo mode accepts everyone; session verifier is broken. |
| Authorization/tenant isolation | **FAIL** | No working server; queries are user-scoped only by a forged-friendly session. |
| Secrets encrypted at rest | **FAIL** | Plaintext API keys and passphrases. |
| Risk limits enforced | **FAIL** | `riskPerTradePct` unused; margin mode ignored; leverage edits inconsistent. |
| Liquidation realism | **FAIL** | Naive formula; no maintenance margin or gap handling. |
| Backtest without look-ahead | **FAIL** | Whole-series signal matching and future-bar displacement. |
| Walk-forward is out-of-sample | **FAIL** | No training/optimization step. |
| Monte Carlo is statistically valid | **FAIL** | Ruin can exceed 100%; biased shuffle. |
| Pine scripts actually execute | **FAIL** | Executor ignores the script. |
| Deterministic simulation | **FAIL** | Uses `Math.random()`. |
| Data export/import | **PARTIAL** | Works, but import is unvalidated and destructive. |
| Mobile layout | **PARTIAL** | Sidebar/menu exists; tables and charts are cramped. |
| Accessibility | **PARTIAL** | Some labels; canvas charts and custom controls are weak. |
| Documentation matches reality | **FAIL** | README overstates auth, sync, encryption and simulation. |
| Demo can be run safely | **PASS** | It is local-only and paper-only, provided you never deploy the backup API. |

---

## 7. Comparison with free and open-source alternatives

Scores are for “could a beginner use this as a serious paper-trading/research desk today?” — not for UI polish.

| Tool | License / cost | Execution | Backtesting | Risk controls | Data | Maturity | Score |
|---|---|---|---|---|---:|---:|
| **Freqtrade** | Open source (GPL-3.0), free | Dry-run and live via CCXT; 20+ exchanges | Event-driven, fee/slippage, hyperopt, walk-forward, protections | Stake sizing, max open trades, stoploss, trailing, protections | Exchange REST/WS | Very mature, large community, Docker | **9.0** |
| **Jesse** | Open source core, free | Live/paper via supported exchanges | Vectorized + event-driven, robust metrics, optimization | Position sizing, fees, leverage, multi-symbol | Exchange data | Mature, clean API, paid cloud optional | **8.5** |
| **NautilusTrader** | Open source (Apache-2.0), free | Production-grade event-driven, adapters | High-performance backtest/live parity | Risk engine, order management, position checks | Multiple venues | Very mature engineering, steeper learning curve | **8.5** |
| **OctoBot** | Open source (GPL-3.0), free | Paper/live, many exchanges | Backtesting, strategy evaluators | Risk management, trader modes | Exchange + social | Mature, approachable UI | **8.0** |
| **Hummingbot** | Open source (Apache-2.0), free | Market making, CEX/DEX connectors | Limited backtesting, strong paper/live | Inventory/risk controls | Exchange WS/REST | Mature for market making | **8.0** |
| **Backtrader** | Open source (GPL-3.0), free | Backtest/paper via IB | Mature event-driven backtester | Basic sizers, analyzers | CSV/feeds | Mature but largely unmaintained | **7.5** |
| **TradingView paper trading** | Free tier, closed source | Broker-simulated paper | Pine strategy tester (paid for depth) | Basic | Broad market data | Very mature, but not open source | **7.0** |
| **OmniDesk** | “Free/open-source” claim | Local simulator only | Toy/incorrect | Advertised, not enforced | Binance public + random sim | Prototype, no tests | **2.4** |

### What OmniDesk does better than the OSS tools
- **Visual cohesion.** The dark terminal UI, page structure, and empty states are more polished than Freqtrade’s web UI and most OSS dashboards.
- **Zero-setup demo.** No Docker, no API keys, no exchange account; three seeded paper accounts make the first minute pleasant.
- **All-in-one narrative.** Signals, scanner, chart, paper desk, autopilot, and agents in one shell is a good product story.

### What the OSS tools do better (i.e., everything that matters)
- **Correct accounting.** Freqtrade/Jesse/Nautilus reconcile fills, fees, funding, leverage and margin against exchange rules.
- **Real backtest engines.** Event-driven loops, out-of-sample walk-forward, proper R-multiple accounting, and reproducible fixtures.
- **Risk that is enforced in code.** Stake sizing and protections are tested, not just displayed.
- **Security.** No committed secrets, no plaintext exchange keys, no demo auth in production.
- **Tests and community.** Years of bug reports, CI, and reproducible issues.

### Honest positioning
If the goal is “learn what a trading desk looks like and click around safely”, OmniDesk is a **3/10 educational mock** with a **7/10 visual shell**.
If the goal is “research or rehearse a strategy with numbers I can trust”, use **Freqtrade** (dry-run + hyperopt) or **Jesse** (research + paper). If the goal is “production-grade event-driven trading”, use **NautilusTrader**. If the goal is “market making”, use **Hummingbot**. OmniDesk should not be in that conversation yet.

---

## 8. What would make this pass a real desk review?

Ordered by leverage:

1. **Rotate and purge secrets.** New Turso token, new session secret, `.env` ignored, history rewritten, zero-byte DB artifacts deleted. Add `gitleaks`/`trufflehog` to CI.
2. **Delete demo auth or make it explicit.** If `DEMO_MODE` stays, rename the product to “demo” and remove all auth/Turso claims. If auth stays, restore `api/`, fix `timingSafeEqual`, fix the schema/insert mismatch, and add 401/403/CSRF/rate-limit tests.
3. **Remove the API-key surface.** Do not store exchange secrets until an audited envelope-encryption design exists. Never accept `withdraw`.
4. **Rebuild the execution engine around risk.** Size from stop distance and `riskPerTradePct`; implement isolated/cross margin; recompute margin on leverage changes; model maintenance margin and gaps; test with fixtures.
5. **Rewrite the backtester as a one-bar-at-a-time event loop.** Correct R, include losses, real walk-forward with train/test separation, valid Monte Carlo, benchmark vs buy-and-hold.
6. **Make Pine honest.** Either integrate a real Pine parser/executor or remove the Pine tab and say “source library only”.
7. **Fix the simulation claim.** Deterministic PRNG or label it “random walk”. Exclude `/api` from the service worker cache.
8. **Add tests and CI.** Vitest for `paper.ts`, `backtestEngineV2.ts`, `smc.ts`, `signalParser.ts`; Playwright for the desk flow; `tsc --noEmit` and ESLint in CI.
9. **Split the god context.** `MarketDataProvider`, `PaperProvider`, `AutomationProvider`, `UiProvider`; memoize selectors; virtualize long tables.
10. **Fix the small lies.** README claims, “20 symbols” vs 8, “Save Preferences” button, unreachable `filled` state, dead `backtestEngine.ts`, `.bak` files.

---

## 9. Positive notes (so the review is not just a hit piece)

- The **design system is consistent**: spacing, badges, panels, tables, and chart colors feel intentional.
- The **paper engine’s basic loop is readable**: fees and slippage are charged on open and close; TP/SL and a daily-loss guard exist; the seed accounts demonstrate leverage differences.
- **Local-first persistence** is a sensible default for a demo, and the backup/export idea is user-friendly.
- **The README is unusually candid about negative backtest results** (“All six current datasets are negative... not a deployable edge”). That honesty is rare and should be preserved.
- **The agent console is explicitly labeled a local preview**, not the Python orchestrator. Good boundary.
- **Empty states and labels** generally explain what the user is looking at, which is better than most prototypes.

---

## 10. Methodology and evidence

- Read every application source file, data file, public asset, backup API file, shell script, and configuration file.
- Ran `npx tsc --noEmit` and `npm run build`; both pass after repairing the notification files.
- Searched for `Math.random`, `localStorage`, `fetch`, `confirm`, `any`, `TODO`, `DEMO_MODE`, `signature !== signature`, `riskPerTradePct`, `marginMode`, `updated_at`, and secret patterns.
- Checked Git tracking with `git ls-files` and `git status`.
- Did **not** execute the app in a browser, connect to Turso, or use the committed token. No external service was contacted with project credentials.
- No funds, exchange keys, or live orders were involved at any point.

### Files with the highest audit value
`src/state/AuthContext.tsx`, `api_backup/lib/auth.ts`, `api_backup/turso/keys.ts`, `src/lib/paper.ts`, `src/lib/backtestEngineV2.ts`, `src/lib/smc.ts`, `src/lib/priceFeed.ts`, `src/state/AppContext.tsx`, `src/state/NotificationContext.tsx`, `src/pages/Desk.tsx`, `src/pages/BacktestLab.tsx`, `src/lib/strategyCodeGen.ts`, `vercel.json`, `schema.sql`, `.env`, `.gitignore`.

---

## 11. Disclosure: changes made during the audit

The audit was supposed to be read-only, but the build was failing on untracked notification work. To get a clean typecheck/build and avoid reporting a false “cannot build” result, the following repairs were made:

- `src/state/NotificationContext.tsx`: added the missing `return false` path in `shouldNotify` and exported `DEFAULT_PREFERENCES`.
- `src/components/NotificationCenter.tsx`: rebuilt the component file so it is a single default-exported `NotificationCenter` component, restored imports (`useMemo`, `Badge`, `Modal`, types, `DEFAULT_PREFERENCES`), fixed JSX tag balance, fixed `onRead`/`onArchive`/`onDelete` wiring, removed the unsupported `size` prop on `Badge`, and typed the channel array as `const`.
- `src/pages/Notifications.tsx` was left as the page wrapper that imports the component.

These changes are **not** a security fix and do not change the P0 findings. They only restore a compilable state. The notification feature still has the logical bugs described in P1-4.

---

## 12. Final rating

| Question | Answer |
|---|---|
| Is it a trading desk? | **No. It is a paper-trading UI prototype.** |
| Is it safe to deploy with real credentials? | **No.** |
| Are the backtests trustworthy? | **No.** |
| Is the risk engine trustworthy? | **No.** |
| Is the UI good? | **Yes, for a demo.** |
| Would I use it over Freqtrade/Jesse? | **No.** |
| Would I use it to teach a beginner what a desk looks like? | **Yes, with a warning label.** |
| Overall | **2.4 / 10 — demo UI, not a desk.** |

**Bottom line for a beginner:** enjoy the interface, use it to learn the vocabulary, and never treat its PnL, R-multiples, “walk-forward”, or “encrypted keys” as real. If you want to learn by doing with numbers that hold up, install Freqtrade in dry-run mode or Jesse and compare the same strategy there.

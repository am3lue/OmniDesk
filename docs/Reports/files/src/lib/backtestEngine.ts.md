# `src/lib/backtestEngine.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/backtestEngine.ts` |
| Type | `.ts` |
| Size | 11,183 bytes |
| Lines | 355 |
| Verdict | **Fail** — dead duplicate engine. |

## Purpose

An older backtest engine. It is not imported by the current pages and duplicates concepts from `backtestEngineV2.ts`.

## Exports / entry points

`runBacktest`, `runWalkForward`, `optimizeParameters`, `monteCarloSimulation`, `BacktestConfig`, `BacktestResult`, `WalkForwardWindow`

## Key imports

- `{ Candle, BacktestTrade, BacktestSummary }` from `../types`
- `{ analyzeSymbol, type Setup, type MarketAnalysis }` from `./smc`
- `{ fetchKlines }` from `./priceFeed`

## Audit notes

- Dead code: not imported anywhere.
- Duplicates accounting logic from V2 with different assumptions, which is a maintenance hazard.
- Either delete it or clearly mark it as legacy.

## Static signals

`Math.random()` uses: **1** · `any` annotations: **1**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

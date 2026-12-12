# `src/lib/backtestEngineV2.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/backtestEngineV2.ts` |
| Type | `.ts` |
| Size | 25,935 bytes |
| Lines | 781 |
| Verdict | **Critical fail** — look-ahead, wrong R, fake walk-forward, fake Pine. |

## Purpose

The current backtest engine: candle fetching, built-in strategies, a Pine-like executor, a strategy-graph executor, trade accounting, walk-forward windows and Monte Carlo simulation.

## Exports / entry points

`PineScriptExecutor`, `StrategyGraphExecutor`, `BacktestConfig`, `BacktestResult`, `WalkForwardWindow`, `Signal`

## Key imports

- `{ Candle, BacktestTrade, BacktestSummary }` from `../types`
- `{ analyzeSymbol, type Setup, type MarketAnalysis }` from `./smc`
- `{ fetchKlines }` from `./priceFeed`
- `{ BLOCK_LIBRARY, type StrategyGraph, type BlockConnection, validateGraph }` from `./strategyBuilder`

## Audit notes

- Pine executor ignores the parsed script and runs a fixed EMA/RSI strategy.
- Signals are generated upfront and matched to any bar within 0.1% of the signal price — look-ahead/mis-matched fills.
- R multiplies by quantity and takes absolute value; losses become positive R.
- `expectancyR` filters `r > 0`, so it is not expectancy.
- Walk-forward has no training/optimization step.
- Monte Carlo increments ruin per trade and can exceed 100%; shuffle is biased.
- Fees and slippage are present, which is good, but no funding/benchmark.

## Static signals

`any` annotations: **7**

## Beginner explanation

This is the “time machine” that replays old prices. Right now the time machine peeks at answers it should not see, so its report card cannot be trusted.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

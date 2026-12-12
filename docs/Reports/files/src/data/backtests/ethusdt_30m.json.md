# `src/data/backtests/ethusdt_30m.json`

> Part of the OmniDesk audit. See [AUDIT.md](../../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/data/backtests/ethusdt_30m.json` |
| Type | `.json` |
| Size | 19,308 bytes |
| Lines | 1 |
| Verdict | **Data** — static fixture; verify provenance before trusting it. |

## Purpose

A static MySure backtest dataset (candles, trades, equity curve and summary) used by the Backtest page.

## Dataset summary

Top-level keys: `from, candles, equity, interval, summary, bars, symbol, to, trades`. `trades`: 22 records. `summary`: object with `retPct, shortPnl, trades, losses, net, worstR, longPnl, finalEquity`.

## Dataset summary

Top-level keys: `from, candles, equity, interval, summary, bars, symbol, to, trades`. `trades`: 22 records. `summary`: object with `retPct, shortPnl, trades, losses, net, worstR, longPnl, finalEquity`.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../../AUDIT.md)
- [Baby-mode topic pages](../../../../baby/index.html)
- [File inventory](../../../INDEX.md)

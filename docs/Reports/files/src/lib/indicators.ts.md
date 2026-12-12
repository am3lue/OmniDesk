# `src/lib/indicators.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/indicators.ts` |
| Type | `.ts` |
| Size | 4,490 bytes |
| Lines | 144 |
| Verdict | **Partial** — see notes. |

## Purpose

Technical indicators (SMA, EMA, RSI, ATR, MACD, Bollinger) and a `readMarket` summary with trend, score and a suggested plan.

## Exports / entry points

`sma`, `ema`, `rsi`, `atr`, `macd`, `bollinger`, `readMarket`, `MarketRead`

## Key imports

- `{ Candle }` from `../types`

## Audit notes

- Indicators are straightforward and readable.
- `rsi` uses a simple average of the last period, not Wilder smoothing.
- `readMarket` is a heuristic score, not a validated model; the “plan” is generic.
- No handling of NaN/zero prices in some paths.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

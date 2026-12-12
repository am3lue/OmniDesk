# `src/lib/priceFeed.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/priceFeed.ts` |
| Type | `.ts` |
| Size | 6,635 bytes |
| Lines | 232 |
| Verdict | **Fail** — “deterministic” claim is false; no resilience. |

## Purpose

Market data: Binance REST tickers, Binance WebSocket streams, synthetic candles, simulated ticks, simulated depth and simulated tape trades.

## Exports / entry points

`isSimulated`, `simTick`, `simQuotes`, `fetchQuotes`, `subscribeQuotes`, `fetchKlines`, `simulatedDepth`, `simulatedTrade`, `DepthLevel`

## Key imports

- `{ Candle, Quote, DataSource }` from `../types`
- `{ SYMBOLS, seeded }` from `./format`

## Audit notes

- “Simulated” ticks use `Math.random()`; the deterministic claim is false.
- Synthetic candles use a seeded PRNG, so the two simulation modes disagree.
- No retry/backoff, no rate-limit handling, no WebSocket sequence validation.
- WebSocket emissions are throttled to ~900 ms.
- `simulatedDepth` and `simulatedTrade` are random and not tied to the quote state.

## Static signals

`Math.random()` uses: **8** · `fetch(` calls: **2**

## Beginner explanation

This file fetches real public prices from Binance when it can, and makes up prices when it cannot. The made-up prices are random, even though the label says “deterministic”.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

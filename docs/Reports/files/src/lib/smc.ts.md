# `src/lib/smc.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/smc.ts` |
| Type | `.ts` |
| Size | 21,159 bytes |
| Lines | 656 |
| Verdict | **Fail** — look-ahead displacement and unreachable FVG state. |

## Purpose

The Smart Money Concepts engine: swing points, BOS/CHoCH, order blocks, fair value gaps, IFVGs, liquidity, premium/discount, OTE and setup construction.

## Exports / entry points

`analyzeMarketStructure`, `detectFVGs`, `updateFVGStatus`, `detectIFVGs`, `calculateOTEs`, `calculatePremiumDiscount`, `detectLiquidity`, `SwingPoint`, `MarketStructure`, `FVG`, `IFVG`, `OTEZone`, `PremiumDiscount`, `LiquidityLevel`, `Setup`, `MarketAnalysis`

## Key imports

- `{ Candle }` from `../types`

## Audit notes

- FVG `filled` branch is unreachable because the `mid` check precedes the `bottom`/`top` check.
- Displacement uses `i - 2 .. i + 2`, i.e., future candles; look-ahead bias.
- FVG IDs use `Date.now()`, which can collide.
- No repaint/confirmation policy; a setup can appear and disappear as candles form.
- Good vocabulary coverage: BOS, CHoCH, OB, FVG, IFVG, liquidity, premium/discount, OTE.

## Beginner explanation

This file tries to find “smart money” patterns in candles, like gaps and structure breaks. Some of its checks accidentally look at candles that have not happened yet.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

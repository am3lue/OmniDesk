# `src/lib/paper.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/paper.ts` |
| Type | `.ts` |
| Size | 12,928 bytes |
| Lines | 401 |
| Verdict | **Fail** — risk settings are decorative; liquidation naive. |

## Purpose

The paper-trading engine: account creation, order placement, limit execution, position opening/closing, fees, slippage, margin, PnL, liquidation and equity metrics.

## Exports / entry points

`newAccount`, `priceOf`, `metrics`, `liquidationPrice`, `placeOrder`, `cancelOrder`, `closePosition`, `closeAll`, `advanceAccount`, `suggestedQty`, `estimate`, `AccountInput`, `OrderInput`, `CloseReason`

## Key imports

- `{ clamp, dayKey, directionOf, uid }` from `./format`

## Audit notes

- `riskPerTradePct` is stored but never used to size orders.
- `marginMode` is stored but never read by margin/liquidation math.
- Liquidation is `entry × (1 − 1/leverage + 0.5%)`; no maintenance margin, funding or gap handling.
- Limit fills use the limit price even if the bar gapped through it.
- Only one position per symbol; no hedging or scaling.
- Equity snapshots are throttled to 8 seconds.
- Fees and slippage are charged on open and close, which is a positive.
- The daily-loss guard exists but uses equity that ignores close fees/funding.

## Beginner explanation

Think of this file as the cash register and the rulebook for the pretend trading desk. It opens and closes pretend trades, charges pretend fees, and tracks the pretend money.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

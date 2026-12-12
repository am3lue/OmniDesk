# `src/pages/Desk.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/Desk.tsx` |
| Type | `.tsx` |
| Size | 32,868 bytes |
| Lines | 758 |
| Verdict | **Fail** — manual risk bypass and destructive actions. |

## Purpose

The paper-trading desk: account creation, account editing, market/limit orders, TP/SL, positions, orders, fills, equity and account reset.

## Exports / entry points

`Desk`, `function`

## Key imports

- `{ useEffect, useMemo, useState }` from `react`
- `PageHead` from `../components/PageHead`
- `Badge, { sideTone }` from `../components/Badge`
- `Modal` from `../components/Modal`
- `CandleChart, { type ChartMarker }` from `../components/CandleChart`
- `AreaChart` from `../components/AreaChart`

## Audit notes

- Manual order sizing ignores `riskPerTradePct`; the form size is the source of truth.
- Account reset/close-all lack the confirmation modal used elsewhere.
- Editing leverage mutates position leverage without recalculating margin.
- Good coverage of market/limit, TP/SL, orders, fills and equity.
- No order preview with fee/slippage/liquidation impact.

## Beginner explanation

This is the pretend trading screen where you click buy and sell. It looks like a real desk, but the “risk per trade” number does not actually control the order size.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

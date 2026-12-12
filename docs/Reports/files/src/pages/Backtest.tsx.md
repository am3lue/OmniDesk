# `src/pages/Backtest.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/Backtest.tsx` |
| Type | `.tsx` |
| Size | 11,996 bytes |
| Lines | 272 |
| Verdict | **Partial** — honest headline, inherited metric issues. |

## Purpose

The static MySure backtest results page: candlestick chart with entry/exit markers, equity curve, ledger and diagnosis.

## Exports / entry points

`Backtest`, `function`

## Key imports

- `{ useMemo, useState }` from `react`
- `PageHead` from `../components/PageHead`
- `Badge` from `../components/Badge`
- `CandleChart, { type ChartMarker }` from `../components/CandleChart`
- `AreaChart` from `../components/AreaChart`
- `{ useApp }` from `../state/AppContext`

## Audit notes

- Static MySure results are presented honestly as negative.
- Chart and ledger are readable.
- Diagnosis uses `expectancyR`, which is inflated by the V2 R bug if the data came from that engine.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

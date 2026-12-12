# `src/pages/BacktestLab.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/BacktestLab.tsx` |
| Type | `.tsx` |
| Size | 26,191 bytes |
| Lines | 481 |
| Verdict | **Fail** — misleading statistical labels and broken Pine load. |

## Purpose

The interactive backtest lab: presets, Pine editor, strategy-builder selection, walk-forward, Monte Carlo, trade ledger and saved results.

## Exports / entry points

`BacktestLab`, `function`

## Key imports

- `{ useEffect, useMemo, useState }` from `react`
- `PageHead` from `../components/PageHead`
- `Badge` from `../components/Badge`
- `Modal` from `../components/Modal`
- `AreaChart` from `../components/AreaChart`
- `CandleChart` from `../components/CandleChart`

## Audit notes

- Pine file loading uses `fetch('/src/data/pine/...')`, which fails in production.
- Walk-forward and Monte Carlo labels overstate the statistical rigor.
- Saved results live in localStorage, not Turso.
- Strategy-builder graph selection is a good idea but inherits codegen limitations.

## Static signals

`localStorage` uses: **2** · `any` annotations: **6**

## Beginner explanation

This is the lab where you test a strategy on old data. The labels say “walk-forward” and “Monte Carlo”, but the math underneath is not doing what those words mean.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

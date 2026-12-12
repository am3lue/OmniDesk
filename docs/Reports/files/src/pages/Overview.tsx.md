# `src/pages/Overview.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/Overview.tsx` |
| Type | `.tsx` |
| Size | 15,479 bytes |
| Lines | 387 |
| Verdict | **Partial** — good layout, duplicated math. |

## Purpose

The command overview: aggregate equity, open positions, signal summary, backtest highlight, market snapshot and system status.

## Exports / entry points

`Overview`, `function`

## Key imports

- `PageHead` from `../components/PageHead`
- `Badge, { sideTone, statusTone }` from `../components/Badge`
- `Stat` from `../components/Stat`
- `AreaChart` from `../components/AreaChart`
- `Sparkline` from `../components/Sparkline`
- `SymbolIcon` from `../components/SymbolIcon`

## Audit notes

- Good command-center layout: equity, positions, signals, backtest highlight, system status.
- Aggregate equity math duplicates paper metrics.
- Some cards are static/descriptive rather than live.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

# `src/components/AreaChart.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/components/AreaChart.tsx` |
| Type | `.tsx` |
| Size | 3,293 bytes |
| Lines | 95 |
| Verdict | **Partial** — good visual, no accessibility. |

## Purpose

A lightweight SVG area chart used for equity curves and Monte Carlo fan charts.

## Exports / entry points

`AreaChart`, `function`

## Key imports

- `{ useId }` from `react`
- `{ fmtCompact }` from `../lib/format`
- `{ useElementWidth }` from `../lib/useElementWidth`

## Audit notes

- Hand-rolled SVG chart; no accessibility table or description.
- Baseline and color props are simple; good for small datasets.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

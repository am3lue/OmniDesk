# `src/components/CandleChart.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/components/CandleChart.tsx` |
| Type | `.tsx` |
| Size | 4,588 bytes |
| Lines | 145 |
| Verdict | **Partial** — performant canvas, no accessibility. |

## Purpose

A canvas candlestick chart with overlays, crosshair and responsive resizing.

## Exports / entry points

`CandleChart`, `function`, `ChartMarker`

## Key imports

- `{ useId }` from `react`
- `{ Candle }` from `../types`
- `{ fmtPrice }` from `../lib/format`
- `{ useElementWidth }` from `../lib/useElementWidth`

## Audit notes

- Canvas rendering with device-pixel-ratio handling; performant for a demo.
- No text alternative, no keyboard crosshair, no zoom/pan.
- Overlay markers are passed in as data; no tooltip accessibility.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

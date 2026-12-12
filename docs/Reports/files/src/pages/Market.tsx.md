# `src/pages/Market.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/Market.tsx` |
| Type | `.tsx` |
| Size | 14,494 bytes |
| Lines | 381 |
| Verdict | **Partial** — good depth UI, random simulation. |

## Purpose

The market-depth page: order book, tape, spread/depth stats, simulated fallback and OpenScalp bridge status.

## Exports / entry points

`Market`, `function`

## Key imports

- `{ useEffect, useMemo, useRef, useState }` from `react`
- `PageHead` from `../components/PageHead`
- `Badge` from `../components/Badge`
- `CandleChart` from `../components/CandleChart`
- `SymbolIcon` from `../components/SymbolIcon`
- `{ useApp }` from `../state/AppContext`

## Audit notes

- Order book and tape are simulated when the live stream is unavailable; labels exist.
- Simulation is random, not deterministic.
- Depth/trade throttling and refresh rates are not configurable per feed.
- OpenScalp bridge status is descriptive only.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

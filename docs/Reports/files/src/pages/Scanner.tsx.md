# `src/pages/Scanner.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/Scanner.tsx` |
| Type | `.tsx` |
| Size | 24,889 bytes |
| Lines | 497 |
| Verdict | **Partial** — clear UI, slow scan, dead notify toggle. |

## Purpose

The SMC scanner page: configuration, manual scan, progress, results table, setup details and notification toggles.

## Exports / entry points

`Scanner`, `function`

## Key imports

- `{ useEffect, useMemo, useRef, useState }` from `react`
- `PageHead` from `../components/PageHead`
- `Badge` from `../components/Badge`
- `Modal` from `../components/Modal`
- `SymbolIcon` from `../components/SymbolIcon`
- `Sparkline` from `../components/Sparkline`

## Audit notes

- Configuration and result table are clear.
- Scan is sequential and can take a long time; progress is coarse.
- The “Notify on new setups” toggle has no downstream notification call.
- Results are not persisted per scan beyond the last blob.

## Static signals

`localStorage` uses: **2** · `any` annotations: **3**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

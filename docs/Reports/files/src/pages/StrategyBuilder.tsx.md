# `src/pages/StrategyBuilder.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/StrategyBuilder.tsx` |
| Type | `.tsx` |
| Size | 26,503 bytes |
| Lines | 681 |
| Verdict | **Partial** — impressive UX, untrustworthy output. |

## Purpose

The visual strategy builder: block palette, canvas, connections, parameter editing, validation, save/load, examples and code export.

## Exports / entry points

`StrategyBuilder`, `function`

## Key imports

- `{ useCallback, useEffect, useMemo, useRef, useState }` from `react`
- `PageHead` from `../components/PageHead`
- `Badge` from `../components/Badge`
- `Modal` from `../components/Modal`
- `{ useApp }` from `../state/AppContext`
- `{ fmtDateTime }` from `../lib/format`

## Audit notes

- Impressive canvas UX for a prototype: drag, connect, zoom, pan, save/load.
- Validation and codegen are not strong enough to trust the output.
- Uses `Math.random()` to place loaded blocks, so layouts are not reproducible.
- `confirm()` is used for destructive load actions; inconsistent with the modal pattern.

## Static signals

`Math.random()` uses: **4** · `localStorage` uses: **6** · `any` annotations: **6** · `confirm()` calls: **2**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

# `src/lib/useElementWidth.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/useElementWidth.ts` |
| Type | `.ts` |
| Size | 682 bytes |
| Lines | 23 |
| Verdict | **Partial** — see notes. |

## Purpose

A resize-observer hook that returns an element width for responsive charts.

## Exports / entry points

`useElementWidth`

## Key imports

- `{ useEffect, useRef, useState }` from `react`

## Audit notes

- ResizeObserver hook is correct and cleans up.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

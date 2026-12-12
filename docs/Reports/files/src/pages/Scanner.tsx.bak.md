# `src/pages/Scanner.tsx.bak`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/Scanner.tsx.bak` |
| Type | `.bak` |
| Size | 24,844 bytes |
| Lines | 498 |
| Verdict | **Fail** — dead file. |

## Purpose

A backup of an older scanner page. It is not imported by the router.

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

- Dead backup page. Delete it or move it to an archive folder.

## Static signals

`localStorage` uses: **2** · `any` annotations: **3**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

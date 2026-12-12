# `src/pages/Strategies.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/Strategies.tsx` |
| Type | `.tsx` |
| Size | 7,699 bytes |
| Lines | 200 |
| Verdict | **Pass** — useful source library. |

## Purpose

The Pine source library: search, filters, code viewer, copy and download.

## Exports / entry points

`Strategies`, `function`

## Key imports

- `{ useEffect, useMemo, useState }` from `react`
- `{ Check, Clipboard, Code2, Download, FileCode2, Search, Terminal }` from `lucide-react`
- `PageHead` from `../components/PageHead`
- `Badge` from `../components/Badge`
- `{ useApp }` from `../state/AppContext`
- `{ StrategyInfo }` from `../types`

## Audit notes

- Searchable Pine source library with copy/download. Good.
- Dynamic import duplicates static imports from `data/pine/index.ts`, producing Vite warnings.
- No license metadata per script; third-party sources need attribution.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

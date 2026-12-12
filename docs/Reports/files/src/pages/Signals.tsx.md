# `src/pages/Signals.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/Signals.tsx` |
| Type | `.tsx` |
| Size | 14,073 bytes |
| Lines | 347 |
| Verdict | **Pass** — good demo board. |

## Purpose

The signal board: curated demo signals, filters, stats, copy, and a paste-to-parse modal.

## Exports / entry points

`Signals`, `function`

## Key imports

- `{ useMemo, useState }` from `react`
- `PageHead` from `../components/PageHead`
- `Badge, { sideTone, statusTone }` from `../components/Badge`
- `Modal` from `../components/Modal`
- `SymbolIcon` from `../components/SymbolIcon`
- `Sparkline` from `../components/Sparkline`

## Audit notes

- Nice demo board and paste-to-parse flow.
- No live ingestion despite the “WhatsApp · Telegram” hint in navigation.
- Stats depend on heuristic parsing and are not audited.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

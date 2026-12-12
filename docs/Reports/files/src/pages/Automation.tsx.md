# `src/pages/Automation.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/Automation.tsx` |
| Type | `.tsx` |
| Size | 28,076 bytes |
| Lines | 710 |
| Verdict | **Partial** — good controls, aggressive default. |

## Purpose

The autopilot page: kill switch, mode, interval, signal rules, agent rules, pending proposals, execution log and manual cycle trigger.

## Exports / entry points

`Automation`, `function`

## Key imports

- `{ useMemo, useState }` from `react`
- `PageHead` from `../components/PageHead`
- `Badge` from `../components/Badge`
- `{ useApp }` from `../state/AppContext`
- `{ fmtDateTime, fmtPrice, fmtUsd, timeAgo }` from `../lib/format`
- `{ SignalItem }` from `../types`

## Audit notes

- Clear kill switch, mode, interval and rule editors.
- Demo board inclusion is explicit.
- Approval queue and event log are useful.
- Default 10-second cycle is aggressive for a demo and can spam proposals.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

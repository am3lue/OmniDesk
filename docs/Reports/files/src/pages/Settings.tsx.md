# `src/pages/Settings.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/Settings.tsx` |
| Type | `.tsx` |
| Size | 11,010 bytes |
| Lines | 282 |
| Verdict | **Partial** — good backup/reset UX, unvalidated import. |

## Purpose

Settings: data source, refresh interval, order confirmation, defaults, backup import/export, reset, provenance and security notes.

## Exports / entry points

`Settings`, `function`

## Key imports

- `{ useRef, useState }` from `react`
- `PageHead` from `../components/PageHead`
- `Badge` from `../components/Badge`
- `Modal` from `../components/Modal`
- `{ useApp }` from `../state/AppContext`
- `{ DataSource }` from `../types`

## Audit notes

- Backup export/import and reset are useful.
- Import is unvalidated and destructive.
- “No exchange key is read by OmniDesk” is true of the browser but not of the backup API.
- The security callout about BNB-OmniPilot credentials is a good warning.
- Data-source “deterministic” label is inaccurate.

## Static signals

`localStorage` uses: **2** · `any` annotations: **2**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

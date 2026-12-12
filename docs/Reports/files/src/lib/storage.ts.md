# `src/lib/storage.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/storage.ts` |
| Type | `.ts` |
| Size | 1,450 bytes |
| Lines | 62 |
| Verdict | **Partial** — see notes. |

## Purpose

LocalStorage helpers and JSON download/read utilities used by backups and persistence.

## Exports / entry points

`loadPersisted`, `savePersisted`, `clearPersisted`, `downloadJson`, `DEFAULT_SETTINGS`, `Persisted`

## Key imports

- `{ AppSettings, PaperAccount }` from `../types`

## Audit notes

- Thin localStorage wrappers with try/catch. No quota handling beyond swallowing errors.
- No schema versioning on persisted blobs.

## Static signals

`localStorage` uses: **3**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

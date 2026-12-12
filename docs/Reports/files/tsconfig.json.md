# `tsconfig.json`

> Part of the OmniDesk audit. See [AUDIT.md](../AUDIT.md) for the project verdict and [files/INDEX.md](INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `tsconfig.json` |
| Type | `.json` |
| Size | 572 bytes |
| Lines | 22 |
| Verdict | **Partial** — strict, but excludes the backend. |

## Purpose

TypeScript configuration. Strict mode is on, but `include` is only `src`, so `api_backup/` is not type-checked.

## Audit notes

- `include: ["src"]` means `api_backup/` and `schema.sql` are outside type-checking.
- `strict: true` is good, but `noUnusedLocals`/`noUnusedParameters` are off.
- No path aliases; relative imports dominate.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../AUDIT.md)
- [Baby-mode topic pages](../baby/index.html)
- [File inventory](INDEX.md)

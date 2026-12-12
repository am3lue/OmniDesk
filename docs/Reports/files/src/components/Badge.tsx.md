# `src/components/Badge.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/components/Badge.tsx` |
| Type | `.tsx` |
| Size | 884 bytes |
| Lines | 44 |
| Verdict | **Pass** — simple and consistent. |

## Purpose

A small tone-based badge component plus helper mappings for order side and status.

## Exports / entry points

`Badge`, `function`, `sideTone`, `statusTone`

## Key imports

- `{ ReactNode }` from `react`
- `{ cx }` from `../lib/format`

## Audit notes

- Small, consistent API. `tone` is a closed union; good.
- `statusTone` covers the app’s status strings but not all possible values.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

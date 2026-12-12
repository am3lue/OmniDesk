# `src/components/Stat.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/components/Stat.tsx` |
| Type | `.tsx` |
| Size | 984 bytes |
| Lines | 39 |
| Verdict | **Partial** — see notes. |

## Purpose

A reusable stat tile with label, value, delta and optional hint.

## Exports / entry points

`Stat`, `function`

## Key imports

- `{ ReactNode }` from `react`
- `{ cx }` from `../lib/format`
- `Sparkline` from `./Sparkline`

## Audit notes

- Good reusable tile. Delta coloring relies on color alone unless a sign is included.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

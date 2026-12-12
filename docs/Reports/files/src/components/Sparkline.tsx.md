# `src/components/Sparkline.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/components/Sparkline.tsx` |
| Type | `.tsx` |
| Size | 1,429 bytes |
| Lines | 43 |
| Verdict | **Partial** — see notes. |

## Purpose

A small inline SVG sparkline for compact trend displays.

## Exports / entry points

`Sparkline`, `function`

## Key imports

- `{ useId }` from `react`

## Audit notes

- Simple SVG polyline. No axis, labels or aria description; decorative use only.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

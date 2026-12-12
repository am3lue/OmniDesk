# `src/components/Modal.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/components/Modal.tsx` |
| Type | `.tsx` |
| Size | 1,578 bytes |
| Lines | 63 |
| Verdict | **Partial** — Escape/scroll lock, no focus trap. |

## Purpose

A portal-based modal with Escape-to-close, body scroll lock, title/subtitle, footer and configurable width.

## Exports / entry points

`Modal`, `function`

## Key imports

- `{ useEffect, type ReactNode }` from `react`
- `{ createPortal }` from `react-dom`
- `{ X }` from `lucide-react`

## Audit notes

- Escape and scroll-lock are handled. Focus is not trapped or restored.
- `onMouseDown` on the backdrop closes the modal; this can close accidentally during text selection.
- Portal rendering is correct.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

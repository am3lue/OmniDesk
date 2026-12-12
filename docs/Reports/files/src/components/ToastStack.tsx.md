# `src/components/ToastStack.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/components/ToastStack.tsx` |
| Type | `.tsx` |
| Size | 817 bytes |
| Lines | 31 |
| Verdict | **Partial** — no `aria-live`. |

## Purpose

Renders the global toast queue with tone-specific styling and dismiss buttons.

## Exports / entry points

`ToastStack`, `function`

## Key imports

- `{ AlertCircle, CheckCircle2, Info, X }` from `lucide-react`
- `{ useApp }` from `../state/AppContext`

## Audit notes

- Toasts are global and dismissible. No `aria-live` region, so screen readers may miss them.
- No auto-dismiss timer in this component; the context likely manages it.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

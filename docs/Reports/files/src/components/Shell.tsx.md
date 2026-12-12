# `src/components/Shell.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/components/Shell.tsx` |
| Type | `.tsx` |
| Size | 8,685 bytes |
| Lines | 243 |
| Verdict | **Partial** — good shell; clock re-render and static badge. |

## Purpose

The application shell: sidebar navigation, brand, paper-only status card, ticker strip, clock, feed chip, notification bell and mobile menu.

## Exports / entry points

`Shell`, `function`, `Route`

## Key imports

- `{ useEffect, useMemo, useState, type ReactNode }` from `react`
- `{ useApp }` from `../state/AppContext`
- `{ fmtPct, fmtPrice, symbolMeta }` from `../lib/format`
- `ToastStack` from `./ToastStack`

## Audit notes

- Clock interval re-renders the shell every second for no trading purpose.
- Notification bell badge is a static dot with no count or `aria-live`.
- Ticker strip is a good UX touch; it navigates to Market on click.
- Total equity calculation duplicates `paper.metrics` logic and can drift.

## Beginner explanation

This is the frame around every screen: the sidebar, the top bar, the ticker strip and the notification bell.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

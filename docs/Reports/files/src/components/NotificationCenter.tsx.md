# `src/components/NotificationCenter.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/components/NotificationCenter.tsx` |
| Type | `.tsx` |
| Size | 17,733 bytes |
| Lines | 433 |
| Verdict | **Partial** — compiles now; logic issues remain. |

## Purpose

The notification feed UI: filters, grouping by date, read/archive/delete actions, preferences modal, and test notifications.

## Exports / entry points

`NotificationCenter`, `function`

## Key imports

- `{ useMemo, useState }` from `react`
- `Badge` from `./Badge`
- `Modal` from `./Modal`
- `{ useNotifications, DEFAULT_PREFERENCES }` from `../state/NotificationContext`
- `{ Notification, NotificationPreferences }` from `../state/NotificationContext`
- `{ cx }` from `../lib/format`

## Audit notes

- Recently repaired to compile; still has the P1-4 logic issues in the context.
- Grouping by locale date string is simple and readable.
- No virtualisation; 500 notifications can be heavy.
- Preferences modal does not trap focus.

## Static signals

`any` annotations: **3**

## Beginner explanation

This is the inbox for alerts. It can show, archive and delete them; some of its settings still do not behave correctly.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

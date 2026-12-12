# `src/state/NotificationContext.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/state/NotificationContext.tsx` |
| Type | `.tsx` |
| Size | 15,216 bytes |
| Lines | 411 |
| Verdict | **Fail** — push-only drop, quiet-hours bug, no backend. |

## Purpose

Notification state and preferences: in-app feed, priority, quiet hours, sound, browser push permission, service-worker registration, and localStorage persistence.

## Exports / entry points

`NotificationProvider`, `DEFAULT_PREFERENCES`, `Notification`, `NotificationPreferences`, `NotificationContextValue`, `NotificationType`, `NotificationPriority`

## Key imports

- `{ createContext, useContext, useEffect, useState, useCallback, useRef, type ReactNode }` from `react`

## Audit notes

- `shouldNotify` requires the `inapp` channel, so push-only notifications are dropped.
- Quiet hours only handle overnight windows; same-day windows suppress all day.
- Push subscription requires `VITE_VAPID_PUBLIC_KEY`; no backend endpoint is implemented.
- No deduplication; repeated signals can flood the feed.
- The preferences “Save” button is a no-op; changes apply immediately.
- Notification history is capped at 500 in localStorage but never expires by age.

## Static signals

`Math.random()` uses: **2** · `localStorage` uses: **4** · `fetch(` calls: **2** · `any` annotations: **1** · `console.` calls: **1**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

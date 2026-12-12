# `src/pages/Notifications.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/Notifications.tsx` |
| Type | `.tsx` |
| Size | 4,102 bytes |
| Lines | 77 |
| Verdict | **Partial** — thin wrapper. |

## Purpose

The notifications page wrapper with a quick test panel and the `<NotificationCenter />` component.

## Exports / entry points

`Notifications`, `function`

## Key imports

- `{ useState, useEffect }` from `react`
- `{ useNotifications, useNotifier }` from `../state/NotificationContext`
- `{ useApp }` from `../state/AppContext`
- `NotificationCenter` from `../components/NotificationCenter`
- `PageHead` from `../components/PageHead`
- `{ Bell, BellOff, Zap, AlertTriangle, CheckCircle2, Shield, MessageSquare, Smartphone, Mail, Volume2, VolumeX, Moon, Sun, Settings, Filter, Archive, Trash2, Check, X }` from `lucide-react`

## Audit notes

- Thin wrapper with a useful test panel.
- Test notifications bypass some preference checks because they call `notify` directly.

## Static signals

`any` annotations: **2**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

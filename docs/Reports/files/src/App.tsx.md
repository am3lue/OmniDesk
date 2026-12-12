# `src/App.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../AUDIT.md) for the project verdict and [files/INDEX.md](../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/App.tsx` |
| Type | `.tsx` |
| Size | 2,707 bytes |
| Lines | 84 |
| Verdict | **Partial** — clean router, no error boundary, eager imports. |

## Purpose

The hash router and page switch. It wraps the app in `AuthProvider` and `NotificationProvider`, blocks on the auth loading state, and renders the shell plus the selected page.

## Exports / entry points

`App`, `function`

## Key imports

- `{ useEffect, useState }` from `react`
- `{ AuthProvider, useAuth }` from `./state/AuthContext`
- `{ NotificationProvider }` from `./state/NotificationContext`
- `Auth` from `./pages/Auth`
- `Notifications` from `./pages/Notifications`
- `Shell, { type Route }` from `./components/Shell`

## Audit notes

- No error boundary; a render error blanks the app.
- All pages are eagerly imported; no route-level code splitting.
- Hash routing is simple but makes deep links and SSR impossible.
- The auth gate is bypassed by `DEMO_MODE = true`.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../AUDIT.md)
- [Baby-mode topic pages](../../baby/index.html)
- [File inventory](../INDEX.md)

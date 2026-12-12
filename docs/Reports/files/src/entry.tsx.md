# `src/entry.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../AUDIT.md) for the project verdict and [files/INDEX.md](../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/entry.tsx` |
| Type | `.tsx` |
| Size | 314 bytes |
| Lines | 13 |
| Verdict | **Pass** — correct root. |

## Purpose

The React 19 root. It mounts `AppProvider` and `App` inside `StrictMode` and imports the global stylesheet.

## Key imports

- `{ StrictMode }` from `react`
- `{ createRoot }` from `react-dom/client`
- `App` from `./App`
- `{ AppProvider }` from `./state/AppContext`

## Audit notes

- Correct React 19 root. `StrictMode` is on, which double-invokes effects in development and can expose timer bugs.
- No `Suspense` boundary because there are no lazy routes.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../AUDIT.md)
- [Baby-mode topic pages](../../baby/index.html)
- [File inventory](../INDEX.md)

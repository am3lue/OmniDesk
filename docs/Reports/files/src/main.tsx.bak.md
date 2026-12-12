# `src/main.tsx.bak`

> Part of the OmniDesk audit. See [AUDIT.md](../../AUDIT.md) for the project verdict and [files/INDEX.md](../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/main.tsx.bak` |
| Type | `.bak` |
| Size | 405 bytes |
| Lines | 18 |
| Verdict | **Fail** — dead file. |

## Purpose

A backup of the old React entry point. It is not used; `index.html` loads `src/entry.tsx`.

## Key imports

- `{ StrictMode }` from `react`
- `{ createRoot }` from `react-dom/client`
- `App` from `./App`
- `{ AppProvider }` from `./state/AppContext`

## Audit notes

- Dead backup entry file. Delete it to avoid confusion.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../AUDIT.md)
- [Baby-mode topic pages](../../baby/index.html)
- [File inventory](../INDEX.md)

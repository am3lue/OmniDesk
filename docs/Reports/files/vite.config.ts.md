# `vite.config.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../AUDIT.md) for the project verdict and [files/INDEX.md](INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `vite.config.ts` |
| Type | `.ts` |
| Size | 530 bytes |
| Lines | 29 |
| Verdict | **Pass** — reasonable for a demo; bundle size is the main issue. |

## Purpose

Vite build configuration: SWC React plugin, relative base, dev server on port 5173, and manual chunks for React and lucide.

## Exports / entry points

`defineConfig`

## Key imports

- `{ defineConfig }` from `vite`
- `react` from `@vitejs/plugin-react-swc`

## Audit notes

- `base: './'` is good for static hosting but can break absolute API URLs and service-worker scope assumptions.
- Manual chunks split React and icons, but the main app chunk is still ~737 kB.
- `watch.ignored` for `**/api/**` is pointless while the API lives in `api_backup/`.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../AUDIT.md)
- [Baby-mode topic pages](../baby/index.html)
- [File inventory](INDEX.md)

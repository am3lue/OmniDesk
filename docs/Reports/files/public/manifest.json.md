# `public/manifest.json`

> Part of the OmniDesk audit. See [AUDIT.md](../../AUDIT.md) for the project verdict and [files/INDEX.md](../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `public/manifest.json` |
| Type | `.json` |
| Size | 2,107 bytes |
| Lines | 81 |
| Verdict | **Partial** — missing screenshot asset. |

## Purpose

PWA manifest: app name, icons, theme colors, shortcuts, screenshots and display mode.

## Audit notes

- References `/og-image.png` in `screenshots`, but that file is not present in `public/`.
- Icon entries duplicate the same files for `any` and `maskable`; a dedicated maskable icon would be better.

## Static signals

`any` annotations: **4**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../AUDIT.md)
- [Baby-mode topic pages](../../baby/index.html)
- [File inventory](../INDEX.md)

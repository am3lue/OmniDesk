# `index.html`

> Part of the OmniDesk audit. See [AUDIT.md](../AUDIT.md) for the project verdict and [files/INDEX.md](INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `index.html` |
| Type | `.html` |
| Size | 9,129 bytes |
| Lines | 213 |
| Verdict | **Partial** — good SEO, overstated product claims. |

## Purpose

The Vite HTML entry. It contains SEO/meta tags, JSON-LD structured data, a preload for `/src/entry.tsx`, and the module script that boots React.

## Audit notes

- Loads `/src/entry.tsx` directly, which is correct for Vite but means the old `main.tsx.bak` is dead.
- Contains extensive SEO/JSON-LD claims that are stronger than the product reality (e.g., multi-user cloud sync).
- The preload for a `.tsx` entry is unusual; Vite will transform it, but the hint is not a real asset preload in production.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../AUDIT.md)
- [Baby-mode topic pages](../baby/index.html)
- [File inventory](INDEX.md)

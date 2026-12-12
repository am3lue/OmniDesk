# `vercel.json`

> Part of the OmniDesk audit. See [AUDIT.md](../AUDIT.md) for the project verdict and [files/INDEX.md](INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `vercel.json` |
| Type | `.json` |
| Size | 589 bytes |
| Lines | 24 |
| Verdict | **Fail** — no-op API rewrite, no CSP, no API directory. |

## Purpose

Vercel build/output configuration plus rewrites and security headers. The `/api` rewrite is a no-op and the API directory is absent.

## Audit notes

- The `/api/(.*)` → `/api/$1` rewrite does nothing.
- There is no CSP header despite the deployment guide claiming one.
- `X-XSS-Protection` is obsolete and can be harmful; use CSP instead.
- No cache-control for `index.html` or the service worker.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../AUDIT.md)
- [Baby-mode topic pages](../baby/index.html)
- [File inventory](INDEX.md)

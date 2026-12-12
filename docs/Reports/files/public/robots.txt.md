# `public/robots.txt`

> Part of the OmniDesk audit. See [AUDIT.md](../../AUDIT.md) for the project verdict and [files/INDEX.md](../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `public/robots.txt` |
| Type | `.txt` |
| Size | 628 bytes |
| Lines | 34 |
| Verdict | **Asset** — review size, license and cache policy. |

## Purpose

Crawler rules that allow public pages and disallow API, JSON, SQL, shell scripts, `.env`, `node_modules`, `.git` and build output.

## Audit notes

- Disallows `/*.json$`, which would also block legitimate public JSON if any is served.
- `Host:` is a non-standard directive; only Yandex uses it.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../AUDIT.md)
- [Baby-mode topic pages](../../baby/index.html)
- [File inventory](../INDEX.md)

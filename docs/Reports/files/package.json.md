# `package.json`

> Part of the OmniDesk audit. See [AUDIT.md](../AUDIT.md) for the project verdict and [files/INDEX.md](INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `package.json` |
| Type | `.json` |
| Size | 639 bytes |
| Lines | 27 |
| Verdict | **Partial** — build works; no quality gates. |

## Purpose

npm manifest: React 19, Vite 6, TypeScript 5.7, lucide icons, bcryptjs and the libSQL client. Only `dev`, `build` and `preview` scripts exist.

## Audit notes

- No `test`, `lint`, `typecheck`, `format` or `ci` script.
- `bcryptjs` is installed but the backup auth uses Node `crypto.pbkdf2`, not bcrypt.
- `@libsql/client` is a dependency even though the browser bundle should not need it.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../AUDIT.md)
- [Baby-mode topic pages](../baby/index.html)
- [File inventory](INDEX.md)

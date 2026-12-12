# `api_backup/auth.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../AUDIT.md) for the project verdict and [files/INDEX.md](../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `api_backup/auth.ts` |
| Type | `.ts` |
| Size | 3,352 bytes |
| Lines | 113 |
| Verdict | **Critical fail** — not deployed and broken against schema. |

## Purpose

The backup Vercel auth handler: register, login, logout and current-user lookup against Turso. It is not deployed because `api/` is absent.

## Exports / entry points

`async`

## Key imports

- `{ createClient }` from `@libsql/client`
- `{ hashPassword, verifyPassword, createSession, verifySession, setSessionCookie, clearSessionCookie }` from `../lib/auth`

## Audit notes

- Not deployed: `api/` is missing and `vercel.json` does not route to `api_backup/`.
- `INSERT INTO users` omits `updated_at`, which is `NOT NULL` in the schema.
- No rate limiting, lockout, email verification or password reset.
- CORS falls back to localhost if `NEXT_PUBLIC_APP_URL` is unset.
- `crypto.randomUUID()` relies on the Node 20 global; no import makes that explicit.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../AUDIT.md)
- [Baby-mode topic pages](../../baby/index.html)
- [File inventory](../INDEX.md)

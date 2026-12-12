# `api_backup/turso/trades.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `api_backup/turso/trades.ts` |
| Type | `.ts` |
| Size | 2,153 bytes |
| Lines | 63 |
| Verdict | **Fail** — unvalidated and undeployed. |

## Purpose

The backup trade-history handler: list and create trade rows for the authenticated user.

## Exports / entry points

`async`

## Key imports

- `{ createClient }` from `@libsql/client`
- `{ hashPassword, verifyPassword, createSession, verifySession }` from `../lib/auth`

## Audit notes

- No validation of `symbol`, `side`, `qty`, `price`, `fee` or `status`.
- No pagination beyond `LIMIT 100`.
- `INSERT` sets `created_at` but the schema also has other NOT NULL fields; verify against `schema.sql`.

## Static signals

`console.` calls: **1**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

# `api_backup/turso/keys.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `api_backup/turso/keys.ts` |
| Type | `.ts` |
| Size | 2,606 bytes |
| Lines | 75 |
| Verdict | **Critical fail** — plaintext secrets and withdraw permission. |

## Purpose

The backup API-key CRUD handler. It stores key material in plaintext despite the schema comments and README claims.

## Exports / entry points

`async`

## Key imports

- `{ createClient }` from `@libsql/client`
- `{ hashPassword, verifyPassword, createSession, verifySession }` from `../lib/auth`

## Audit notes

- Stores API key, secret and passphrase in plaintext columns named `encrypted_*`.
- Accepts arbitrary `permissions`, including `withdraw`.
- `INSERT` omits `updated_at` (NOT NULL), so the insert fails against `schema.sql`.
- No input validation, no key-length checks, no audit log.

## Static signals

`console.` calls: **1**

## Beginner explanation

This is the drawer for exchange API keys. It is labeled “encrypted”, but the keys are put in the drawer in plain text.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

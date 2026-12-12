# `schema.sql`

> Part of the OmniDesk audit. See [AUDIT.md](../AUDIT.md) for the project verdict and [files/INDEX.md](INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `schema.sql` |
| Type | `.sql` |
| Size | 4,553 bytes |
| Lines | 119 |
| Verdict | **Fail** — no constraints/RLS and insert/schema mismatches. |

## Purpose

The Turso/libSQL schema for users, API keys, trades, strategies, backtests, sessions, settings and audit logs.

## Audit notes

- `updated_at INTEGER NOT NULL` exists on `users` and `api_keys`, but the insert statements omit it — registration and key creation would fail.
- `passphrase TEXT` is stored in plaintext.
- `permissions` allows arbitrary strings including `withdraw`.
- No row-level security, no CHECK constraints, no foreign-key enforcement guarantee (SQLite needs `PRAGMA foreign_keys=ON`).
- No index on `trades.user_id` or `strategies.user_id` beyond the primary key.

## Beginner explanation

This is the blueprint for the cloud database. Some rooms are marked “must have a value”, but the code that fills them forgets to bring that value.

## Related

- [Project audit](../AUDIT.md)
- [Baby-mode topic pages](../baby/index.html)
- [File inventory](INDEX.md)

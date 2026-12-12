# `src/lib/tursoApi.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/tursoApi.ts` |
| Type | `.ts` |
| Size | 4,236 bytes |
| Lines | 180 |
| Verdict | **Partial** — clean wrapper for a non-existent backend. |

## Purpose

A typed client wrapper for the backup Turso API (`/api/auth`, `/api/turso/keys`, `/api/turso/trades`, `/api/turso/strategies`, `/api/turso/backtests`).

## Exports / entry points

`authApi`, `apiKeysApi`, `tradesApi`, `strategiesApi`, `backtestsApi`

## Audit notes

- Wraps a backend that is not deployed.
- `credentials: 'include'` is correct for cookie sessions.
- No retry, abort signal, timeout or typed error taxonomy.
- `any` appears in graph/config payloads.

## Static signals

`fetch(` calls: **1** · `any` annotations: **9**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

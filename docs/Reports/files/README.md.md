# `README.md`

> Part of the OmniDesk audit. See [AUDIT.md](../AUDIT.md) for the project verdict and [files/INDEX.md](INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `README.md` |
| Type | `.md` |
| Size | 8,780 bytes |
| Lines | 168 |
| Verdict | **Fail** — useful product narrative, materially false security and sync claims. |

## Purpose

The product README. It explains the five source projects, the page map, the paper-engine rules, the claimed Turso multi-user stack, deployment, data provenance, security posture, and limitations.

## Audit notes

- Claims “no secrets” and “encrypted API keys”, but `.env` is committed and `api_backup/turso/keys.ts` stores plaintext.
- Claims “all data synced to Turso per user”, but the browser app persists to `localStorage` and the live API directory is missing.
- Claims “20 symbols × 3 timeframes” for the scanner; `scanner.ts` defaults to 8 symbols.
- Claims a deterministic simulated tape; `priceFeed.ts` uses `Math.random()`.
- The limitations section is candid about negative backtests and the local rule-based agent console. Keep that honesty.

## Static signals

`localStorage` uses: **2**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../AUDIT.md)
- [Baby-mode topic pages](../baby/index.html)
- [File inventory](INDEX.md)

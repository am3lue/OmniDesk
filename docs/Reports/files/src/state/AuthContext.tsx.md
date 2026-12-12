# `src/state/AuthContext.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/state/AuthContext.tsx` |
| Type | `.tsx` |
| Size | 2,056 bytes |
| Lines | 86 |
| Verdict | **Critical fail** — demo auth is the product auth. |

## Purpose

A React context for the current user and login/register/logout. In the shipped build, `DEMO_MODE` is `true`, so it auto-authenticates a demo user and never calls the backend.

## Exports / entry points

`AuthProvider`, `useAuth`

## Key imports

- `{ createContext, useContext, useEffect, useState, useCallback, type ReactNode }` from `react`
- `{ authApi }` from `../lib/tursoApi`

## Audit notes

- `DEMO_MODE = true` auto-logs in `demo@local`; login/register accept any credentials.
- No token refresh, no session expiry handling, no logout redirect.
- The auth page is unreachable in normal operation.
- This is the single biggest product-truth gap in the repo.

## Beginner explanation

This is supposed to be the bouncer at the door. Right now the bouncer is a cardboard cutout: everyone gets in as “demo”.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

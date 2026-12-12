# `public/sw.js`

> Part of the OmniDesk audit. See [AUDIT.md](../../AUDIT.md) for the project verdict and [files/INDEX.md](../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `public/sw.js` |
| Type | `.js` |
| Size | 5,184 bytes |
| Lines | 196 |
| Verdict | **Fail** — cache-first for authenticated/API GETs. |

## Purpose

A service worker that pre-caches the shell, uses a network-first/cache-fallback strategy for GETs, and implements push, notification-click, background-sync and periodic-sync hooks.

## Audit notes

- **Critical:** this is a `.js` file containing TypeScript annotations (`const options: NotificationOptions`, `notification: any`, `data: any`), so the service worker fails to parse. Chrome reports `SyntaxError: missing ) after argument list`. Registration, offline cache and push are all dead.
- Cache-first for every GET, including `/api/*` and market data. If the syntax is fixed as-is, it can serve stale prices or another session’s authenticated response.
- No cache versioning for hashed assets and no quota/eviction strategy.
- Push handlers assume a payload shape that no backend sends.
- `periodicsync` and `sync` handlers are stubs that only log.

## Static signals

`fetch(` calls: **1** · `any` annotations: **3** · `console.` calls: **4**

## Beginner explanation

This is a background helper that saves copies of pages so the app loads fast. It also saves private API responses, which is a privacy problem.

## Related

- [Project audit](../../AUDIT.md)
- [Baby-mode topic pages](../../baby/index.html)
- [File inventory](../INDEX.md)

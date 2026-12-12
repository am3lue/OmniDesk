# `src/state/AppContext.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/state/AppContext.tsx` |
| Type | `.tsx` |
| Size | 28,925 bytes |
| Lines | 894 |
| Verdict | **Fail** — god context, unvalidated import, margin mutation. |

## Purpose

The central application store. It seeds paper accounts, polls quotes, loads candles, persists accounts/settings/signals to `localStorage`, runs the autopilot timer, and implements export/import/reset.

## Exports / entry points

`AppProvider`, `Toast`

## Key imports

- `{ DEFAULT_SETTINGS, clearPersisted, downloadJson, loadPersisted, savePersisted }` from `../lib/storage`
- `{ fetchKlines, fetchQuotes, simTick, subscribeQuotes }` from `../lib/priceFeed`
- `{ SYMBOLS }` from `../lib/format`
- `demoSignalData` from `../data/signals.json`

## Audit notes

- 894-line god context owning market data, accounts, automation, toasts, settings and backup.
- Every quote tick updates the provider and re-renders all consumers.
- `importBackup` validates only that `accounts` is an array; no numeric/schema checks.
- `updateAccount` changes position leverage without recalculating margin.
- Autopilot interval runs even when the tab is hidden; no visibility pause or backoff.
- `resetAll` clears only the main storage keys; scanner/notification keys can survive.

## Static signals

`Math.random()` uses: **1** · `localStorage` uses: **2**

## Beginner explanation

This is the big kitchen where most of the app’s state is cooked. It is doing too many jobs at once, which makes bugs hard to find.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

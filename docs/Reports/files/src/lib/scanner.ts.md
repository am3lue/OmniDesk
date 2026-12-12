# `src/lib/scanner.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/scanner.ts` |
| Type | `.ts` |
| Size | 4,774 bytes |
| Lines | 151 |
| Verdict | **Partial** — see notes. |

## Purpose

A multi-symbol, multi-timeframe SMC scanner with configuration persistence, setup filters, alert formatting and market-session helpers.

## Exports / entry points

`loadScannerConfig`, `saveScannerConfig`, `runFullScan`, `getLastScan`, `saveLastScan`, `formatSetupForAlert`, `getMarketSession`, `isKillZone`, `SCANNER_KEY`, `DEFAULT_SCANNER_CONFIG`, `ScannerConfig`, `ScanResult`

## Key imports

- `{ analyzeSymbol, type MarketAnalysis, type Setup }` from `./smc`
- `{ fetchKlines }` from `./priceFeed`
- `{ SYMBOLS }` from `./format`

## Audit notes

- 24 sequential network requests per scan (8 symbols × 3 timeframes).
- No concurrency, caching or per-symbol error surface.
- `notifyOnNew` is defined but never used to emit a notification.
- Results are persisted only as a single last-scan blob.

## Static signals

`localStorage` uses: **4** · `console.` calls: **1**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

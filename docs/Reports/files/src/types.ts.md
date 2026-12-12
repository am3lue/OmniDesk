# `src/types.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../AUDIT.md) for the project verdict and [files/INDEX.md](../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/types.ts` |
| Type | `.ts` |
| Size | 3,864 bytes |
| Lines | 216 |
| Verdict | **Partial** — broad types, no runtime validation. |

## Purpose

Shared domain types: candles, quotes, signals, paper accounts, positions, orders, fills, strategies, agents, systems and settings.

## Exports / entry points

`Candle`, `Quote`, `PricePoint`, `PaperPosition`, `PaperOrder`, `PaperFill`, `PaperAccount`, `AccountMetrics`, `AppSettings`, `SignalMeta`, `SignalItem`, `StrategyInfo`, `AgentInfo`, `SystemInfo`, `BacktestSummary`, `BacktestTrade`, `BacktestData`, `Side`, `OrderType`, `DataSource`, `OrderOrigin`

## Audit notes

- Types are broad and permissive; several fields are optional where the engine assumes they exist.
- No runtime schema (Zod/Valibot) for persisted or imported data.
- `any` appears in metadata fields, which weakens the type boundary.

## Beginner explanation

This file is the dictionary of shapes the app uses, like “what is a candle?” and “what is a position?”.

## Related

- [Project audit](../../AUDIT.md)
- [Baby-mode topic pages](../../baby/index.html)
- [File inventory](../INDEX.md)

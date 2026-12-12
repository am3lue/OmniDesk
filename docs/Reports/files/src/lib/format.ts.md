# `src/lib/format.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/format.ts` |
| Type | `.ts` |
| Size | 4,086 bytes |
| Lines | 129 |
| Verdict | **Partial** — see notes. |

## Purpose

Formatting and symbol metadata helpers: price, USD, percent, number, date/time, relative time, symbol seeds, PRNG and UID generation.

## Exports / entry points

`symbolMeta`, `fmtUsd`, `fmtSignedUsd`, `fmtNum`, `fmtPrice`, `fmtPct`, `fmtCompact`, `fmtTime`, `fmtDateTime`, `fmtDate`, `timeAgo`, `clamp`, `uid`, `dayKey`, `cx`, `seeded`, `roe`, `directionOf`, `SYMBOLS`

## Audit notes

- Formatting helpers are clear and widely reused.
- `seeded()` is a small deterministic PRNG; good for synthetic candles.
- `uid()` uses time + random; collisions are unlikely but not impossible.

## Static signals

`Math.random()` uses: **1**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

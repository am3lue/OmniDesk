# `src/lib/strategyBuilder.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/strategyBuilder.ts` |
| Type | `.ts` |
| Size | 18,810 bytes |
| Lines | 521 |
| Verdict | **Partial** — good model, weak validation. |

## Purpose

The visual strategy model: block types, ports, block library, graph validation, TypeScript conversion and example strategies.

## Exports / entry points

`BLOCK_LIBRARY`, `BlockPort`, `StrategyBlock`, `BlockConnection`, `StrategyGraph`, `BlockType`

## Audit notes

- Graph validation misses cycles, duplicate connections, required inputs and reachability.
- Example strategies are useful for demos but include placeholder blocks.
- `graphToTypescript` is not the same as the separate code generator; keep them consistent.

## Static signals

`any` annotations: **14**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

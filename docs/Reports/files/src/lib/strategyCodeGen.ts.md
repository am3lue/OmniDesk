# `src/lib/strategyCodeGen.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/strategyCodeGen.ts` |
| Type | `.ts` |
| Size | 7,883 bytes |
| Lines | 173 |
| Verdict | **Fail** — generated code does not run. |

## Purpose

Generates TypeScript source from a strategy graph. Several blocks are placeholders and the generated code has undefined references.

## Exports / entry points

`graphToTypescript`

## Key imports

- `{ StrategyGraph }` from `./strategyBuilder`
- `{ BLOCK_LIBRARY }` from `./strategyBuilder`

## Audit notes

- Generated code assigns to undeclared variables (`{ out } = ...`) in strict mode.
- Generated expressions reference `params.*`, but no `params` object is declared.
- FVG/IFVG blocks are explicit placeholders that return `false`/zero.
- No compile or execution test of generated code.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

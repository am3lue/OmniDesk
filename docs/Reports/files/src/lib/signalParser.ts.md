# `src/lib/signalParser.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/signalParser.ts` |
| Type | `.ts` |
| Size | 4,391 bytes |
| Lines | 134 |
| Verdict | **Partial** — see notes. |

## Purpose

A regex/heuristic parser that turns pasted trading text into a pair, direction, entry, targets, stop, status and confidence.

## Exports / entry points

`parseSignal`, `signalFromText`, `signalStats`

## Key imports

- `{ SignalItem, SignalMeta }` from `../types`
- `{ uid }` from `./format`

## Audit notes

- Regex parser is a reasonable demo but will misparse noisy chat text.
- Confidence is a hand-tuned additive score, not a calibrated probability.
- No unit tests for edge cases (multiple pairs, ranges, “buy” in commentary).
- `detectPair` can match a base/quote substring inside a longer token.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

# `src/lib/automation.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/lib/automation.ts` |
| Type | `.ts` |
| Size | 14,563 bytes |
| Lines | 463 |
| Verdict | **Partial** — risk sizing is better here than in manual orders; still paper-only. |

## Purpose

The autopilot rules engine: signal and agent rules, risk-based position sizing, signal/agent candidate selection, proposal construction and auto-trading settings.

## Exports / entry points

`defaultAutoSettings`, `loadAutoSettings`, `saveAutoSettings`, `loadAutoEvents`, `saveAutoEvents`, `loadPending`, `savePending`, `parseLevel`, `normalizePair`, `feedable`, `agentAccount`, `signalAccount`, `autoPositionCount`, `planNotional`, `signalCandidate`, `agentReads`, `AUTO_KEY`, `AUTO_EVENT_KEY`, `AUTO_PENDING_KEY`, `AGENT_UNIVERSE`, `AutoProposal`, `AutoEvent`, `SignalAutoRule`, `AgentAutoRule`

## Key imports

- `{ Candle, PaperAccount, Quote, SignalItem }` from `../types`
- `{ readMarket, type MarketRead }` from `./indicators`
- `{ metrics, priceOf }` from `./paper`
- `{ uid }` from `./format`

## Audit notes

- Risk-based sizing uses stop distance and `riskPerTradePct`, unlike manual orders. Good.
- `planNotional` clamps to max position and free margin.
- Demo signals can bypass drift checks by design; document this clearly.
- Kill switch defaults to paused, which is a safe default.
- No persistence validation for corrupted automation blobs.

## Static signals

`localStorage` uses: **6**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

# `src/pages/Agents.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/Agents.tsx` |
| Type | `.tsx` |
| Size | 14,605 bytes |
| Lines | 344 |
| Verdict | **Partial** — honest local preview, descriptive only. |

## Purpose

The OmniPilot agent console: nine agent descriptors, risk limits, status, and a local rule-based chat preview.

## Exports / entry points

`Agents`, `function`

## Key imports

- `{ useMemo, useRef, useState, type FormEvent }` from `react`
- `PageHead` from `../components/PageHead`
- `Badge` from `../components/Badge`
- `{ useApp }` from `../state/AppContext`
- `{ AgentInfo }` from `../types`
- `agentsData` from `../data/agents.json`

## Audit notes

- Clearly labeled as a local rule-based preview, not the Python orchestrator.
- Nine agent descriptors are descriptive, not running processes.
- Risk limits are displayed but not enforced by this page.
- The chat is a keyword router, not an LLM.

## Static signals

`any` annotations: **2**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

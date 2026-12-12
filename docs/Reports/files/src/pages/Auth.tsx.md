# `src/pages/Auth.tsx`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/pages/Auth.tsx` |
| Type | `.tsx` |
| Size | 3,881 bytes |
| Lines | 115 |
| Verdict | **Partial** — polished but unreachable. |

## Purpose

The email/password login and registration screen. It is unreachable while `DEMO_MODE` is true.

## Exports / entry points

`AuthPage`, `function`

## Key imports

- `{ useState }` from `react`
- `{ Mail, Lock, User, Eye, EyeOff, Loader2 }` from `lucide-react`
- `{ useAuth }` from `../state/AuthContext`
- `PageHead` from `../components/PageHead`
- `{ useApp }` from `../state/AppContext`

## Audit notes

- Polished form with labels, password visibility and error state.
- Unreachable while demo mode is on.
- No “forgot password”, MFA, terms or privacy notice.

## Static signals

`any` annotations: **1**

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

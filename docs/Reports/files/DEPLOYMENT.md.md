# `DEPLOYMENT.md`

> Part of the OmniDesk audit. See [AUDIT.md](../AUDIT.md) for the project verdict and [files/INDEX.md](INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `DEPLOYMENT.md` |
| Type | `.md` |
| Size | 4,910 bytes |
| Lines | 171 |
| Verdict | **Fail** — the deployment steps cannot produce the described login flow with the current code. |

## Purpose

A Vercel + Turso deployment walkthrough, including environment variables, a production checklist, and troubleshooting steps.

## Audit notes

- Says the deployed app should show a Login/Signup page. With `DEMO_MODE = true`, it never will.
- Lists a “CSP headers present” checklist item, but `vercel.json` defines no Content-Security-Policy.
- Assumes `api/` exists; the repository only has `api_backup/`.
- The Vercel env-var example includes a token-shaped string; do not reuse it.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../AUDIT.md)
- [Baby-mode topic pages](../baby/index.html)
- [File inventory](INDEX.md)

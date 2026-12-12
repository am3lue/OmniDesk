# `api_backup/lib/auth.ts`

> Part of the OmniDesk audit. See [AUDIT.md](../../../AUDIT.md) for the project verdict and [files/INDEX.md](../../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `api_backup/lib/auth.ts` |
| Type | `.ts` |
| Size | 2,530 bytes |
| Lines | 69 |
| Verdict | **Critical fail** — signature check is a tautology. |

## Purpose

The backup auth library: PBKDF2 password hashing, a simplified HMAC “JWT”, session cookie helpers and session verification.

## Exports / entry points

`hashPassword`, `verifyPassword`, `createSession`, `verifySession`, `setSessionCookie`, `clearSessionCookie`

## Key imports

- `crypto` from `crypto`

## Audit notes

- `if (signature !== signature)` is a tautology; any token with three parts is accepted.
- Use `crypto.timingSafeEqual` on equal-length buffers.
- PBKDF2-SHA256 100k is acceptable but blocking; prefer Argon2id/scrypt.
- No token revocation, rotation or `jti`.
- Session cookie is always `Secure`, which breaks local HTTP if demo mode is disabled.

## Static signals

`any` annotations: **3**

## Beginner explanation

This is the backup door lock. The check that is supposed to compare signatures compares the signature to itself, so it always says “yes”.

## Related

- [Project audit](../../../AUDIT.md)
- [Baby-mode topic pages](../../../baby/index.html)
- [File inventory](../../INDEX.md)

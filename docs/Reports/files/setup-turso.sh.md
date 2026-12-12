# `setup-turso.sh`

> Part of the OmniDesk audit. See [AUDIT.md](../AUDIT.md) for the project verdict and [files/INDEX.md](INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `setup-turso.sh` |
| Type | `.sh` |
| Size | 1,631 bytes |
| Lines | 63 |
| Verdict | **Partial** — works, but prints a non-expiring token and pipes curl to bash. |

## Purpose

A convenience script that installs the Turso CLI, logs in, creates the `omnidesk` database, generates a token and session secret, and applies `schema.sql`.

## Audit notes

- Generates a non-expiring token (`--expiration never`) and prints it to the terminal.
- Installs the Turso CLI via `curl | bash` without pinning a version or verifying a checksum.
- Applies the schema without checking for migration drift.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../AUDIT.md)
- [Baby-mode topic pages](../baby/index.html)
- [File inventory](INDEX.md)

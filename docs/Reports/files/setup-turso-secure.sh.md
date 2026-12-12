# `setup-turso-secure.sh`

> Part of the OmniDesk audit. See [AUDIT.md](../AUDIT.md) for the project verdict and [files/INDEX.md](INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `setup-turso-secure.sh` |
| Type | `.sh` |
| Size | 5,001 bytes |
| Lines | 157 |
| Verdict | **Partial** — better secret handling, still brittle parsing. |

## Purpose

A more careful Turso setup script that reads credentials from `.env`, masks them in output, and applies the schema.

## Audit notes

- Masks secrets in output, which is better than `setup-turso.sh`.
- Still assumes `.env` is the source of truth and does not verify file permissions.
- Uses `grep`/`cut` parsing of `.env`, which breaks on multiline values or `export` prefixes.

## Beginner explanation

In plain language: this file is part of the OmniDesk machine. Its job is described above; the audit notes explain where it helps and where it can hurt.

## Related

- [Project audit](../AUDIT.md)
- [Baby-mode topic pages](../baby/index.html)
- [File inventory](INDEX.md)

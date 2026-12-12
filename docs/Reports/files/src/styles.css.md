# `src/styles.css`

> Part of the OmniDesk audit. See [AUDIT.md](../../AUDIT.md) for the project verdict and [files/INDEX.md](../INDEX.md) for the full inventory.

| Field | Value |
|---|---|
| Path | `src/styles.css` |
| Type | `.css` |
| Size | 119,747 bytes |
| Lines | 6,840 |
| Verdict | **Pass** — consistent design system; mobile tables need work. |

## Purpose

The global design system and all page styles: variables, shell, sidebar, topbar, panels, tables, charts, modals, toasts, auth, desk, strategy builder, notifications and responsive rules.

## Audit notes

- Large but organized by feature. No CSS modules or scoping, so class collisions are possible.
- Many hard-coded colors alongside CSS variables; theme switching is incomplete.
- Responsive rules exist, but dense tables require horizontal scrolling on mobile.

## Beginner explanation

This is the paint and furniture for the whole app: colors, spacing, panels, tables and mobile layout.

## Related

- [Project audit](../../AUDIT.md)
- [Baby-mode topic pages](../../baby/index.html)
- [File inventory](../INDEX.md)

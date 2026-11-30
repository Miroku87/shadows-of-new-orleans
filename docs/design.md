# Design System

Shadows of New Orleans uses an Art Nouveau design system: a teal blackboard at night, gilt frames, brass plaques and ivory lettering in the style of the logo. There is a single dark theme (`night`); there is no light mode.

The browsable reference (tokens, live previews, guidelines per component) is the Design System artifact: https://claude.ai/artifact/2QWGL5L4rsdAVGSNVJu64z. That artifact is the source of truth for values; this document explains how the system is wired into the codebase.

## Files

| Path | Purpose |
| --- | --- |
| `src/styles/tokens.css` | Every design token as a CSS custom property on `:root`, plus `@font-face` rules |
| `src/styles/bootstrap_theme.css` | Maps the tokens onto Bootstrap 5.3 (`--bs-*` variables) and restyles Bootstrap components |
| `src/styles/ornaments.css` | Shared scooped-corner mask templates and the gradients used by plaques, frames and modals |
| `src/lib/components/ui/frame.svelte` | The gilt Art Nouveau frame |
| `src/lib/components/ui/divider.svelte` | Ornamental section divider |
| `src/lib/components/ui/vintage_title.svelte` | Display title with the hatched shadow |
| `static/fonts/` | Troemys Deco (display) and Troemys Ornaments (dividers) |
| `static/ui/backgrounds/teal-blackboard.avif` | Page texture at full resolution, with a WebP fallback beside it |
| `static/ui/logo/` | `logo-ivory.svg` (default, dark grounds) and `logo-black.svg` (light grounds) |

The global stylesheets are imported once, in `src/routes/+layout.svelte`, after Bootstrap.

## Rules for code

- Never write a hex color in a component. Use a token (`var(--gold)`) or a Bootstrap utility that maps to one (`text-body-secondary`, `text-danger`).
- Text is `--ink` on any surface, secondary text `--ink-muted`. Gold as text is always `--gold-light`.
- Surfaces step from `--ground` (page) to `--surface` (panels) to `--surface-raised` (menus, toasts); wells (inputs, tracks) use `--ground-deep`.
- Status colors (`--verdigris`, `--blood-text`, `--amber`, `--info`) always come with an icon or a word.
- Control borders use `--line-strong`; `--line` is for decorative hairlines only.
- Icons are Bootstrap Icons, colored with tokens.
- Custom classes from the design system are prefixed `sono-`.

## Typography

| Role | Family | Use |
| --- | --- | --- |
| `--font-display` | Troemys Deco | Place and page names, 48px or more, via `vintage_title.svelte` |
| `--font-ui` | Kurale | Titles below display size, buttons, labels, tabs, badges, numbers |
| `--font-body` | Cormorant Upright 500 | Descriptions, form input text; 18px default, never below 16px |
| `--font-reading` | System sans-serif 400 | Chat, board and private messages, and their editors: long text read for hours |
| `--font-ornament` | Troemys Ornaments | Divider flourishes only, always `aria-hidden` |

Kurale and Cormorant Upright come from Google Fonts; the two Troemys faces are self-hosted. Editors built on `quill_editor.svelte` take their face from `--editor-font` and `--editor-font-weight` (default: the body face).

## Shapes

- The recurring Art Nouveau shape is the scooped (concave) corner, drawn with CSS masks from one template in `ornaments.css` (`--scoop-fill` for filled shapes, `--scoop-line` for lines). No component uses images for its shape.
- Regular buttons are plaques with 8px scooped corners: gold (primary), silver (secondary), danger, ghost.
- Small buttons (`size="sm"`) are ribbons: a label between two rules with a diamond at each end. Plaques and ribbons never share a row.
- Icon-only buttons add the `btn-icon` class and become round medallions (40px, 32px with `size="sm"`): `--surface` fill, `--line-strong` edge, gold icon. Keep them in their own group.
- Modals have 28px scooped corners with a concentric inner line.
- The Frame has 40px scooped corners, a double gilt line and a dome crest; only its straight runs stretch, so it resizes in any direction.

## Chat channels

Each message type has its own fill, edge and voice in `src/lib/components/chat/chat.css`, so channels never look alike:

| Type | Look |
| --- | --- |
| Public action | `--surface` panel, `--line` edge, `--ink` text in the reading face |
| Out of game | no fill, dashed `--line-strong` edge, Kurale 15px in `--ink-muted` |
| Whisper | `--amber-tint` fill, dashed `--amber` edge |
| Master note | `--blood-tint` fill, `--blood` edge, centered |
| Dice roll | `--info-tint` fill, `--info` edge |
| Mention | `--gold-tint` fill, `--gold` edge on all sides (no side stripe) |

Inline markup: dialogue `--gold-light` italic, abilities `--amber`, items `--verdigris`, mentions `--info` underlined, free tags `--lilac`.

## Private messages

IN GIOCO and FUORI GIOCO conversations differ by a context color, defined once in `src/lib/components/private_messaging/message_context.css` as `pm-context--in_game` (gold) and `pm-context--off_game` (`--info`). Each class sets `--context-color`, `--context-text`, `--context-tint` and `--context-on`; components add the class for the conversation type and read the variables, never a literal color.

## Bootstrap mapping

The app keeps Bootstrap 5.3 and SvelteStrap; `useColorMode("dark")` sets `data-bs-theme="dark"`, and `bootstrap_theme.css` overrides the dark theme variables:

| Bootstrap | Token |
| --- | --- |
| `--bs-body-bg` | `--ground` |
| `--bs-body-color` | `--ink` |
| `--bs-secondary-color` | `--ink-muted` |
| `--bs-secondary-bg` | `--surface` |
| `--bs-tertiary-bg` | `--surface-raised` |
| `--bs-border-color` | `--line` |
| `--bs-primary`, `--bs-link-color` | `--gold`, `--link` |
| `--bs-danger`, `--bs-success`, `--bs-warning`, `--bs-info` | `--blood`, `--verdigris`, `--amber`, `--info` |
| `--bs-body-font-family` | `--font-body` |
| `--bs-border-radius`, `-sm`, `-lg` | `--radius-md`, `--radius-sm`, `--radius-lg` |

Component mapping: `.btn` to plaques and ribbons, `.form-control` / `.form-select` to fields, `.card` to panels, `.modal-content` to the scooped modal, `.toast` to toasts, `.badge` to badges, `.nav-tabs` to tabs, `.progress` to progress bars.

# Theming Guide

This repository uses a centralised, build-time colour configuration so you can change the colour scheme of the entire GitHub profile README from **one file**: [`theme.json`](./theme.json).

---

## Why build-time theming?

GitHub renders README images through its Camo proxy as sandboxed `<img>` elements (`default-src 'none'`). External CSS stylesheets, CSS variables across files, and runtime `fetch()` calls cannot be read inside those SVGs. To stay 100% compatible with GitHub while keeping a single source of truth:

- All static SVG sources live as tokenised templates in `templates/*.svg` using `{{token}}` placeholders (zero hardcoded hex colours).
- `scripts/theme.mjs` loads and resolves `theme.json`, including `@token` inheritance references and validation.
- `scripts/apply-theme.mjs` compiles `templates/*.svg` → `assets/*.svg`, re-themes `assets/stats.svg` and `assets/contrib.svg` in place (preserving live metrics offline), updates the `skillicons.dev` `theme` parameter in `README.md`, and rebuilds `assets/profile-avatar.svg`.
- `scripts/gen-stats.mjs` reads `theme.json` directly when regenerating `stats.svg` and `contrib.svg` from the GitHub GraphQL API.

---

## File Overview

| Path | Role |
| :--- | :--- |
| `theme.json` | Single source of truth for all colours and external icon theme settings |
| `templates/*.svg` | Parameterised SVG source templates (20 files) using `{{token}}` placeholders |
| `assets/*.svg` | Generated, GitHub-ready SVGs produced from `templates/*.svg` and `scripts/gen-stats.mjs` |
| `assets/profile-avatar.svg` | Self-contained animated avatar SVG built from `assets/profile-image.svg` + `assets/gautam-asset.png` |
| `assets/profile-avatar.png` | Static PNG fallback for `prefers-reduced-motion: reduce` |
| `scripts/theme.mjs` | Theme loader, `@token` resolver, cycle/hex validator, and template renderer |
| `scripts/apply-theme.mjs` | Applies `theme.json` across templates, `stats.svg`, `contrib.svg`, `README.md`, and `profile-avatar.svg` |
| `scripts/gen-stats.mjs` | Fetches live GitHub stats and renders themed `stats.svg` and `contrib.svg` |
| `scripts/build-profile-image.mjs` | Bundles `assets/gautam-asset.png` into `assets/profile-avatar.svg` |
| `.github/workflows/refresh-stats.yml` | Automatically applies `theme.json`, refreshes stats, and rebuilds the avatar on push/schedule |

---

## Colour Reference (`theme.json`)

Every colour value must be a valid hex colour (`#RGB`, `#RGBA`, `#RRGGBB`, or `#RRGGBBAA`) **or** an `@token` reference pointing to another key inside `colors`.

### Core Palette (controls the whole repo at once)

| Key | Default | Controls |
| :--- | :--- | :--- |
| `colors.primary` | `#C1121F` | Primary accent across banner, section plates, cards, buttons, scribbles, sigil, stats, and contribution graph |
| `colors.secondary` | `#8C8378` | Secondary accent token (available for references) |
| `colors.background` | `#0A0807` | Main card/banner/motto background |
| `colors.surface` | `#0A0807` | Component surface fills (cards, buttons, badges, sigil, charts) |
| `colors.text` | `#E8E1D5` | Primary headings, titles, values, monograms, and subtle divider rules |
| `colors.textMuted` | `#8C8378` | Subtitles, descriptions, tags, timestamps, and axis labels |
| `colors.accent` | `#C1121F` | General accent alias |
| `colors.border` | `#231A18` | Outer card, banner, motto, badge, and sigil borders |
| `colors.divider` | `#231A18` | Internal horizontal/vertical separator lines |
| `colors.gridLine` | `#231A18` | Banner background grid pattern |
| `colors.glow` | `@primary` | Radial glow colour inside banner and motto cards |
| `colors.glowFade` | `@background` | Outer fade colour of banner and motto radial glows |

### Component Overrides

Each section inherits from the core palette via `@token` references by default, so you only need to change them when you want per-component customisation:

- `colors.banner.*` — `background`, `border`, `grid`, `glow`, `glowFade`, `accent`, `title`, `subtitle`, `divider`, `emblemRing`, `emblemAccent`, `emblemInnerRing`, `emblemFill`, `emblemText`, `badgeBackground`, `badgeBorder`, `badgeDot`, `badgeText`, `bottomBar`
- `colors.plate.*` — `eyebrow`, `title`, `rule`, `diamond`
- `colors.motto.*` — `background`, `border`, `glow`, `glowFade`, `accentBar`, `cornerMark`, `quote`, `attribution`, `divider`, `subtitle`, `separator`, `crestRing`, `crestAccent`, `crestInnerRing`, `shieldFill`, `shieldStroke`, `monogram`
- `colors.card.*` — `background`, `border`, `accentBar`, `eyebrow`, `language`, `title`, `description`, `divider`, `tags`, `action`
- `colors.button.*` — `background`, `border`, `accent`, `text`
- `colors.scribble.*` — `stroke`, `text`
- `colors.sigil.*` — `background`, `border`, `ring`, `shieldFill`, `shieldStroke`, `monogram`
- `colors.stats.*` — `background`, `border`, `label`, `value`, `divider`, `stamp`, `bottomBar`
- `colors.contrib.*` — `background`, `border`, `title`, `subtitle`, `stamp`, `gridLine`, `axisLine`, `areaStart`, `areaEnd`, `line`, `monthLabel`, `bottomBar`
- `colors.interactive.*` — `link`, `hover`, `focus` (reserved tokens for interactive styling / future extensions; note GitHub README SVGs loaded via `<img>` do not support CSS hover states)
- `colors.avatar.*` — Animated orbital avatar palette (`backdropCenter`, `backdropMid`, `backdropEdge`, `photoBackingStart`, `photoBackingEnd`, `outerRingFill`, `outerRingStroke`, `innerBezel`, `accentRing`, `softGlow`, `orbitStart`, `orbitPrimary`, `orbitHighlight`, `particle`). These default to the original neon-crimson avatar hues; set them to `@primary`, `@background`, etc. to make the avatar track your core palette automatically.

### External Settings

- `external.skillIconsTheme` — `"dark"` or `"light"`, applied to the `skillicons.dev` URL in `README.md`.

---

## How to Change the Theme

1. Edit [`theme.json`](./theme.json). For example, to switch to a **Cyber Cyan** palette:

   ```json
   "primary": "#00B4D8",
   "secondary": "#8D99AE",
   "background": "#0B132B",
   "surface": "#0B132B",
   "text": "#E0FBFC",
   "textMuted": "#8D99AE",
   "accent": "#00B4D8",
   "border": "#1C2541",
   "divider": "#1C2541",
   "gridLine": "#1C2541"
   ```

   To match the animated avatar orbits and glow too, point `colors.avatar.*` at `@primary` or custom cyan hex shades.

2. Rebuild all assets locally:

   ```bash
   node scripts/apply-theme.mjs
   ```

   Optional flags:
   - `--theme path/to/other-theme.json` — preview an alternate theme file without modifying `theme.json`.
   - `--skip-avatar` — skip rebuilding `assets/profile-avatar.svg` (useful when `ffmpeg` is not installed).

3. Run the verification tests:

   ```bash
   node --test scripts/*.test.mjs
   ```

4. *(Optional)* If you changed `colors.avatar.*`, regenerate `assets/profile-avatar.png` from `assets/profile-avatar.svg` so the `prefers-reduced-motion` static fallback matches the new avatar colours.

5. Commit and push — GitHub Actions (`.github/workflows/refresh-stats.yml`) also runs `node scripts/apply-theme.mjs --skip-avatar`, `node scripts/gen-stats.mjs`, and `node scripts/build-profile-image.mjs` automatically on every push to `main` and hourly schedule.

---

## Adding or Editing an SVG

1. Edit the source template in `templates/<name>.svg`, using `{{section.key}}` placeholders instead of raw hex colours.
2. Run `node scripts/apply-theme.mjs` to regenerate `assets/<name>.svg`.
3. Run `node --test scripts/*.test.mjs` — the test suite verifies that no template contains hardcoded hex colours and no rendered SVG contains unresolved `{{...}}` placeholders.

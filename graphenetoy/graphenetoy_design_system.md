---
name: "Graphene Toys — Playful Precision"
description: "A warm, cheerful family toy marketplace design system for Graphene Toys combining cream-tinted surfaces, crisp geometric typography, and playful Toy-Box Blue, Cherry Red, and Playroom Green accents."
---

## Overview

Graphene Toys is a modern family toy marketplace built for parents, gift buyers, and curious kids of all ages. The design system balances **airy clarity** with **playful warmth**: generous negative space prevents the storefront from feeling crowded, while vibrant Toy-Box Blue, Cherry Red, and Playroom Green accents—drawn directly from the Graphene Toys logo—guide shoppers effortlessly through age groups, toy categories, and account flows. Surfaces stay warm, bright, and gallery-like so product photography and illustrated characters take center stage.

## Colors

The palette pairs a confident **Toy-Box Blue** primary (`#005DA8`) with a cheerful **Cherry Red** secondary (`#D9231B` / `#FFE4DF`) for promotional highlights, gift badges, and wishlist indicators, and a **Playroom Green** tertiary (`#16742E`) for STEM, stock status, and age-milestone callouts. Surfaces use warm cream off-whites (`#FFFBF2`, `#FDF3DF`, `#FFFFFF`) paired with **Deep Navy** (`#0A2540`) ink for crisp contrast and zero harshness.

- **Primary:** Core brand actions — Add to Bag, primary CTAs, active category pills, and navigation focus states.
- **Secondary:** Promotional tags, limited-edition drops, gift cards, and wishlist/favorite indicators.
- **Tertiary:** Educational, STEM, in-stock status, and age-milestone badges.
- **Surface tiers:** Tonal elevation from `#FFFBF2` warm cream page ground to `#FFFFFF` product cards and `#FDF3DF` category tiles, framed by `#E5D7BC` hairlines.

```yaml
colors:
  success: "#16742E"
  warning: "#B45309"
  light:
    primary: "#005DA8"
    on-primary: "#FFFFFF"
    primary-container: "#004682"
    on-primary-container: "#FFFFFF"
    secondary: "#D9231B"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFE4DF"
    on-secondary-container: "#8F140E"
    tertiary: "#16742E"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#046B26"
    on-tertiary-container: "#8FE994"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFFBF2"
    on-background: "#0A2540"
    surface: "#FFFBF2"
    surface-dim: "#EADCC0"
    surface-bright: "#FFFBF2"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FDF3DF"
    surface-container: "#F8E8C8"
    surface-container-high: "#F2DFBA"
    surface-container-highest: "#EAD4AA"
    on-surface: "#0A2540"
    surface-variant: "#F8E8C8"
    on-surface-variant: "#3D4F63"
    outline: "#6E7A8A"
    outline-variant: "#E5D7BC"
    inverse-surface: "#0A2540"
    inverse-on-surface: "#FFFBF2"
    inverse-primary: "#A4C9FF"
  dark:
    primary: "#A4C9FF"
    on-primary: "#00315D"
    primary-container: "#005DA8"
    on-primary-container: "#BDD6FF"
    secondary: "#FFB4A9"
    on-secondary: "#690002"
    secondary-container: "#BB0107"
    on-secondary-container: "#FFC8C0"
    tertiary: "#81DA87"
    on-tertiary: "#003910"
    tertiary-container: "#046B26"
    on-tertiary-container: "#8FE994"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#14140F"
    on-background: "#E6E2D9"
    surface: "#14140F"
    surface-dim: "#14140F"
    surface-bright: "#3A3933"
    surface-container-lowest: "#0F0E0A"
    surface-container-low: "#1C1C17"
    surface-container: "#20201A"
    surface-container-high: "#2B2A25"
    surface-container-highest: "#36352F"
    on-surface: "#E6E2D9"
    surface-variant: "#414751"
    on-surface-variant: "#C1C7D3"
    outline: "#8B919C"
    outline-variant: "#414751"
    inverse-surface: "#E6E2D9"
    inverse-on-surface: "#31312B"
    inverse-primary: "#0860AB"
```

## Typography

**Wix Madefor Display** brings geometric clarity and friendly character to hero headlines and section titles. **Instrument Sans** handles product descriptions, navigation, and UI controls with high legibility at small sizes. **Source Code Pro** is reserved for tabular prices, SKU codes, and age-range badges.

```yaml
typography:
  display-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Wix Madefor Display"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop storefronts use a **12-column centered container** (`max-w-7xl` / `1280px`) with generous outer margins (`32px`) and `24px` grid gutters. Sections breathe with `48px` to `64px` vertical spacing so no two product grids crowd each other. Mobile views collapse to a single-column or 2-column product grid with `16px` page margins.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  section-lg: 64px
  page-margin: 32px
```

## Elevation & Depth

Hierarchy relies on **tonal surface layering** rather than heavy drop shadows. Product cards sit on pure `#FFFFFF` (`surface-container-lowest`) over the warm `#FFFBF2` (`surface`) canvas, separated by subtle `1px` `outline-variant` hairlines (`#E5D7BC` at low visual weight) and soft hover elevation. Modals and cart drawers use a crisp `1px` border plus a diffused ambient shadow tinted toward `#0A2540`.

## Shapes

Corners are **softly rounded** to feel approachable and toy-friendly without looking childish. Interactive buttons and age-filter pills use full pill radii (`9999px`) or `12px` (`md`), while product cards and editorial banners use `16px` (`lg`) and `24px` (`xl`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel snappy and tactile. Button hovers, wishlist toggles, and category filter pills transition color and scale within `120ms`, while product card image zooms and drawer entrances decelerate smoothly over `240ms`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  card-hover:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Copy is **warm, clear, and parent-helpful** — never loud or sales-gimmicky. Headings use sentence case (`Shop by age`, `Built for curious hands`). Product titles stay concise (2–4 words) paired with a single age-range pill (`Ages 6–8`) and a clean price (`$34.00`). Action labels use clear verbs (`Add to cart`, `Explore STEM`, `View all toys`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html`: `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html`: `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html`: `chip-action`, `chip-input`, `chip-with-icon`
- **Searchbar** → `@components/searchbar.html`: `searchbar-standard`, `searchbar-with-suggestions`

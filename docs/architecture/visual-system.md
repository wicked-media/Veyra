# Visual system

Veyra uses an editorial visual language: a warm paper-like canvas, a deep navy sidebar, teal
accents, serif display headings and restrained motion. It applies to every signed-in page and to
the sign-in page, in light and dark themes.

The system is implemented in `apps/web/app/globals.css`, `apps/web/app/layout.tsx`,
`packages/ui/src` and `apps/web/components/shell`. The decision record is
[ADR 0010](../decisions/0010-visual-system.md).

## 1. Direction

- **Editorial, not generic admin.** Warm cream canvas, deep ink/navy sidebar, teal gradients and
  serif display headings give the product a firm-facing, considered character.
- **Soft depth.** Cards use a double bezel: a tinted outer ring with padding around an inner
  surface, with a soft inset top highlight and a diffuse shadow. Avoid plain 1px borders and harsh
  shadows.
- **Quiet motion.** Transitions are short and eased. Motion is decorative and never hides content
  or blocks input.
- **Film grain.** A fixed `.grain-overlay` layer adds a subtle texture above the page. It is
  `pointer-events: none`, `aria-hidden`, and never attached to scrolling content.

## 2. Typography

| Role | Family | CSS variable | Tailwind utility | Use |
| --- | --- | --- | --- | --- |
| Body | Plus Jakarta Sans | `--font-body` | `font-sans` | UI text, forms, tables, navigation |
| Display | Instrument Serif | `--font-serif` | `font-display` | Page titles, stat values, sign-in headline, brand wordmark |
| Mono | JetBrains Mono | `--font-mono-code` | `font-mono` | Matter numbers, keyboard hints, demo credentials |

Fonts are loaded in `apps/web/app/layout.tsx` with `next/font/google` (`display: "swap"`, Latin
subset). Next.js downloads the font files at build time and serves them from the app origin, so the
browser makes no request to Google. Do not add Inter, Roboto, Arial, Open Sans or Helvetica.
Fallbacks are the system UI font, Georgia/Iowan Old Style and the system mono font.

`next/font/google` needs outbound HTTPS during install or build when the cache is cold. See the
[local development runbook](../runbooks/local-development.md#troubleshooting).

## 3. Colour tokens

Tokens are CSS variables on `:root` and `.dark` in `apps/web/app/globals.css`, mapped to Tailwind
theme tokens with `@theme inline`. `globals.css` is the source of truth; update this table when
tokens change.

| Token | Light | Dark | Tailwind examples | Use |
| --- | --- | --- | --- | --- |
| `--canvas` | `#f5f1e8` | `#091216` | `bg-canvas` | Page background |
| `--surface` | `#fffdf9` | `#101c21` | `bg-surface` | Cards, panels, inputs |
| `--surface-raised` | `#ffffff` | `#15252b` | `bg-surface-raised` | Raised elements such as the active matter tab |
| `--ink` | `#14232b` | `#eef0e8` | `text-ink` | Primary text |
| `--muted` | `#58666c` | `#a4b1af` | `text-muted` | Secondary text |
| `--faint` | `#8a938f` | `#7d8c8b` | `text-faint` | Labels and metadata |
| `--line` | `#e5ddd0` | `#1e2e33` | `border-line` | Dividers and soft borders |
| `--line-strong` | `#ccc2b1` | `#2c4046` | `border-line-strong` | Hover borders |
| `--teal` | `#1e9b84` | `#43c9ae` | `bg-teal-500`, `text-teal-500` | Primary accent |
| `--teal-strong` | `#127664` | `#7ae3cd` | `text-teal-600` | Accent text on light surfaces |
| `--sidebar` | `#0a1a21` | `#061015` | `bg-sidebar` | Sidebar and sign-in panel |
| `--sidebar-line` | `#223b44` | `#1b3038` | CSS variable only | Sidebar scrollbar |
| `--sidebar-ink` | `#f4f0e7` | `#f1f0e9` | `text-sidebar-ink` | Sidebar primary text |
| `--sidebar-muted` | `#98aaae` | `#8b9ea3` | `text-sidebar-muted` | Sidebar secondary text |
| `--positive` | `#17785c` | `#4bd0a8` | `text-positive` | Success |
| `--warning` | `#a86a12` | `#e3ad5b` | `text-warning` | Warning |
| `--danger` | `#b83b34` | `#ef827c` | `text-danger` | Error and destructive actions |
| `--info` | `#2c678f` | `#80bae0` | `text-info` | Informational |
| `--ring` | `rgba(30, 155, 132, 0.42)` | `rgba(67, 201, 174, 0.4)` | — | Focus ring |

Two fixed brand colours are available in both themes: `teal-400` (`#4ad3b7`) for accents on dark
surfaces and `navy-950` (`#061218`) for dark text on teal buttons and modal overlays.

Use semantic utilities (`bg-surface`, `text-ink`, `text-muted`, `border-line`) instead of raw hex
values. Raw colours are allowed only inside gradients, shadows, decorative glows and translucent
white or navy overlays on dark or glass surfaces.

## 4. Theme and dark mode

- The `.dark` class on `<html>` switches the token set and sets `color-scheme` for native controls.
- An inline script in the root layout reads `localStorage["veyra-theme"]` and falls back to
  `prefers-color-scheme` before first paint, so the page does not flash the wrong theme.
- `ThemeToggle` in the topbar flips the class and stores the choice. Storage failures are ignored.
- `viewport.themeColor` matches the canvas colour in both themes.
- Check every UI change in both themes.

## 5. Shape, depth and components

- **Cards** use the double bezel: an outer tinted ring with padding and an inner surface with
  rounded corners, a soft inset top highlight and a diffuse shadow (`Card`, `StatCard`,
  `EmptyState`).
- **Buttons** are pill-shaped (`rounded-full`) with an optional nested trailing icon in a circular
  chip. Shared classes live in `packages/ui/src/button.tsx`: `buttonBase`, `buttonVariants`,
  `buttonSizes` and `trailingIconClass`. `LinkButton` reuses them.
- **Inputs** use `rounded-xl`, a translucent canvas fill, a teal focus ring and a custom select
  chevron. Labels are small uppercase text with wide tracking.
- **Badges** are pills with tone variants (`neutral`, `teal`, `amber`, `red`, `blue`, `slate`) and
  an optional pulsing dot.
- **Icons** are Lucide icons with a global stroke width of 1.5 (`.lucide`). Do not use thick icons.
- **Tables** use `.table-shell`: uppercase micro-labels, row hover, soft dividers and 10px cell
  padding at 640px and below.
- **Shell**: a floating glass topbar (`rounded-full`, `backdrop-blur-xl`), a floating navy sidebar
  with rounded corners, a command palette on `⌘K` / `Ctrl+K`, and a skip link to `#main`.
- **Sign-in**: a split layout with a navy editorial panel on `lg` and wider screens, and a
  double-bezel form card on the right. Small screens show the brand lockup above the form.

## 6. Motion

- Interaction easing: `cubic-bezier(0.32, 0.72, 0, 1)`.
- Reveal easing: `cubic-bezier(0.22, 1, 0.36, 1)`.
- Loop easing: `cubic-bezier(0.45, 0, 0.55, 1)`.
- Named animations in `globals.css`: `page-enter`, `rise-in`, `fade-in`, `palette-in`, `menu-in`,
  `drift`, `drift-alt` and `pulse-soft`.
- `.reveal` uses `animation-timeline: view()` where supported and falls back to a mount animation.
- Prefer `transform`, `opacity` and `filter` for animation. Colour, background, border and shadow
  transitions are used for hover and focus states. The sidebar collapse animates `width` and the
  content `padding` on desktop; keep new layout animation rare.
- `prefers-reduced-motion: reduce` collapses animation and transition durations.
- The matter tab indicator uses the Web Animations API and skips motion when reduced motion is set.

## 7. Responsive rules

- Mobile-first. No page has horizontal overflow at the widths checked: 320, 390, 768, 1024, 1280
  and 1440px.
- Tables: give the primary cell `w-full max-w-0` so truncation works. Hide secondary columns at
  breakpoints (`hidden sm:table-cell`, `hidden xl:table-cell`, `hidden 2xl:table-cell`). Tasks and
  documents repeat essential context under the primary cell on small screens.
- Tasks and admin members stack the table above the forms below `lg`. Documents shows the list
  full width with the upload card below it at every width (`max-w-2xl`).
- The roles permission matrix scrolls horizontally inside its card. The permission column is sticky
  (`w-44 min-w-44`).
- The topbar search hides its placeholder below 360px and stays icon-only.
- Grid children get `min-width: 0` so wide tables scroll inside their card instead of widening the
  page.
- The document list has no `overflow-x-auto` wrapper, so the "New version" popover is not clipped.

## 8. Accessibility

- `:focus-visible` uses a 2px teal outline with a 2px offset. Buttons and inputs add a teal ring.
- The shell has a skip link to `#main`, `aria-current` on the active navigation item, and
  `aria-expanded` / `aria-controls` on the mobile menu button.
- Topbar menus close on Escape and on an outside click. The command palette closes on Escape, the
  overlay or the close button, supports arrow keys and Enter, and locks the page scroll while open.
  The mobile sidebar drawer closes on the overlay or the close button.
- Decorative layers (grain, glows, grid texture) are `aria-hidden` and `pointer-events: none`.
- Reduced motion is respected.
- Keep text contrast: use `text-ink` or `text-muted` on `bg-surface` and `bg-canvas`; do not place
  muted text on teal.

## 9. Where to change it

| Area | Files |
| --- | --- |
| Tokens, keyframes, table and utility classes | `apps/web/app/globals.css` |
| Fonts, metadata, theme bootstrap | `apps/web/app/layout.tsx` |
| Primitives | `packages/ui/src/` (`button.tsx`, `card.tsx`, `badge.tsx`, `input.tsx`, `page-header.tsx`, `stat.tsx`, `empty-state.tsx`) |
| Shell | `apps/web/components/shell/` (`app-shell.tsx`, `sidebar.tsx`, `topbar.tsx`, `command-palette.tsx`, `nav.ts`), `theme-toggle.tsx`, `brand.tsx`, `matter-tabs.tsx` |
| Pages | `apps/web/app/(app)/` and `apps/web/app/(auth)/sign-in/page.tsx` |

## 10. Verification

Run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build`. For visible changes, check the
affected pages in a browser in light and dark themes at mobile (320–390px), tablet (768px) and
desktop (1024–1440px) widths. Confirm there is no page-level horizontal overflow and no clipped
controls.

There is no automated browser end-to-end suite yet; see `tests/e2e/README.md`.

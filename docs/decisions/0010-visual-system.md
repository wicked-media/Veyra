# ADR 0010: Editorial visual system

**Status:** Accepted.

## Context

The first UI used a compact, neutral Tailwind look: system fonts, thin borders and small radii. It
worked, but it read as a generic admin template and did not reflect the firm-facing, editorial
character the product needs. The redesign had to keep semantic tokens, dark mode, accessibility,
no runtime third-party requests and the existing component boundaries.

## Decision

1. **Adopt an editorial direction.** Warm cream canvas, deep navy sidebar, teal accents, serif
   display headings and a fixed film-grain overlay.
2. **Use three self-hosted typefaces.** Plus Jakarta Sans for body text, Instrument Serif for
   display headings and JetBrains Mono for references, loaded through `next/font/google`. Next.js
   downloads the files at build time and serves them from the app origin. Do not use Inter, Roboto,
   Arial, Open Sans or Helvetica.
3. **Keep colour semantic.** Tokens are CSS variables on `:root` and `.dark` in
   `apps/web/app/globals.css`, mapped through `@theme inline`. Dark mode is the `.dark` class on
   `<html>`, set before first paint from `localStorage["veyra-theme"]` or the system preference.
4. **Use the shared shape language.** Double-bezel cards, pill buttons with a nested trailing icon,
   a floating glass topbar, a floating navy sidebar and a command palette.
5. **Use restrained motion.** Custom cubic-bezier easing, scroll-driven reveals where supported,
   and a `prefers-reduced-motion` fallback.
6. **Keep the boundaries.** Primitives stay in `packages/ui`, shell components in
   `apps/web/components/shell`, and tokens in `apps/web/app/globals.css`.

The full reference, including token values and responsive rules, is
[the visual system guide](../architecture/visual-system.md).

## Consequences

- Builds need outbound HTTPS to fetch the fonts when the cache is cold. An offline build fails
  until the fonts are cached or the network is available.
- The CSS bundle grows slightly for `@font-face` rules, keyframes and utilities; the font files are
  separate static assets.
- Every UI change must be checked in both themes and at mobile and desktop widths.
- Motion is decorative. Content stays readable with reduced motion, and the layout does not depend
  on animation.
- Authorisation, data and API behaviour do not change.
- Reverting to system fonts is a change in two files (`layout.tsx` and `globals.css`); changing the
  palette is a change in `globals.css` alone. Every page depends on the tokens, so treat either as
  a design decision.

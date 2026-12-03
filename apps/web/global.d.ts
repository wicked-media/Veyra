// TypeScript 6 enables `noUncheckedSideEffectImports`, and Next.js ships no type
// declaration for plain `.css` imports (`app/layout.tsx` imports one). Declaring
// the pattern keeps the stricter check for every other specifier, which turning
// `noUncheckedSideEffectImports` off would forfeit.
declare module "*.css";

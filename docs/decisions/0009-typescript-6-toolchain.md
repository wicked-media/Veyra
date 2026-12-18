# ADR 0009: TypeScript 6 toolchain

**Status:** Accepted.

## Context

The workspace pinned TypeScript 5.9.3. TypeScript 6.0 changes three defaults that a major-version
bump silently inherits:

- `types` defaults to `[]` instead of every package visible under `node_modules/@types`, so ambient
  Node globals (`process`, `Buffer`) are no longer implicit.
- `noUncheckedSideEffectImports` is enabled, so a bare `import "./globals.css"` must resolve to a
  declaration.
- `baseUrl` is deprecated (`TS5101`).

On 6.0.3 the typecheck failed from the first project onwards with 17 `TS2591` "Cannot find name
'process'" errors across four packages, and `apps/web` additionally failed with `TS5101` (`baseUrl`)
and `TS2882` (the `globals.css` side-effect import). `typescript-eslint@8.74.0` declares
`typescript >=4.8.4 <6.1.0`, so 6.0 is inside the supported range.

## Decision

1. **Node types are declared once**, as `"types": ["node"]` in `tsconfig.base.json`. `node` is the
   only `@types` package in the workspace, so this reproduces TypeScript 5 behaviour rather than
   widening it, and generalises the declaration `apps/worker` already made locally. `@types/node`
   stays a root dependency, which is how `apps/worker`, `packages/core` and `packages/database`
   already resolve it.
2. **`baseUrl` is removed** rather than silenced with `ignoreDeprecations`. `apps/web`'s `paths`
   mappings are already tsconfig-relative, and its `@/*` alias remains in use across 54 files.
3. **Plain CSS imports are declared**, not unchecked: `apps/web/global.d.ts` declares `*.css` and
   keeps `noUncheckedSideEffectImports` enforced for every other specifier. Next.js ships no CSS
   type declarations, so the alternative was disabling the check wholesale.
4. **TypeScript 6 lands separately from Next.js 16.** A config-only upgrade with no runtime change
   can be bisected on its own; the Next.js 16 migration (Turbopack, `middleware` → `proxy`) is
   verified on top of it so any regression is attributable.

## Consequences

- `packages/ui` and `packages/contracts` now see Node globals they do not use. `types` controls
  ambient globals only — denying browser code access to `process` is a lint rule
  (`no-restricted-globals`), not a tsconfig setting, so the guard belongs there.
- Four packages that reference `process` rely on the root `@types/node` rather than declaring it.
  This matches the existing `worker`/`core`/`database` pattern but remains a phantom dependency to
  fix workspace-wide.
- TypeScript 6.1 will require a `typescript-eslint` bump before it can be adopted.
- The Next.js 16 migration that this ADR kept separate is recorded in
  [ADR 0011](0011-nextjs-16-turbopack.md).
- Dependency upgrades continue to be verified individually: a frozen install plus typecheck, lint,
  tests and build in a throwaway worktree, with CI and CodeQL green before merge.

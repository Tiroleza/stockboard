---
name: web scaffold baseline
description: Vite + React + TypeScript frontend scaffolded in web/ — confirmed compiling cleanly with npm run build
type: project
---

Frontend scaffold created inside `web/` (not `apps/web/` as ADR-003 describes — actual directory is `web/`):
- Vite v8 + React 19 + TypeScript 5.9, package name `@stockboard/web`
- Tailwind CSS v3.4 (v4 was initially installed by npm — must install `tailwindcss@3` explicitly)
- React Router DOM v7 (react-router-dom@7 — task specified v6 but npm resolved v7; API is compatible for basic usage)
- shadcn/ui configured via `components.json` (manual setup, not via `npx shadcn@latest init` which is interactive)
- `@` alias configured in both `vite.config.ts` and `tsconfig.app.json` `paths`
- `src/lib/utils.ts` created with `cn()` helper (clsx + tailwind-merge)
- `src/index.css` contains only Tailwind directives
- Scripts: `dev`, `build`, `typecheck`, `lint`, `preview`

**Why:** Monorepo uses flat `api/` and `web/` layout rather than `apps/api` / `apps/web` as stated in ADR-003 — this is the current project state.

**How to apply:** When adding shadcn/ui components, use `npx shadcn@latest add <component>` from inside `web/`. Tailwind classes and design tokens live in `src/index.css`. The `@/` alias resolves to `src/`.

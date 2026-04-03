---
name: Project Setup — shadcn and Tailwind
description: shadcn CLI installs to a literal @ folder (not src/) when alias is @; must move files manually. Tailwind config needs CSS var extension block for shadcn tokens.
type: project
---

**shadcn CLI alias resolution bug:** When running `npx shadcn@latest add ...` in the web package, the CLI creates a literal `@/` directory at the web root instead of resolving the `@` path alias to `src/`. Files must be moved from `web/@/components/ui/` to `web/src/components/ui/` after install, then delete the `@` folder.

**Why:** The shadcn CLI does not read Vite's resolve.alias config — it treats `@` as a literal path prefix.

**How to apply:** After every `npx shadcn@latest add` run, check if a `web/@/` directory was created and move components to the correct location.

---

**Tailwind config for shadcn design tokens:** shadcn requires the Tailwind config to extend colors with CSS variable references (e.g., `primary: 'hsl(var(--primary))'`) and borderRadius with `var(--radius)`. The out-of-box `tailwind.config.js` does not have these — must be added manually.

**index.css** must define the full set of CSS custom properties under `@layer base { :root { ... } }` for shadcn components to render correctly. The base set: background, foreground, card, popover, primary, secondary, muted, accent, destructive, border, input, ring, radius.

**Why:** shadcn component classes like `bg-primary`, `text-muted-foreground`, `border-border` all depend on these Tailwind color extensions resolving to CSS variables.

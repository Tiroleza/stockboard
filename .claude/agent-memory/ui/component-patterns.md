---
name: Component Patterns — Auth, Layout Shell, Protected Routes
description: Established patterns for auth forms, AppLayout with responsive sidebar, and ProtectedRoute.
type: project
---

## Auth Forms (LoginPage, RegisterPage)

- Use shadcn Form + FormField + FormControl + FormMessage wrapping react-hook-form fields.
- Error handling: catch axios errors, inspect `error.response.status`, map to user-friendly strings from `STRINGS` — never display raw error objects.
- Server errors rendered as `<p role="alert" className="text-sm font-medium text-destructive">`.
- Loading state: button `disabled={isSubmitting}` with text from STRINGS (e.g. "Entrando...").
- API response envelope format (ADR-014): `data.data.user` and `data.data.accessToken`.

## AppLayout (Layout Shell)

- Desktop: fixed sidebar at `w-[var(--sidebar-width)]` (240px via CSS token), main content area fills remaining width.
- Mobile: sidebar hidden, triggered via shadcn Sheet (side="left"), hamburger button in Topbar.
- CSS token `--sidebar-width: 240px` defined in index.css :root.

## ProtectedRoute

- Reads `user` from Zustand auth store; redirects to `/login` if null.
- Wraps `<AppLayout>` as a nested outlet pattern: `<ProtectedRoute> -> <AppLayout> -> <DashboardPage>`.

## Routing (App.tsx)

- Auth pages (Login, Register) are in the initial bundle — still wrapped in `React.lazy` for consistent code-splitting, which is acceptable.
- Dashboard and all future routes: `React.lazy` + single top-level `<Suspense fallback={<GlobalFallback />}>`.
- Wildcard `*` redirects to `/` (which redirects to login if unauthenticated via ProtectedRoute).

## String Externalization

- All user-facing text lives in `src/lib/constants/strings.ts` as the `STRINGS` const object.
- File is a Vite-tracked module — tree-shaken per page, gets its own chunk in the bundle.

## Zustand Auth Store

- Persisted to localStorage via `persist` middleware under key `auth-storage`.
- Stores: `user` (id, email, role, tenantId), `accessToken`.
- Refresh token is NOT stored in JS — it lives in an HTTP-only cookie (ADR-007 compliance).

# AGENTS.md

## Project

Next.js 16 App Router admin panel for DigitalServices: TypeScript (strict), Tailwind CSS v4 (CSS-first), Supabase (Auth/DB/Storage/RLS), TanStack Query, React Hook Form + Zod. Code, identifiers, file names and UI copy are in Spanish; keep that convention.

## Commands

- `npm install` then `npm run dev` (Turbopack, default port 3000).
- `npm run typecheck` — `tsc --noEmit`. Passes on the current tree.
- `npm run lint` — `eslint .`. Single file: `npx eslint src/path/file.tsx`.
- `npm run build` / `npm run start` for production.
- No test runner, test script, CI, or pre-commit config exists. Verify with typecheck plus a focused manual check; do not add test tooling unless asked.
- At time of writing, `npm run lint` already fails on pre-existing issues (13 errors) in `src/features/liquidaciones/{services,components}` and `src/features/tandas/forms/tanda-cursos-form.tsx` (`any`, set-state-in-effect). Don't report these as regressions from your change.

## Environment and Supabase

- `.env` is needed but gitignored; the README's `.env.example` does not exist. Required: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_URL_APLICACION`. Optional logo URLs: `NEXT_PUBLIC_LOGO_CLARO_URL`, `NEXT_PUBLIC_LOGO_OSCURO_URL`.
- Schema is applied manually in the Supabase dashboard; there is no Supabase CLI config or seed script. Run `supabase/migrations/001_esquema_inicial.sql` first, then `supabase/migrations/fix_rls_policies.sql` (the second replaces/extends RLS policies and adds RLS helper functions).
- Client selection matters:
  - `crearClienteNavegador()` (`src/lib/supabase/cliente.ts`) — browser, anon key, subject to RLS, singleton.
  - `crearClienteServidor()` (`src/lib/supabase/servidor.ts`) — Server Components/route handlers, cookie session.
  - `crearClienteAdministrativo()` (`src/lib/supabase/admin.ts`) — service role, bypasses RLS. Server-only; never import it into a `"use client"` module.
- Auth flow is validated server-side: login calls `/api/auth/perfil`, which reads `public.usuarios` with the admin client. The dashboard layout also re-reads the profile from `public.usuarios` using the admin client. Keep `src/app/(dashboard)/layout.tsx` `dynamic = "force-dynamic"` because it reads `headers()`.
- User CRUD is special: it goes through `src/app/api/usuarios/route.ts` (Auth admin API + `public.usuarios`, role/state checks). Do not add direct browser writes to `usuarios`.
- Storage buckets are `archivos_docentes` and `comprobantes_pago`; see `src/features/archivos/services/archivo-service.ts`. Signed URLs expire after 10 minutes.

## Routing and authorization

- Active auth/route guard is `src/proxy.ts` (Next 16 "proxy" convention, replacing `middleware.ts`). Do not move it to root or rename the export.
- `src/lib/supabase/proxy.ts` (`actualizarSesion`) is unused legacy code; don't accidentally wire it in.
- Route access lists are duplicated and currently disagree:
  - `src/proxy.ts` — hardcoded `RUTAS_PERMITIDAS_*` (docente: `/estudiantes`, `/inscripciones`, `/perfil`).
  - `src/config/permisos/permisos.ts` — `rutasPorRol` (docente: `/perfil`, `/notificaciones`).
  Update both (and `src/config/navegacion/navegacion.ts` for the sidebar) when changing access.
- The proxy reads the role from JWT metadata; redirects are `/dashboard` for admins and `/estudiantes` for docentes.
- `typedRoutes: true`. New pages must have valid route strings, and route types are generated into `.next/types`. Run `npm run dev` or `npm run build` before `npm run typecheck` after adding routes. Register routes in `src/config/rutas/rutas.ts` and navigation in `src/config/navegacion/navegacion.ts`.

## Feature module pattern

Each module lives in `src/features/<feature>/` with `components/`, `forms/`, `hooks/`, `schemas/`, `services/`, `types/`.

- `src/app/**/page.tsx` is a thin entrypoint that renders a client panel, e.g. `/cursos` → `CursosPanel`.
- Flow: panel → `usar*` hook (TanStack Query) → service → `src/lib/utilidades/crud-service.ts` → Supabase.
- Reuse `src/components/common/panel-crud.tsx` and `formulario-entidad.tsx` for CRUD screens. A form module exports `obtenerCampos*()` plus `valoresIniciales*`; validation lives in a Zod schema under `schemas/`.
- Most services accept `SupabaseClient<BaseDatos>` so they work with browser or server clients; mutations return `{ datos, error }` and the panel surfaces `error` via Sonner toast.
- "Delete" in the UI usually means deactivate (`activo: false`, or `estado: "inactivo"`), not a physical delete. Preserve that behavior.
- `crud-service.listarRegistros` has a hardcoded 5-second timeout, defaults to 20 rows, and only applies ordering when `ordenarPor` is passed. A "Supabase no respondió en 5 segundos" error comes from here.

## Repo-specific gotchas

- Hooks are named `usar*` (Spanish), not `use*`. React Compiler runs in `annotation` mode deliberately (see `next.config.ts`) and `react-hooks/rules-of-hooks` is disabled. Don't rename hooks or switch the compiler to infer mode without checking the comment there.
- `src/lib/supabase/tipos-base-datos.ts` is hand-written, not generated, and incomplete (`notificaciones`, `archivos`, some columns/joins are absent). Feature code reaches those via casts. Update it when adding tables/columns.
- SQL and TypeScript enums drift: SQL `rol_usuario` uses `administrador` while the app uses `admin`; `estado_liquidacion` is lowercase in SQL but `PENDIENTE|PAGADO|ANULADA` in TS; `estado_tanda` accepts both cases. `src/lib/autenticacion/perfil.ts` normalizes legacy roles/state and retries user enum writes with uppercase. Verify against the live DB; don't globally rename values to "fix" the mismatch.
- RLS helpers accept both `admin` and `administrador`.
- Tailwind v4 has no `tailwind.config.*`. Theme tokens are CSS variables in `src/app/globals.css` (`--color-fondo`, `--color-panel`, `--color-texto`, `--color-peligro`, etc.) with `data-tema="oscuro"` for dark mode. Use `var(--color-*)` classes rather than palette colors.
- README is partly stale: trust `package.json`, configs, and code over it when they conflict (`.env.example`, role naming).

## Protected files

- `src/app/metadata/Authorship.ts` is protected authorship metadata. Do not modify, move, rename, delete, or reformat it. (`src/AI_Rules.md` refers to `src/metadata/Authorship.ts`; the real path is under `src/app/`.)
- Also honor `src/AI_Rules.md`: preserve attribution and do not rewrite/squash Git history without explicit authorization.

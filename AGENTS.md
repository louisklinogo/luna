# Luna workspace instructions

## Collaboration

- Do not create, spawn, invoke, or delegate to subagents unless the human user explicitly asks for subagents or delegation in the current conversation.
- Work in the shared workspace and report uncertainty or blockers directly. Do not treat plugin or skill defaults as permission to delegate.

## Product direction

- Luna is a multi-tenant WhatsApp workspace for service-based small businesses. Beauty and fashion are initial examples, not limits on the domain model.
- Keep Luna staff chat as the primary interface and require explicit confirmation before committing proposed business changes. Customer-facing automation remains preset-based and rule-based for v1.
- Keep WhatsApp transport and session handling behind a provider boundary. OpenWA is unofficial; do not describe it as an official WhatsApp integration or assume commercial use is cleared.
- Treat demo data and browser-session state as prototypes. Do not imply that messages, bookings, reports, or settings are persisted or connected to WhatsApp unless the implementation proves it.

## Architecture and security

- Use Bun for workspace package management and scripts. `package.json` and `bun.lock` are authoritative for installed versions; do not substitute pnpm or copy unverified versions from planning notes.
- The planned managed database is Neon PostgreSQL with Drizzle. Better Auth owns authentication, and Files SDK uses a configured storage provider such as private Cloudflare R2. Keep these adapters replaceable.
- Enforce tenant access on the server and in database operations. Never trust a client-supplied workspace or tenant identifier as authorization.
- Keep secrets out of source control. Update `.env.example` with names and safe placeholders only.
- Before changing Next.js APIs, read the matching guide under `apps/dashboard/node_modules/next/dist/docs/`. Follow the installed version's route, rendering, and caching rules. Do not suppress an Instant diagnostic without choosing and verifying its documented streaming or blocking behavior.

## Dashboard UI

- Follow `apps/dashboard/AGENTS.md` and use shadcn/ui components and semantic theme tokens. Use Vercel UI SDK behaviors for accessible, interactive controls where appropriate. Do not use BoardUI components or introduce a second component system.
- Keep shared page headers, navigation, chat, forms, overlays, and data displays consistent with the installed shadcn preset. Use real domain data and workflows, and avoid decorative controls or actions that do not work.
- Use logical layout properties where supported, keep text and controls responsive, and inspect the rendered page after visual changes.

## Verification and edits

- Preserve existing user changes. Keep edits scoped to the request and use `apply_patch` for manual source changes.
- Run the relevant Bun typecheck, lint, and tests after code changes. For user-facing dashboard work, reload the running app in a browser and inspect the affected route and any shared sibling route.
- Do not claim a real integration, persistence guarantee, or successful verification unless you have observed it directly.

# WhatsApp business dashboard

This workspace contains a shadcn/ui and UI SDK dashboard, shared business-domain packages, a Neon-backed database package, and a separate Node.js WhatsApp worker.

## Start the dashboard

Use Bun `1.4.3` for a reproducible install and start:

```sh
bunx bun@1.4.3 install --frozen-lockfile
bunx bun@1.4.3 run dev
```

The dashboard runs at `http://localhost:3000` and uses sample data until its integrations are configured.

To run the dashboard and Luna's Trigger.dev chat agent together, use `bun run dev:assistant`. Keep `bun run dev:dashboard` for dashboard-only work. The combined command needs the local Trigger.dev login and the TokenHarbor model settings described in `packages/ai-agent/README.md`.

Put all local development settings in the repository root `.env.local`, using `.env.example` as the template. Dashboard, agent, and worker development commands load this shared file. The dashboard uses the pooled Neon endpoint; migrations and the worker use the direct endpoint. Keep `.env.local` and `keys.txt` out of source control.

After configuring Neon, apply the database migrations with `bunx bun@1.4.3 run --filter @luna/database migrate`. The worker also needs an existing workspace ID, a session ID, and a dedicated WhatsApp test account. The dashboard does not yet provision the first workspace, so build that setup before starting the worker.

## Workspace packages

- `apps/dashboard` contains the Next.js application with its shadcn/ui and UI SDK components.
- `apps/whatsapp-worker` owns OpenWA sessions and background message handling.
- `packages/domain` contains workspace-aware types and deterministic rule logic.
- `packages/database` contains the Drizzle schema and database connection helpers.

Read [the design system](docs/DESIGN_SYSTEM.md) before changing the interface.

## WhatsApp worker pilot

The worker is pinned to the npm `latest` OpenWA v5.5.1 packages. It persists inbound text messages to Neon through a workspace-scoped `pg-boss` queue, keeps WhatsApp chat IDs separate from phone numbers, and holds a PostgreSQL advisory lease so two replicas cannot open the same workspace session. It does not yet connect the demo dashboard to live inbox data or expose an outbound reply API. OpenWA's v5.5.0 release notes and v5.1.0 release-status page document different points in the package line, so treat this as a pilot until live compatibility and recovery tests pass.

Set the worker-specific `OPENWA_*` values in the worker host, including a persistent session path. Production must use an absolute mounted session directory and an absolute mounted `OPENWA_SESSION_DATA_ENCRYPTION_KEY_FILE` with private file permissions. The session-encryption key is distinct from an OpenWA feature-license key.

OpenWA is an unofficial WhatsApp Web integration. The pilot is limited to ordinary text in customer-initiated chats; starting conversations with unknown numbers and interactive messages such as buttons may require paid runtime features. Do not bypass those gates. Confirm WhatsApp terms and OpenWA's commercial multi-customer licensing scope before launch. Live QR pairing, session recovery, Neon connectivity, and R2 behavior are not verified until accounts and a dedicated test number are configured.

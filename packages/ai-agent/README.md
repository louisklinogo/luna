# Luna AI agent

This package owns the `luna-pwa-agent` Trigger.dev task and its workspace-scoped, read-only business tools.

## Local development

1. Put local development secrets in the repository root `.env.local`.
2. Set `TRIGGER_SECRET_KEY`, `TRIGGER_ACCESS_TOKEN`, and `TOKENHARBOR_API_KEY` there. For local Trigger CLI commands, `TRIGGER_ACCESS_TOKEN` can use the same unrestricted Development key as `TRIGGER_SECRET_KEY`. The Trigger.dev project reference is set in `trigger.config.ts`.
3. Run `bun run dev:agent` from the workspace root.

The Trigger.dev project must use this package's `trigger.config.ts`. Add the same database and TokenHarbor key to that project's development environment before testing deployed runs. Keep the key server-side.

Luna uses the Vercel AI SDK's Anthropic provider with TokenHarbor's Anthropic-compatible API. Set `LUNA_AI_MODEL` to a model ID from TokenHarbor's catalog. It defaults to `deepseek-v4.1-flash`.

Every business tool checks that the member still belongs to the requested workspace. The tools only read records. Financial summaries are available only to workspace owners and admins.

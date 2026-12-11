# Luna AI agent

This package owns the `luna-pwa-agent` Trigger.dev task, its workspace tools, and headless file processing.

## Local development

1. Put local development secrets in the repository root `.env.local`.
2. Set `TRIGGER_SECRET_KEY`, `TRIGGER_ACCESS_TOKEN`, `LUNA_CHAT_SIGNING_SECRET`, and `TOKENHARBOR_API_KEY` there. For local Trigger CLI commands, `TRIGGER_ACCESS_TOKEN` can use the same unrestricted Development key as `TRIGGER_SECRET_KEY`. The dashboard and worker share the signing secret for that environment.
3. Run `bun run dev:agent` from the workspace root.

For hosted runs, set `DATABASE_URL`, `TOKENHARBOR_API_KEY`, `LUNA_AI_MODEL`, and the matching `LUNA_CHAT_SIGNING_SECRET` in Trigger.dev. Set `DAYTONA_API_KEY` to enable file tools.

Luna uses the Vercel AI SDK's Anthropic provider with TokenHarbor's Anthropic-compatible API. Set `LUNA_AI_MODEL` to a model ID from TokenHarbor's catalog. It defaults to `deepseek-v4.1-flash`.

Business tools check the staff member’s workspace membership. Changes are staged for staff confirmation. Financial summaries are available to workspace owners and admins.

Each file turn can create a temporary workspace sandbox, with network access disabled. Attach CSV, TXT, or JSON up to 64 KB to a staff message. The agent can load it, run short shell commands, preview text files, and attach output up to 192 KB to that conversation.

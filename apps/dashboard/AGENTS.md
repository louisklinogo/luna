<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Dashboard interface rules

This app uses shadcn/ui with the selected `ui-sdk` base and Tailwind CSS v4.

- Use the installed shadcn components and project aliases. Add components through `shadcn` CLI when needed, then inspect generated source and preserve workspace behavior.
- Use theme variables and semantic utilities such as `bg-background`, `text-foreground`, `bg-muted`, `text-muted-foreground`, `border-border`, and `ring-ring`. Do not add raw color values or a parallel token system.
- Use Vercel UI SDK components and behaviors for keyboard navigation, focus, selection, dismissal, popovers, and other accessible interactions when they fit the task. Read the installed package docs before using an API.
- Keep interactive components named and keyboard accessible. Use shadcn `Field` components for forms and semantic components for dialogs, status, loading, and empty states.
- Preserve logical layout, responsive behavior, and the existing Luna routes, workspace boundaries, and domain actions.
- Do not use BoardUI components, tokens, typography, icons, or patterns in new or migrated interfaces.

# Luna design system

Luna uses the shadcn preset **b5JzS89a4** with the **ui-sdk-lyra** style, UI SDK React, Tailwind CSS 4, and Remix icons. The preset’s Stone palette and accent live in the dashboard’s global stylesheet.

## Components and styling

- Add shared components through shadcn. Compose the installed parts for forms, buttons, menus, dialogs, sheets, tabs, notifications, and empty states.
- Use the preset’s semantic colors, spacing, typography, and component variants. Keep wide data inside a scrollable table.
- Name every icon-only control. Use visible labels for forms and titles for dialogs. Preserve focus, keyboard operation, reduced motion, and a usable phone layout.
- Use the shared page header, navigation, and table. Keep sorting, pagination, search, and density controls where they support the workflow.

## Workspace frame

- Keep the compact global header. Its left side shows a breadcrumb with the workspace name followed by the current page; do not repeat that breadcrumb in page content.
- Keep page titles, descriptions, and page actions at the top of each page, directly below the global header.
- Keep page titles text-only. Use icons in navigation and within-page actions, not beside page headings.
- The desktop sidebar starts collapsed to icons. Its leading control expands and collapses the sidebar; the search action stays in the sidebar. Keep the mobile navigation drawer.
- Place theme, notifications, and the account menu at the right of the header, with notifications immediately beside the account menu.
- Use Stone neutrals for the frame and separators. Reserve the preset accent for primary actions, focus, selection, and unread indicators. Keep the selected Lyra component corner styles.
- Use status colors only to communicate status: amber for requests that need review, green for confirmed work, red for declined or cancelled work, and muted gray for completed or neutral records.
- For long calendars, keep the page heading, calendar controls, and weekday labels sticky together while date rows scroll beneath them.

## Workspace and staff chat

Ask Luna is the staff home. On the empty screen, keep the greeting, composer, and shortcuts in a centered column. Move the composer to the bottom once a conversation starts. Use AI SDK for chat state and transport, and compatible AI Elements where useful. Show proposed changes with review controls and link to resulting records when available.

Customer WhatsApp conversations belong in the Inbox. Keep the workspace’s settings, contacts, bookings, catalog, automation, and reports reachable from the navigation. Surface actual workspace data and label browser-only previews where they appear.

## Review

Inspect changed pages and shared components at desktop and phone widths. Check light and dark modes, empty and error states, focus, and actions. Preserve existing operations as components change.

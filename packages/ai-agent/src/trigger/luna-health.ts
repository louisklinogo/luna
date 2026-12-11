import { task } from "@trigger.dev/sdk";

export const lunaHealthTask = task({
  id: "luna-health",
  run: async () => ({ status: "ready" as const }),
});

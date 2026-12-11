import { describe, expect, it } from "vitest";
import { matchRule, type AutomationEvent, type AutomationRule, type RuleId, type WorkspaceId } from "../src/index.js";

const workspaceId = "workspace-a" as WorkspaceId;
const rule: AutomationRule = {
  id: "rule-welcome" as RuleId,
  workspaceId,
  version: 1,
  enabled: true,
  trigger: { kind: "message.received", containsText: "booking" },
  action: { kind: "send_reply", body: "What service would you like to book?" },
};
const event: AutomationEvent = {
  kind: "message.received",
  id: "message-123",
  workspaceId,
  contactId: "contact-123",
  text: "I have a question about BOOKING",
};

describe("matchRule", () => {
  it("matches the event and returns a stable idempotency key", () => {
    expect(matchRule(rule, event)).toEqual({
      idempotencyKey: "workspace-a:rule-welcome:message-123:v1",
      action: rule.action,
    });
  });

  it("does not match an event from another workspace", () => {
    expect(matchRule(rule, { ...event, workspaceId: "workspace-b" as WorkspaceId })).toBeNull();
  });

  it("does not match a message without the configured phrase", () => {
    expect(matchRule(rule, { ...event, text: "Hello there" })).toBeNull();
  });

  it("does not run a disabled rule", () => {
    expect(matchRule({ ...rule, enabled: false }, event)).toBeNull();
  });
});

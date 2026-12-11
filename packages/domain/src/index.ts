export * from "./measurements.js";
export * from "./atelier.js";
export * from "./appointments.js";
export * from "./agent-proposals.js";
export * from "./chat-context.js";

export type WorkspaceId = string & { readonly __brand: "WorkspaceId" };
export type RuleId = string & { readonly __brand: "RuleId" };

export type AutomationEvent =
  | {
      kind: "message.received";
      id: string;
      workspaceId: WorkspaceId;
      contactId: string;
      text: string;
    }
  | {
      kind: "booking.created";
      id: string;
      workspaceId: WorkspaceId;
      bookingId: string;
      status: "requested" | "confirmed";
    }
  | {
      kind: "product.enquiry";
      id: string;
      workspaceId: WorkspaceId;
      productId: string;
      contactId: string;
    };

export type RuleTrigger =
  | { kind: "message.received"; containsText?: string }
  | { kind: "booking.created"; status?: "requested" | "confirmed" }
  | { kind: "product.enquiry"; productId?: string };

export type RuleAction =
  | { kind: "send_reply"; body: string }
  | { kind: "assign_conversation"; memberId: string }
  | { kind: "create_reminder"; minutesBefore: number };

export interface AutomationRule {
  id: RuleId;
  workspaceId: WorkspaceId;
  version: number;
  enabled: boolean;
  trigger: RuleTrigger;
  action: RuleAction;
}

export interface RuleMatch {
  idempotencyKey: string;
  action: RuleAction;
}

export function matchRule(rule: AutomationRule, event: AutomationEvent): RuleMatch | null {
  if (!rule.enabled || rule.workspaceId !== event.workspaceId || rule.trigger.kind !== event.kind) {
    return null;
  }

  switch (rule.trigger.kind) {
    case "message.received": {
      if (event.kind !== "message.received") return null;
      const needle = rule.trigger.containsText?.trim().toLocaleLowerCase();
      if (needle && !event.text.toLocaleLowerCase().includes(needle)) return null;
      break;
    }
    case "booking.created":
      if (event.kind !== "booking.created") return null;
      if (rule.trigger.status && rule.trigger.status !== event.status) return null;
      break;
    case "product.enquiry":
      if (event.kind !== "product.enquiry") return null;
      if (rule.trigger.productId && rule.trigger.productId !== event.productId) return null;
      break;
    default: {
      const exhaustive: never = rule.trigger;
      return exhaustive;
    }
  }

  return {
    idempotencyKey: `${rule.workspaceId}:${rule.id}:${event.id}:v${rule.version}`,
    action: rule.action,
  };
}

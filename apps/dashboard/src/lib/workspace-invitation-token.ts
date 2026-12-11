import "server-only";
import { createHash, randomBytes } from "node:crypto";

export const workspaceInvitationLifetimeMs = 7 * 24 * 60 * 60 * 1000;

export function createWorkspaceInvitationToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashWorkspaceInvitationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isWorkspaceInvitationToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

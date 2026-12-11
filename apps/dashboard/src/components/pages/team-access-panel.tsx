"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type {
  WorkspaceInvitationRecord,
  WorkspaceInvitationRole,
  WorkspaceTeamMemberRecord,
} from "@luna/database";
import { Button, ButtonLink } from "@/components/workspace-button";
import { Input, Select, SelectItem } from "@/components/workspace-fields";
import {
  createWorkspaceInvitationAction,
  revokeWorkspaceInvitationAction,
} from "@/app/workspace-settings-actions";

type TeamAccessPanelProps = {
  workspaceName: string;
  workspaceRole: WorkspaceTeamMemberRecord["role"];
  members: WorkspaceTeamMemberRecord[];
  invitations: WorkspaceInvitationRecord[];
};

function roleLabel(role: WorkspaceTeamMemberRecord["role"] | WorkspaceInvitationRole): string {
  if (role === "owner") return "Owner";
  if (role === "admin") return "Admin";
  return "Manager";
}

export function TeamAccessPanel({ workspaceName, workspaceRole, members, invitations }: TeamAccessPanelProps) {
  const router = useRouter();
  const [inviteeName, setInviteeName] = useState("");
  const [role, setRole] = useState<WorkspaceInvitationRole>("manager");
  const [shareRole, setShareRole] = useState<WorkspaceInvitationRole>("manager");
  const [inviteUrl, setInviteUrl] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const canManageInvites = workspaceRole === "owner" || workspaceRole === "admin";

  async function createInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsWorking(true);
    setNotice("");
    setNoticeIsError(false);
    setInviteUrl("");
    try {
      const result = await createWorkspaceInvitationAction({ inviteeName, role });
      if (result.ok) {
        setInviteUrl(result.inviteUrl);
        setShareRole(result.invitation.role);
        setNotice("Invitation link created. Share it directly with the person you invited.");
        setInviteeName("");
        router.refresh();
      } else {
        setNotice(result.message);
        setNoticeIsError(true);
      }
    } catch {
      setNotice("Could not create the invitation. Try again.");
      setNoticeIsError(true);
    } finally {
      setIsWorking(false);
    }
  }

  async function revokeInvite(invitationId: string) {
    setRevokingId(invitationId);
    setNotice("");
    setNoticeIsError(false);
    try {
      const result = await revokeWorkspaceInvitationAction(invitationId);
      setNotice(result.ok ? "Invitation cancelled." : result.message);
      setNoticeIsError(!result.ok);
      if (result.ok) router.refresh();
    } catch {
      setNotice("Could not cancel the invitation. Try again.");
      setNoticeIsError(true);
    } finally {
      setRevokingId(null);
    }
  }

  const shareMessage = `Join ${workspaceName} on Luna as ${roleLabel(shareRole)}: ${inviteUrl}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(`Join ${workspaceName} on Luna as ${roleLabel(shareRole)}.`)}`;

  async function copyInviteLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setNotice("Link copied.");
      setNoticeIsError(false);
    } catch {
      setNotice("Could not copy the link. You can select and copy it above.");
      setNoticeIsError(true);
    }
  }

  return (
    <section className="max-w-3xl border-b border-border py-5">
      <h2 className="text-lg font-semibold text-foreground">Team access</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Invite links assign the role in advance, work from any chat app, and can only be used once within seven days.
      </p>

      {canManageInvites ? (
        <form onSubmit={createInvite} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-end">
          <Input
            label="Name (optional)"
            placeholder="Maya"
            value={inviteeName}
            onChange={setInviteeName}
            maxLength={120}
          />
          <div>
            <span className="mb-1.5 block text-sm font-medium text-foreground">Role</span>
            <Select
              aria-label="Invitation role"
              selectedKey={role}
              onSelectionChange={(key) => setRole(String(key) as WorkspaceInvitationRole)}
            >
              <SelectItem id="manager" textValue="Manager">Manager</SelectItem>
              <SelectItem id="owner" textValue="Owner">Owner</SelectItem>
            </Select>
          </div>
          <Button type="submit" disabled={isWorking}>
            {isWorking ? "Creating…" : "Create invite"}
          </Button>
        </form>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">Only owners and admins can invite people.</p>
      )}

      {inviteUrl ? (
        <div className="mt-4 rounded-none border border-border bg-muted p-4">
          <p className="text-sm font-medium text-foreground">Share this claim link</p>
          <p dir="ltr" className="mt-2 break-all text-sm text-muted-foreground">{inviteUrl}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => void copyInviteLink()}
            >
              Copy link
            </Button>
            <ButtonLink variant="secondary" href={whatsappHref} target="_blank" rel="noreferrer">
              Share on WhatsApp
            </ButtonLink>
            <ButtonLink variant="secondary" href={telegramHref} target="_blank" rel="noreferrer">
              Share on Telegram
            </ButtonLink>
          </div>
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <div>
          <h3 className="text-sm font-medium text-foreground">Workspace members</h3>
          <ul className="mt-3 flex flex-col gap-3">
            {members.map((member) => (
              <li key={member.userId} className="flex min-w-0 items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">{member.name}</span>
                  <span dir="ltr" className="block truncate text-xs text-muted-foreground">{member.email}</span>
                </span>
                <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground">
                  {roleLabel(member.role)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-medium text-foreground">Pending invitations</h3>
          {invitations.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No pending invitations.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {invitations.map((invitation) => (
                <li key={invitation.id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">
                      {invitation.inviteeName || "New teammate"}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {roleLabel(invitation.role)} · Expires {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(invitation.expiresAt)}
                    </span>
                  </span>
                  {canManageInvites ? (
                    <Button
                      variant="ghost"
                      size="small"
                      disabled={revokingId === invitation.id}
                      onClick={() => void revokeInvite(invitation.id)}
                    >
                      {revokingId === invitation.id ? "Cancelling…" : "Cancel"}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {notice ? (
        <p role={noticeIsError ? "alert" : "status"} className="mt-4 text-sm text-muted-foreground">
          {notice}
        </p>
      ) : null}
    </section>
  );
}

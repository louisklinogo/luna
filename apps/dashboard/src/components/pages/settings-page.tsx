"use client";

import { useEffect, useState, type FormEvent } from "react";
import { RiQrCodeLine } from "@remixicon/react";
import type {
  WorkspaceInvitationRecord,
  WorkspaceMembership,
  WorkspaceTeamMemberRecord,
  WorkspaceWhatsAppConnectionRecord,
} from "@luna/database";
import { Button } from "@/components/workspace-button";
import { Input, Select, SelectItem } from "@/components/workspace-fields";
import { PageHeader } from "@/components/page-header";
import { TeamAccessPanel } from "@/components/pages/team-access-panel";
import {
  getWhatsAppConnectionAction,
  requestWhatsAppConnectionAction,
  saveWorkspaceProfileAction,
} from "@/app/workspace-settings-actions";
import {
  BUSINESS_TYPE_OTHER,
  BUSINESS_TYPE_PRESETS,
  formatTimezoneLabel,
  resolveTimezoneOptions,
} from "@/lib/workspace-options";

type WorkspaceSettingsProps = {
  workspace: WorkspaceMembership;
  initialConnection: WorkspaceWhatsAppConnectionRecord | null;
  connectionStorageAvailable: boolean;
  initialMembers: WorkspaceTeamMemberRecord[];
  initialInvitations: WorkspaceInvitationRecord[];
  teamStorageAvailable: boolean;
};

type WorkspaceProfile = Pick<WorkspaceMembership, "name" | "industry" | "timezone">;

function getConnectionLabel(status: WorkspaceWhatsAppConnectionRecord["status"] | undefined): string {
  switch (status) {
    case "connecting": return "Connecting";
    case "pairing": return "Pair your WhatsApp account";
    case "connected": return "Connected";
    case "error": return "Connection needs attention";
    default: return "Not connected";
  }
}


export function SettingsPage({
  workspace,
  initialConnection,
  connectionStorageAvailable: initialConnectionStorageAvailable,
  initialMembers,
  initialInvitations,
  teamStorageAvailable,
}: WorkspaceSettingsProps) {
  const [profile, setProfile] = useState<WorkspaceProfile>({
    name: workspace.name,
    industry: workspace.industry,
    timezone: workspace.timezone,
  });
  const [connection, setConnection] = useState(initialConnection);
  const [connectionStorageAvailable, setConnectionStorageAvailable] = useState(initialConnectionStorageAvailable);
  const [currentTime, setCurrentTime] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const canManageWorkspace = workspace.role === "owner" || workspace.role === "admin";
  const connectionStatus = connectionStorageAvailable ? connection?.status ?? "disconnected" : undefined;
  const workerOnline = connection?.workerHeartbeatAt
    ? currentTime !== null && currentTime - connection.workerHeartbeatAt.getTime() < 30_000
    : false;
  const canRequestConnection = connectionStorageAvailable
    && (connectionStatus === "disconnected" || connectionStatus === "error");

  const industryKey = BUSINESS_TYPE_PRESETS.includes(profile.industry as (typeof BUSINESS_TYPE_PRESETS)[number])
    ? profile.industry
    : profile.industry ? BUSINESS_TYPE_OTHER : null;

  const timezoneOptions = resolveTimezoneOptions(profile.timezone);
  if (!timezoneOptions.includes(profile.timezone)) timezoneOptions.unshift(profile.timezone);

  useEffect(() => {
    const intervalId = window.setInterval(() => setCurrentTime(Date.now()), 2_500);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (connectionStatus !== "connecting" && connectionStatus !== "pairing") return;

    const intervalId = window.setInterval(() => {
      void getWhatsAppConnectionAction()
        .then((result) => {
          setConnectionStorageAvailable(result.available);
          if (result.available) setConnection(result.connection);
        })
        .catch(() => setConnectionStorageAvailable(false));
    }, 2_500);

    return () => window.clearInterval(intervalId);
  }, [connectionStatus]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setNotice("");
    try {
      const result = await saveWorkspaceProfileAction(profile);
      if (result.ok) {
        setProfile(result.workspace);
        setNotice("Business profile saved.");
      } else {
        setNotice(result.message);
      }
    } catch {
      setNotice("Could not save the business profile. Try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function connectWhatsApp() {
    setIsConnecting(true);
    setNotice("");
    try {
      const result = await requestWhatsAppConnectionAction();
      if (result.ok) {
        setConnection(result.connection);
        setNotice(result.message);
      } else {
        setNotice(result.message);
      }
    } catch {
      setNotice("Could not start the WhatsApp connection. Try again.");
    } finally {
      setIsConnecting(false);
    }
  }

  const pairingCodeIsFresh = connection?.pairingQrExpiresAt
    ? currentTime !== null && connection.pairingQrExpiresAt.getTime() > currentTime
    : false;

  return (
    <>
      <PageHeader title="Settings" />

      <form onSubmit={saveProfile} className="max-w-3xl border-y border-border py-5">
        <h2 className="text-lg font-semibold text-foreground">Business profile</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Input
            label="Business name"
            name="name"
            value={profile.name}
            onChange={(value) => setProfile((current) => ({ ...current, name: value }))}
            isRequired
            isDisabled={!canManageWorkspace}
          />
          <div>
            <span className="mb-1.5 block text-sm font-medium text-foreground">Business type</span>
            <Select
              aria-label="Business type"
              placeholder="Select a business type"
              selectedKey={industryKey}
              onSelectionChange={(key) => {
                const next = String(key);
                setProfile((current) => ({
                  ...current,
                  industry: next === BUSINESS_TYPE_OTHER ? "" : next,
                }));
              }}
              isDisabled={!canManageWorkspace}
            >
              {BUSINESS_TYPE_PRESETS.map((preset) => (
                <SelectItem key={preset} id={preset} textValue={preset}>
                  {preset}
                </SelectItem>
              ))}
              <SelectItem id={BUSINESS_TYPE_OTHER} textValue="Other">
                Other
              </SelectItem>
            </Select>
          </div>
          {industryKey === BUSINESS_TYPE_OTHER ? (
            <Input
              label="Describe your business"
              placeholder="Bespoke menswear atelier, tailoring, fashion house..."
              value={profile.industry}
              onChange={(value) => setProfile((current) => ({ ...current, industry: value }))}
              isRequired
              isDisabled={!canManageWorkspace}
            />
          ) : null}
          <Input label="WhatsApp number" value={connection?.phoneNumber ?? ""} placeholder="Not connected" isDisabled />
          <div>
            <span className="mb-1.5 block text-sm font-medium text-foreground">Time zone</span>
            <Select
              aria-label="Time zone"
              selectedKey={profile.timezone}
              onSelectionChange={(key) => setProfile((current) => ({ ...current, timezone: String(key) }))}
              isDisabled={!canManageWorkspace}
            >
              {timezoneOptions.map((zone) => (
                <SelectItem key={zone} id={zone} textValue={zone}>
                  {formatTimezoneLabel(zone)}
                </SelectItem>
              ))}
            </Select>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {canManageWorkspace && (
            <Button type="submit" variant="secondary" disabled={isSaving}>
              {isSaving ? "Saving…" : "Save changes"}
            </Button>
          )}
          <p className="text-xs text-muted-foreground">
            {canManageWorkspace ? "Changes are saved to this workspace." : "Only workspace owners and admins can edit these settings."}
          </p>
        </div>
      </form>

      <section className="max-w-3xl border-b border-border py-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">WhatsApp connection</h2>
            <div className="mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground">
              {connectionStorageAvailable ? getConnectionLabel(connectionStatus) : "Connection status unavailable"}
            </div>
            {!connectionStorageAvailable && (
              <p role="alert" className="mt-2 text-sm text-muted-foreground">
                Couldn’t load the WhatsApp connection. Refresh to try again.
              </p>
            )}
            {connectionStatus === "connected" && !workerOnline && (
              <p className="mt-2 text-sm text-muted-foreground">
                The saved WhatsApp session will resume when the connection service starts.
              </p>
            )}
            {connectionStatus === "connecting" && !workerOnline && (
              <p className="mt-2 text-sm text-muted-foreground">
                Pairing will start when the WhatsApp connection service starts.
              </p>
            )}
            {connectionStatus === "pairing" && connection?.pairingQrCodeDataUrl && pairingCodeIsFresh && (
              <div className="mt-4 flex flex-col items-start gap-3">
                <img
                  src={connection.pairingQrCodeDataUrl}
                  alt="WhatsApp device-link QR code"
                  width={280}
                  height={280}
                  className="rounded-none border border-border bg-card p-2"
                />
                <p className="max-w-md text-sm text-muted-foreground">
                  Open WhatsApp on your phone, go to Linked devices, and scan this code.
                </p>
              </div>
            )}
            {connectionStatus === "pairing" && (!connection?.pairingQrCodeDataUrl || !pairingCodeIsFresh) && (
              <p className="mt-2 text-sm text-muted-foreground">Waiting for a fresh pairing code…</p>
            )}
            {connectionStatus === "error" && connection?.lastError && (
              <p role="alert" className="mt-2 text-sm text-muted-foreground">{connection.lastError}</p>
            )}
          </div>
          <Button
            leadingIcon={RiQrCodeLine}
            onClick={() => void connectWhatsApp()}
            disabled={!canManageWorkspace || !canRequestConnection || isConnecting}
          >
            {isConnecting ? "Starting…" : connectionStatus === "error" ? "Try again" : "Connect number"}
          </Button>
        </div>
      </section>

      {teamStorageAvailable ? (
        <TeamAccessPanel
          workspaceName={workspace.name}
          workspaceRole={workspace.role}
          members={initialMembers}
          invitations={initialInvitations}
        />
      ) : (
        <section className="max-w-3xl border-b border-border py-5">
          <h2 className="text-lg font-semibold text-foreground">Team access</h2>
          <p role="alert" className="mt-2 text-sm text-muted-foreground">
            Couldn’t load team invitations. Refresh to try again.
          </p>
        </section>
      )}

      {notice && <p role="status" className="max-w-3xl text-sm text-muted-foreground">{notice}</p>}
    </>
  );
}

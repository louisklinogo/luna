import { Suspense } from "react";
import { notFound } from "next/navigation";
import {
  getWorkspaceCatalogItems,
  getWorkspaceContacts,
  getWorkspaceInvitations,
  getWorkspaceTeamMembers,
  getWorkspaceWhatsAppConnection,
  listWorkspaceMeasurements,
} from "@luna/database";
import type {
  WorkspaceInvitationRecord,
  WorkspaceTeamMemberRecord,
  WorkspaceWhatsAppConnectionRecord,
} from "@luna/database";
import { AutomationPage } from "@/components/pages/automation-page";
import { BookingsPage } from "@/components/pages/bookings-page";
import { CatalogPage } from "@/components/pages/catalog-page";
import { ContactsPage } from "@/components/pages/contacts-page";
import { InboxPage } from "@/components/pages/inbox-page";
import { OverviewPage } from "@/components/pages/overview-page";
import { ReportsPage } from "@/components/pages/reports-page";
import { SettingsPage } from "@/components/pages/settings-page";
import { requireCurrentWorkspace } from "@/lib/workspace-auth";

const pages = {
  dashboard: OverviewPage,
  inbox: InboxPage,
  contacts: ContactsPage,
  bookings: BookingsPage,
  catalog: CatalogPage,
  automation: AutomationPage,
  reports: ReportsPage,
  settings: SettingsPage,
} as const;

type WorkspaceSection = keyof typeof pages;

function isWorkspaceSection(value: string): value is WorkspaceSection {
  return Object.hasOwn(pages, value);
}

export default function WorkspacePage({ params, searchParams }: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <Suspense fallback={null}>
      <WorkspaceSectionPage params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function WorkspaceSectionPage({ params, searchParams }: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { section } = await params;
  if (!isWorkspaceSection(section)) notFound();
  if (section === "contacts") {
    const [{ workspace }, query] = await Promise.all([requireCurrentWorkspace(), searchParams]);
    const [contacts, measurements] = await Promise.all([
      getWorkspaceContacts(workspace.workspaceId),
      listWorkspaceMeasurements(workspace.workspaceId),
    ]);
    const requestedMeasurementId = typeof query.measurementId === "string" ? query.measurementId : null;
    const requestedMeasurement = requestedMeasurementId
      ? measurements.find((measurement) => measurement.id === requestedMeasurementId)
      : undefined;
    return (
      <ContactsPage
        contacts={contacts}
        measurements={measurements}
        initialContactId={requestedMeasurement?.contactId ?? null}
        initialMeasurementId={requestedMeasurement?.id ?? null}
      />
    );
  }
  if (section === "catalog") {
    const { workspace } = await requireCurrentWorkspace();
    return <CatalogPage items={await getWorkspaceCatalogItems(workspace.workspaceId)} />;
  }
  if (section === "settings") {
    const { workspace } = await requireCurrentWorkspace();
    let connection: WorkspaceWhatsAppConnectionRecord | null = null;
    let connectionStorageAvailable = true;
    let members: WorkspaceTeamMemberRecord[] = [];
    let invitations: WorkspaceInvitationRecord[] = [];
    let teamStorageAvailable = true;
    try {
      connection = await getWorkspaceWhatsAppConnection(workspace.workspaceId);
    } catch {
      connectionStorageAvailable = false;
    }
    try {
      [members, invitations] = await Promise.all([
        getWorkspaceTeamMembers(workspace.workspaceId),
        getWorkspaceInvitations(workspace.workspaceId),
      ]);
    } catch {
      teamStorageAvailable = false;
    }
    return (
      <SettingsPage
        key={workspace.workspaceId}
        workspace={workspace}
        initialConnection={connection}
        connectionStorageAvailable={connectionStorageAvailable}
        initialMembers={members}
        initialInvitations={invitations}
        teamStorageAvailable={teamStorageAvailable}
      />
    );
  }
  const Page = pages[section];
  return <Page />;
}

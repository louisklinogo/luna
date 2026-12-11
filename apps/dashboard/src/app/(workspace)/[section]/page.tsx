import { Suspense } from "react";
import { notFound } from "next/navigation";
import {
  getWorkspaceCatalogItems,
  getWorkspaceContacts,
  getWorkspaceFinancialSummary,
  getWorkspaceInvitations,
  getWorkspaceTeamMembers,
  getWorkspaceWhatsAppConnection,
  listWorkspaceMeasurements,
  listWorkspaceOrders,
  listWorkspaceExpenses,
  listWorkspacePaymentTransactions,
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
import { OrdersPage } from "@/components/pages/orders-page";
import { ReportsPage } from "@/components/pages/reports-page";
import { TransactionsPage } from "@/components/pages/transactions-page";
import { SettingsPage } from "@/components/pages/settings-page";
import { requireCurrentWorkspace } from "@/lib/workspace-auth";
import { isBespokeCatalog } from "@/lib/workspace-options";

const pages = {
  dashboard: OverviewPage,
  inbox: InboxPage,
  contacts: ContactsPage,
  bookings: BookingsPage,
  catalog: CatalogPage,
  automation: AutomationPage,
  reports: ReportsPage,
  orders: OrdersPage,
  transactions: TransactionsPage,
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
  if (section === "orders") {
    const { workspace } = await requireCurrentWorkspace();
    const id = workspace.workspaceId;
    const [orders, contacts, measurements, catalogItems] = await Promise.all([
      listWorkspaceOrders(id), getWorkspaceContacts(id),
      listWorkspaceMeasurements(id), getWorkspaceCatalogItems(id),
    ]);
    return <OrdersPage workspaceName={workspace.name} orders={orders} contacts={contacts} measurements={measurements} catalogItems={catalogItems} />;
  }
  if (section === "reports" || section === "transactions") {
    const { workspace } = await requireCurrentWorkspace();
    const canReadFinance = workspace.role === "owner" || workspace.role === "admin";
    if (!canReadFinance) {
      if (section === "transactions") notFound();
      return <ReportsPage />;
    }
    const query = await searchParams;
    const now = new Date();
    const requestedMonth = query.month;
    const month = typeof requestedMonth === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(requestedMonth)
      ? requestedMonth : now.toISOString().slice(0, 7);
    const from = new Date(`${month}-01T00:00:00Z`);
    const to = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1) - 1);
    if (section === "transactions") {
      const [orders, expenses, payments] = await Promise.all([
        listWorkspaceOrders(workspace.workspaceId),
        listWorkspaceExpenses(workspace.workspaceId, undefined, { from, to }),
        listWorkspacePaymentTransactions(workspace.workspaceId, { from, to }),
      ]);
      return <TransactionsPage month={month} orders={orders.map(({ id, orderNumber }) => ({ id, orderNumber }))}
        expenses={expenses} payments={payments} />;
    }
    const summary = await getWorkspaceFinancialSummary(workspace.workspaceId, { from, to });
    return <ReportsPage month={month} summary={summary} />;
  }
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
    return <CatalogPage bespoke={isBespokeCatalog(workspace.industry, workspace.name)} items={await getWorkspaceCatalogItems(workspace.workspaceId)} />;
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

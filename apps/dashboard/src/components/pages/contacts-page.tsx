"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  RiAddLine,
  RiCheckDoubleLine,
  RiCloseLine,
  RiDownloadLine,
  RiFileUploadLine,
  RiRuler2Line,
  RiSaveLine,
  RiSearchLine,
  RiUserAddLine,
} from "@remixicon/react";
import type {
  ClientMeasurementRecord,
  MeasurementCaptureModeValue,
  NotionMeasurementImportEntry,
  WorkspaceContactRecord,
} from "@luna/database";
import type { MeasurementFieldKey } from "@luna/domain";
import {
  createContactAction,
  createMeasurementAction,
  importNotionMeasurementsAction,
  updateContactAction,
  verifyMeasurementAction,
} from "@/app/cimantikos-actions";
import { WorkspaceDataTable } from "@/components/workspace-data-table";
import { InitialsAvatar, StatusBadge, FilterGroup, FilterOption } from "@/components/workspace-controls";
import { Button } from "@/components/workspace-button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, InputBase, Select, SelectItem, Textarea } from "@/components/workspace-fields";
import { PageHeader } from "@/components/page-header";
import { MeasurementExportPreview } from "@/components/measurement-export-preview";
import { Sheet, SheetBody, SheetHeader, SheetOverlay } from "@/components/sheet";

type ContactFilter = "all" | "measured" | "unmeasured";
type UnitMode = "raw" | "in" | "cm";

const UPPER_FIELDS: { key: MeasurementFieldKey; inputKey: MeasurementFieldKey; label: string }[] = [
  { key: "neck", inputKey: "neck", label: "Neck" },
  { key: "shoulder", inputKey: "shoulder", label: "Shoulder" },
  { key: "chest", inputKey: "chest", label: "Chest" },
  { key: "bicepRound", inputKey: "bicepRound", label: "Bicep round" },
  { key: "sleeveLength", inputKey: "sleeveLength", label: "Sleeve length" },
  { key: "stomach", inputKey: "stomach", label: "Stomach" },
  { key: "topLength", inputKey: "topLength", label: "Top length" },
  { key: "cuff", inputKey: "cuff", label: "Cuff" },
];

const LOWER_FIELDS: { key: MeasurementFieldKey; inputKey: MeasurementFieldKey; label: string }[] = [
  { key: "waist", inputKey: "waist", label: "Waist" },
  { key: "hip", inputKey: "hip", label: "Hip" },
  { key: "lap", inputKey: "lap", label: "Lap" },
  { key: "calf", inputKey: "calf", label: "Calf" },
  { key: "trouserLength", inputKey: "trouserLength", label: "Trouser length" },
  { key: "ankleRound", inputKey: "ankleRound", label: "Ankle round" },
];

function initialsFor(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
}

function formatContactDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

function formatMeasurementValue(raw: string | null, mode: UnitMode): string {
  if (!raw) return "—";
  if (mode === "raw") return raw;
  const numeric = Number.parseFloat(raw.replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(numeric)) return raw;
  const isCmInput = /cm/i.test(raw);
  if (mode === "in") {
    const inches = isCmInput ? numeric / 2.54 : numeric;
    return `${inches.toFixed(1)}"`;
  }
  const cm = isCmInput ? numeric : numeric * 2.54;
  return `${cm.toFixed(1)} cm`;
}

export function ContactsPage({
  contacts,
  measurements = [],
  initialContactId = null,
  initialMeasurementId = null,
}: {
  contacts: WorkspaceContactRecord[];
  measurements?: ClientMeasurementRecord[];
  initialContactId?: string | null;
  initialMeasurementId?: string | null;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<ContactFilter>("all");
  const [query, setQuery] = useState("");
  const [selectedContactId, setSelectedContactId] = useState<string | null>(initialContactId);
  const [selectedMeasurementId, setSelectedMeasurementId] = useState<string | null>(initialMeasurementId);
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [isNotionImportOpen, setIsNotionImportOpen] = useState(false);

  const measurementsByContact = useMemo(() => {
    const map = new Map<string, ClientMeasurementRecord[]>();
    for (const item of measurements) {
      const list = map.get(item.contactId) ?? [];
      list.push(item);
      map.set(item.contactId, list);
    }
    return map;
  }, [measurements]);

  const selectedContact = useMemo(
    () => contacts.find((c) => c.id === selectedContactId) ?? null,
    [contacts, selectedContactId],
  );

  const visibleContacts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return contacts.filter((contact) => {
      const count = measurementsByContact.get(contact.id)?.length ?? 0;
      const matchesFilter = filter === "all" || (filter === "measured" ? count > 0 : count === 0);
      const searchable = `${contact.displayName} ${contact.phone ?? ""} ${contact.email ?? ""} ${contact.labels.join(" ")}`.toLocaleLowerCase();
      return matchesFilter && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
  }, [contacts, filter, query, measurementsByContact]);

  const columns = useMemo<ColumnDef<WorkspaceContactRecord, unknown>[]>(() => [
    {
      accessorKey: "displayName",
      header: "Customer",
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => setSelectedContactId(row.original.id)}
          className="flex min-w-0 items-center gap-2.5 rounded text-start outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          <InitialsAvatar size="sm" initials={initialsFor(row.original.displayName)} />
          <span className="truncate text-sm font-medium text-foreground">{row.original.displayName}</span>
        </button>
      ),
    },
    {
      accessorKey: "phone",
      header: "WhatsApp number",
      cell: ({ row }) => row.original.phone
        ? <span dir="ltr" className="whitespace-nowrap text-sm text-muted-foreground">{row.original.phone}</span>
        : <span className="text-sm text-muted-foreground">Not provided</span>,
    },
    {
      id: "measurements",
      header: "Measurements",
      cell: ({ row }) => {
        const list = measurementsByContact.get(row.original.id) ?? [];
        const latest = list[0];
        if (!latest) {
          return (
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiRuler2Line}
              onClick={() => setSelectedContactId(row.original.id)}
            >
              Add sizes
            </Button>
          );
        }
        return (
          <button
            type="button"
            onClick={() => {
              setSelectedMeasurementId(latest.id);
              setSelectedContactId(row.original.id);
            }}
            aria-label={`View measurement version ${latest.version} for ${row.original.displayName}`}
            className="inline-flex items-center gap-1.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <StatusBadge variant="caption" color={latest.verifiedAt ? "lime" : "blue"}>
              v{latest.version} · {latest.verifiedAt ? "Verified" : "Needs verification"}
            </StatusBadge>
          </button>
        );
      },
    },
    {
      accessorFn: (contact) => contact.labels.join(", "),
      id: "labels",
      header: "Labels",
      cell: ({ row }) => row.original.labels.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {row.original.labels.slice(0, 3).map((label) => <StatusBadge key={label} variant="caption" color="neutral">{label}</StatusBadge>)}
          {row.original.labels.length > 3 && <span className="text-xs text-muted-foreground">+{row.original.labels.length - 3}</span>}
        </div>
      ) : <span className="text-sm text-muted-foreground">No labels</span>,
    },
    {
      accessorKey: "createdAt",
      header: "Added",
      cell: ({ row }) => <time dateTime={row.original.createdAt} className="whitespace-nowrap text-sm text-muted-foreground">{formatContactDate(row.original.createdAt)}</time>,
    },
  ], [measurementsByContact]);

  const toolbar = (
    <>
      <FilterGroup
        aria-label="Filter contacts by measurements"
        selectedKeys={new Set([filter])}
        onSelectionChange={(keys) => {
          const next = [...keys][0];
          if (next === "all" || next === "measured" || next === "unmeasured") setFilter(next);
        }}
        className="w-fit shrink-0"
      >
        <FilterOption id="all">All ({contacts.length})</FilterOption>
        <FilterOption id="measured">Measured</FilterOption>
        <FilterOption id="unmeasured">Needs sizes</FilterOption>
      </FilterGroup>
      <InputBase
        aria-label="Search contacts"
        placeholder="Search name, phone, label…"
        leadingIcon={RiSearchLine}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        fieldClassName="min-w-0 sm:w-[240px]"
      />
    </>
  );

  return (
    <>
      <PageHeader
        title="Clients"
        description="Client profiles and measurements"
        action={(
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiFileUploadLine}
              onClick={() => setIsNotionImportOpen(true)}
            >
              Import Notion JSON
            </Button>
            <Button
              size="small"
              leadingIcon={RiUserAddLine}
              onClick={() => setIsNewClientOpen(true)}
            >
              Add client
            </Button>
          </div>
        )}
      />

      <WorkspaceDataTable
        ariaLabel="Clients"
        columns={columns}
        data={visibleContacts}
        emptyMessage={contacts.length === 0 ? "No contacts yet. Add a client to get started." : "No matching contacts."}
        itemLabel="client"
        getRowId={(contact) => contact.id}
        onRowClick={(contact) => {
          setSelectedMeasurementId(null);
          setSelectedContactId(contact.id);
        }}
        toolbar={toolbar}
        pageSize={12}
        minTableWidth="min-w-[780px]"
        columnWidths={{
          displayName: "w-[230px]",
          phone: "w-[175px]",
          measurements: "w-[155px]",
          labels: "w-[200px]",
          createdAt: "w-[130px]",
        }}
      />

      {selectedContact && (
        <ClientProfileSheet
          key={selectedContact.id}
          contact={selectedContact}
          measurements={measurementsByContact.get(selectedContact.id) ?? []}
          focusedMeasurementId={selectedMeasurementId}
          onClose={() => {
            setSelectedContactId(null);
            setSelectedMeasurementId(null);
          }}
          onChanged={() => router.refresh()}
        />
      )}

      {isNewClientOpen && (
        <NewClientDialog
          onClose={() => setIsNewClientOpen(false)}
          onCreated={(newId) => {
            setIsNewClientOpen(false);
            setSelectedContactId(newId);
            router.refresh();
          }}
        />
      )}

      {isNotionImportOpen && (
        <NotionImportDialog
          onClose={() => setIsNotionImportOpen(false)}
          onImported={() => {
            setIsNotionImportOpen(false);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

// ── Client Profile & Versioned Measurements Slide-Over Sheet ─────────────────

function ClientProfileSheet({
  contact,
  measurements,
  focusedMeasurementId,
  onClose,
  onChanged,
}: {
  contact: WorkspaceContactRecord;
  measurements: ClientMeasurementRecord[];
  focusedMeasurementId: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [unitMode, setUnitMode] = useState<UnitMode>("raw");
  const [exportId, setExportId] = useState<string | null>(null);
  const exportTrigger = useRef<HTMLElement | null>(null);
  const exportRecord = measurements.find((record) => record.id === exportId);

  useEffect(() => {
    if (!exportRecord) exportTrigger.current?.focus();
  }, [exportRecord]);
  const [fullName, setFullName] = useState(contact.displayName);
  const [phone, setPhone] = useState(contact.phone ?? "");
  const [email, setEmail] = useState(contact.email ?? "");
  const [labelsText, setLabelsText] = useState(contact.labels.join(", "));
  const [notes, setNotes] = useState(contact.notes ?? "");
  const [outreachConsent, setOutreachConsent] = useState(contact.outreachConsent);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [isAddingMeasurement, setIsAddingMeasurement] = useState(measurements.length === 0);
  const [captureMode, setCaptureMode] = useState<MeasurementCaptureModeValue>("in_person");
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [measurementNotes, setMeasurementNotes] = useState("");
  const [isSavingMeasurement, setIsSavingMeasurement] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const measurementsSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!focusedMeasurementId) return;
    measurementsSectionRef.current?.scrollIntoView({ block: "start" });
  }, [focusedMeasurementId]);

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSavingProfile(true);
    setStatusMessage(null);
    const parsedLabels = labelsText
      .split(",")
      .map((l) => l.trim())
      .filter(Boolean);

    const result = await updateContactAction(contact.id, {
      fullName,
      phone: phone || null,
      email: email || null,
      labels: parsedLabels,
      notes: notes || null,
      outreachConsent,
    });
    setIsSavingProfile(false);
    if (!result.ok) {
      setStatusMessage({ type: "error", text: result.error });
      return;
    }
    setStatusMessage({ type: "ok", text: "Client profile updated." });
    onChanged();
  }

  async function handleSaveMeasurement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSavingMeasurement(true);
    setStatusMessage(null);
    const result = await createMeasurementAction({
      contactId: contact.id,
      captureMode,
      ...formValues,
      notes: measurementNotes || null,
    });
    setIsSavingMeasurement(false);
    if (!result.ok) {
      setStatusMessage({ type: "error", text: result.error });
      return;
    }
    setFormValues({});
    setMeasurementNotes("");
    setIsAddingMeasurement(false);
    setStatusMessage({ type: "ok", text: "New measurement version saved." });
    onChanged();
  }

  async function handleVerify(measurementId: string) {
    setVerifyingId(measurementId);
    const result = await verifyMeasurementAction(measurementId);
    setVerifyingId(null);
    if (!result.ok) {
      setStatusMessage({ type: "error", text: result.error });
      return;
    }
    onChanged();
  }

  return (
    <SheetOverlay onClose={onClose}>
      <Sheet label={contact.displayName} className="max-w-2xl">
        <SheetHeader
          title={exportRecord ? "Export measurements" : contact.displayName}
          onClose={onClose}
          closeLabel="Close client profile"
          className="items-start px-4 pb-2 pt-5 sm:px-6 sm:pt-6"
          titleClassName="min-w-0 text-2xl font-semibold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-3xl"
        />
        {exportRecord && <MeasurementExportPreview key={exportRecord.id} record={exportRecord} onBack={() => setExportId(null)} />}
        <SheetBody className={exportRecord ? "hidden" : "pt-4 sm:pt-4"}>
          <div className="flex flex-col gap-8">
            {statusMessage && (
              <p
                role={statusMessage.type === "error" ? "alert" : "status"}
                className={
                  statusMessage.type === "error"
                    ? "text-sm text-destructive"
                    : "text-sm text-secondary-foreground"
                }
              >
                {statusMessage.text}
              </p>
            )}

            {/* Profile Form */}
            <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
              <h3 className="text-sm font-semibold text-foreground">Client profile</h3>
              <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                <Input label="Full name" value={fullName} onChange={setFullName} isRequired />
                <Input label="WhatsApp phone" placeholder="+233..." value={phone} onChange={setPhone} />
                <Input label="Email" type="email" value={email} onChange={setEmail} />
                <Input
                  label="Labels (comma-separated)"
                  placeholder="VIP, Groom, Wedding Party"
                  value={labelsText}
                  onChange={setLabelsText}
                />
              </div>
              <Textarea
                label="Style & fit notes"
                placeholder="Prefers slim-tapered trousers, high collar…"
                value={notes}
                onChange={setNotes}
                rows={2}
              />
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Checkbox checked={outreachConsent} onCheckedChange={(checked) => setOutreachConsent(checked === true)} />
                  Client opted in to WhatsApp collection previews & reminders
                </label>
                <Button type="submit" size="small" leadingIcon={RiSaveLine} disabled={isSavingProfile}>
                  {isSavingProfile ? "Saving…" : "Save profile"}
                </Button>
              </div>
            </form>

            {/* Bespoke Measurements Section */}
            <section ref={measurementsSectionRef} className="flex scroll-mt-4 flex-col gap-4 border-t border-border pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Measurements ({measurements.length})</h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <FilterGroup
                    aria-label="Measurement unit"
                    selectedKeys={new Set([unitMode])}
                    onSelectionChange={(keys) => {
                      const key = [...keys][0];
                      if (key === "raw" || key === "in" || key === "cm") setUnitMode(key);
                    }}
                  >
                    <FilterOption id="raw">As recorded</FilterOption>
                    <FilterOption id="in">Inches</FilterOption>
                    <FilterOption id="cm">CM</FilterOption>
                  </FilterGroup>

                  <Button
                    size="small"
                    variant={isAddingMeasurement ? "secondary" : "primary"}
                    leadingIcon={RiAddLine}
                    onClick={() => setIsAddingMeasurement((v) => !v)}
                  >
                    {isAddingMeasurement ? "Hide form" : "New version"}
                  </Button>
                </div>
              </div>

              {isAddingMeasurement && (
                <form
                  onSubmit={handleSaveMeasurement}
                  className="flex flex-col gap-4 border border-border bg-card p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm font-medium font-semibold text-foreground">
                      Record new measurement snapshot
                    </p>
                    <div className="w-48">
                      <Select
                        aria-label="Capture mode"
                        selectedKey={captureMode}
                        onSelectionChange={(key) => {
                          if (typeof key === "string") setCaptureMode(key as MeasurementCaptureModeValue);
                        }}
                      >
                        <SelectItem id="in_person">In-person fitting</SelectItem>
                        <SelectItem id="virtual">Virtual / Self-measured</SelectItem>
                        <SelectItem id="notion_import">Notion import</SelectItem>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold text-muted-foreground">Upper body</p>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {UPPER_FIELDS.map((field) => (
                        <Input
                          key={field.inputKey}
                          label={field.label}
                          placeholder="e.g. 16.5 or 42cm"
                          value={formValues[field.inputKey] ?? ""}
                          onChange={(val) => setFormValues((prev) => ({ ...prev, [field.inputKey]: val }))}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold text-muted-foreground">Lower body</p>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {LOWER_FIELDS.map((field) => (
                        <Input
                          key={field.inputKey}
                          label={field.label}
                          placeholder="e.g. 34"
                          value={formValues[field.inputKey] ?? ""}
                          onChange={(val) => setFormValues((prev) => ({ ...prev, [field.inputKey]: val }))}
                        />
                      ))}
                    </div>
                  </div>

                  <Textarea
                    label="Tailor fitting notes"
                    placeholder="Drop shoulder 0.5in, relaxed Agbada drape…"
                    value={measurementNotes}
                    onChange={setMeasurementNotes}
                    rows={2}
                  />

                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="secondary" size="small" onClick={() => setIsAddingMeasurement(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" size="small" leadingIcon={RiRuler2Line} disabled={isSavingMeasurement}>
                      {isSavingMeasurement ? "Saving…" : "Save measurement v" + (measurements.length + 1)}
                    </Button>
                  </div>
                </form>
              )}

              {measurements.map((record) => (
                <div
                  key={record.id}
                  className={`flex scroll-mt-4 flex-col gap-4 border border-border bg-card p-4 ${record.id === focusedMeasurementId ? "ring-2 ring-primary" : ""}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge variant="bold" color="blue">Version {record.version}</StatusBadge>
                      <span className="text-xs text-muted-foreground">
                        {formatContactDate(record.dateTaken)} · {record.captureMode.replace("_", " ")}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                    {record.verifiedAt ? (
                      <StatusBadge variant="caption" color="lime">
                        <RiCheckDoubleLine className="me-1 size-3.5" />
                        Verified{record.verifiedBy ? ` by ${record.verifiedBy}` : ""}
                      </StatusBadge>
                    ) : (
                      <Button
                        size="small"
                        variant="secondary"
                        leadingIcon={RiCheckDoubleLine}
                        disabled={verifyingId === record.id}
                        onClick={() => void handleVerify(record.id)}
                      >
                        {verifyingId === record.id ? "Verifying…" : "Mark verified"}
                      </Button>
                    )}
                      <Button
                        type="button"
                        size="small"
                        variant="secondary"
                        leadingIcon={RiDownloadLine}
                        onClick={(event) => {
                          exportTrigger.current = event.currentTarget;
                          setExportId(record.id);
                        }}
                      >
                        Export
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                    {[{ title: "Top", fields: UPPER_FIELDS }, { title: "Trousers", fields: LOWER_FIELDS }].map(({ title, fields }) => {
                      const recordedFields = fields.filter(({ key }) => record[key]);
                      if (!recordedFields.length) return null;
                      return (
                        <section key={title}>
                          <h4 className="border-b border-border pb-2 text-xs font-semibold text-foreground">{title}</h4>
                          <dl className="divide-y divide-border">
                            {recordedFields.map(({ key, label }) => (
                              <div key={key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-baseline gap-3 py-2 text-sm">
                                <dt className="text-muted-foreground">{label}</dt>
                                <dd className="max-w-28 text-end font-medium text-foreground tabular-nums [overflow-wrap:anywhere]">
                                  {formatMeasurementValue(record[key], unitMode)}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </section>
                      );
                    })}
                  </div>

                  {record.notes && (
                    <p className="text-xs text-muted-foreground">Notes: {record.notes}</p>
                  )}
                </div>
              ))}
            </section>
          </div>
        </SheetBody>
      </Sheet>
    </SheetOverlay>
  );
}

// ── New Client Dialog ────────────────────────────────────────────────────────

function NewClientDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (contactId: string) => void;
}) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [labels, setLabels] = useState("VIP");
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    const result = await createContactAction({
      fullName,
      phone: phone || null,
      email: email || null,
      labels: labels.split(",").map((l) => l.trim()).filter(Boolean),
      notes: notes || null,
    });
    setIsSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onCreated(result.data.id);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-0 sm:max-w-lg">
          <div className="flex items-start justify-between gap-4 border-b border-border p-5">
            <div>
              <DialogTitle>Add client</DialogTitle>
              <p className="mt-1 text-sm text-muted-foreground">Create a client profile and measurement card.</p>
            </div>
            <Button variant="ghost" iconOnly leadingIcon={RiCloseLine} aria-label="Close" onClick={onClose} />
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-5">
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Input label="Full name" placeholder="Kwabena Mensah" value={fullName} onChange={setFullName} isRequired />
            <Input label="WhatsApp phone" placeholder="+233 24 000 0000" value={phone} onChange={setPhone} />
            <Input label="Email" type="email" placeholder="client@example.com" value={email} onChange={setEmail} />
            <Input label="Labels" placeholder="VIP, Groom" value={labels} onChange={setLabels} />
            <Textarea label="Notes" placeholder="Preferred fabrics, fit notes…" value={notes} onChange={setNotes} rows={2} />
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
              <Button type="submit" leadingIcon={RiUserAddLine} disabled={isSaving}>
                {isSaving ? "Saving…" : "Save client"}
              </Button>
            </div>
          </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Notion JSON Import Dialog ────────────────────────────────────────────────

function NotionImportDialog({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: () => void;
}) {
  const [jsonText, setJsonText] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      setError("Invalid JSON. Paste an array of Notion client measurement objects.");
      return;
    }

    if (!Array.isArray(parsed) || parsed.length === 0) {
      setError("JSON must be a non-empty array of client measurement objects.");
      return;
    }

    setIsImporting(true);
    const result = await importNotionMeasurementsAction(parsed as NotionMeasurementImportEntry[]);
    setIsImporting(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onImported();
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-0 sm:max-w-xl">
          <div className="flex items-start justify-between gap-4 border-b border-border p-5">
            <div>
              <DialogTitle>
                Import Notion measurements
              </DialogTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Paste exported JSON rows (`clientName`, `chest`, `waist`, `shoulder`, `sleeveLength`, etc.).
              </p>
            </div>
            <Button variant="ghost" iconOnly leadingIcon={RiCloseLine} aria-label="Close" onClick={onClose} />
          </div>
          <form onSubmit={handleImport} className="flex flex-col gap-4 p-5">
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Textarea
              label="Notion JSON payload"
              placeholder='[{"clientName": "Kofi Boateng", "neck": "16", "chest": "42", "waist": "34", "trouserLength": "41"}]'
              value={jsonText}
              onChange={setJsonText}
              rows={7}
              isRequired
            />
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
              <Button type="submit" leadingIcon={RiFileUploadLine} disabled={isImporting}>
                {isImporting ? "Importing…" : "Import measurements"}
              </Button>
            </div>
          </form>
      </DialogContent>
    </Dialog>
  );
}

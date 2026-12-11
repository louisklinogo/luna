"use client";

import { useEffect, useRef, useState } from "react";
import { RiArrowLeftLine, RiFilePdf2Line, RiImageLine } from "@remixicon/react";
import { MEASUREMENT_FIELD_SPECS } from "@luna/domain";
import type { ClientMeasurementRecord } from "@luna/database";
import { SheetBody, SheetFooter } from "@/components/sheet";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/workspace-button";
import { StatusBadge } from "@/components/workspace-controls";

const captureLabels = {
  in_person: "In-person fitting",
  virtual: "Virtual fitting",
  notion_import: "Notion import",
} satisfies Record<ClientMeasurementRecord["captureMode"], string>;

const dateFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "long",
  timeZone: "UTC",
});

type ExportFormat = "png" | "pdf";

export function MeasurementExportPreview({
  record,
  onBack,
}: {
  record: ClientMeasurementRecord;
  onBack: () => void;
}) {
  const previewRef = useRef<HTMLElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const [includeBlank, setIncludeBlank] = useState(false);
  const [pending, setPending] = useState<ExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    backRef.current?.focus();
  }, []);

  const fields = MEASUREMENT_FIELD_SPECS.filter((field) => includeBlank || record[field.key]);

  async function download(format: ExportFormat) {
    const preview = previewRef.current;
    if (!preview || pending) return;

    setPending(format);
    setError(null);
    try {
      const slug = record.contactName.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
      const filename = [slug, "measurements", `v${record.version}`].filter(Boolean).join("-");
      const { toCanvas } = await import("html-to-image");
      const canvas = await toCanvas(preview, {
        pixelRatio: Math.max(2, 1600 / preview.offsetWidth),
      });

      if (format === "png") {
        const link = document.createElement("a");
        link.download = filename + ".png";
        link.href = canvas.toDataURL("image/png");
        link.click();
      } else {
        await savePdf(canvas, filename);
      }
    } catch {
      setError(`Couldn't prepare the ${format.toUpperCase()}. Try downloading again.`);
    } finally {
      setPending(null);
    }
  }

  return (
    <>
      <SheetBody className="bg-muted/40">
        <div className="mx-auto flex max-w-xl flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button ref={backRef} variant="ghost" size="small" leadingIcon={RiArrowLeftLine} onClick={onBack}>
              Back to measurements
            </Button>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={includeBlank}
                disabled={pending !== null}
                onCheckedChange={(checked) => setIncludeBlank(checked === true)}
              />
              Include blank fields
            </label>
          </div>

          <article ref={previewRef} className="flex flex-col gap-5 border border-border bg-card p-4 text-card-foreground sm:p-6">
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="mb-1 text-xs font-medium text-muted-foreground">Client measurements</p>
                <h2 className="text-xl font-semibold tracking-tight [overflow-wrap:anywhere]">{record.contactName}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Version {record.version} · <time dateTime={record.dateTaken}>{dateFormat.format(new Date(record.dateTaken))}</time>
                </p>
              </div>
              <StatusBadge color={record.verifiedAt ? "lime" : "yellow"}>
                {record.verifiedAt ? "Verified" : "Needs verification"}
              </StatusBadge>
            </header>

            <p className="border-t border-border pt-3 text-sm text-muted-foreground [overflow-wrap:anywhere]">
              {captureLabels[record.captureMode]}
              {record.measuredBy && ` · Measured by ${record.measuredBy}`}
            </p>

            <div className="grid gap-5 sm:grid-cols-2">
              {([{ key: "top", title: "Top" }, { key: "trousers", title: "Trousers" }] as const).map(({ key, title }) => {
                const group = fields.filter((field) => field.group === key);
                return (
                  <section key={key} className="min-w-0">
                    <h3 className="border-b border-border pb-2 text-sm font-semibold">{title}</h3>
                    {group.length ? (
                      <dl className="divide-y divide-border">
                        {group.map((field) => (
                          <div key={field.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-baseline gap-2 py-2 text-sm">
                            <dt>{field.label}</dt>
                            <dd className="max-w-28 text-end font-medium tabular-nums [overflow-wrap:anywhere]">{record[field.key] || "—"}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : <p className="py-2 text-sm text-muted-foreground">No measurements recorded.</p>}
                  </section>
                );
              })}
            </div>

            {record.notes && (
              <section className="border-t border-border pt-3">
                <h3 className="text-sm font-semibold">Fitting notes</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{record.notes}</p>
              </section>
            )}
          </article>
        </div>
      </SheetBody>

      <SheetFooter className="flex-wrap">
        {error && <p role="alert" className="w-full text-sm text-destructive">{error}</p>}
        <Button variant="secondary" leadingIcon={RiImageLine} disabled={pending !== null} onClick={() => void download("png")}>
          {pending === "png" ? "Preparing PNG…" : "Download PNG"}
        </Button>
        <Button leadingIcon={RiFilePdf2Line} disabled={pending !== null} onClick={() => void download("pdf")}>
          {pending === "pdf" ? "Preparing PDF…" : "Download PDF"}
        </Button>
      </SheetFooter>
    </>
  );
}

async function savePdf(canvas: HTMLCanvasElement, filename: string) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ format: "a4", unit: "mm" });
  const margin = 10;
  const width = pdf.internal.pageSize.getWidth() - 2 * margin;
  const height = pdf.internal.pageSize.getHeight() - 2 * margin;
  const scale = Math.min(width / canvas.width, height / canvas.height);
  pdf.addImage(canvas, "PNG", (pdf.internal.pageSize.getWidth() - canvas.width * scale) / 2, margin, canvas.width * scale, canvas.height * scale);
  pdf.save(filename + ".pdf");
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { RiArrowRightLine, RiCheckLine, RiShieldCheckLine } from "@remixicon/react";
import { MEASUREMENT_FIELD_SPECS } from "@luna/domain";
import { resolvePendingActionAction } from "@/app/cimantikos-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type ProposalPreview = {
  proposalId: string;
  actionKind: string;
  summary: string;
  details: string[];
  expiresAt: string;
};

type Decision = "confirm" | "reject";

const fieldLabels = new Map<string, string>(
  MEASUREMENT_FIELD_SPECS.map(({ key, label }) => [key, label]),
);

export function proposalFromOutput(output: unknown): ProposalPreview | null {
  if (!output || typeof output !== "object") return null;
  const proposal = output as Partial<ProposalPreview>;
  if (
    typeof proposal.proposalId !== "string" ||
    typeof proposal.actionKind !== "string" ||
    typeof proposal.summary !== "string" ||
    typeof proposal.expiresAt !== "string" ||
    !Number.isFinite(Date.parse(proposal.expiresAt)) ||
    !Array.isArray(proposal.details) ||
    !proposal.details.every((detail) => typeof detail === "string")
  ) return null;

  return proposal as ProposalPreview;
}

function ProposalDetails({ details }: { details: string[] }) {
  return (
    <dl className="grid gap-0 divide-y divide-border">
      {details.map((detail, index) => {
        const separator = detail.indexOf(": ");
        const key = separator < 0 ? "" : detail.slice(0, separator);
        const value = separator < 0 ? detail : detail.slice(separator + 2);
        const sleeveLengths = key === "sleeveLength" ? value.split("/").map((part) => part.trim()) : [];
        const [threeQuarter, full] = sleeveLengths;

        return (
          <div key={index} className="grid min-w-0 gap-1 py-2.5 sm:grid-cols-[9rem_1fr] sm:gap-4">
            <dt className="text-sm text-muted-foreground">
              {fieldLabels.get(key) ?? (key || "Detail")}
            </dt>
            <dd className="min-w-0 whitespace-pre-wrap wrap-break-word text-sm font-medium text-foreground">
              {sleeveLengths.length === 2 && threeQuarter && full
                ? `Three-quarter ${threeQuarter} · Full ${full}`
                : value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function ChatProposal({ proposal }: { proposal: ProposalPreview }) {
  const [decision, setDecision] = useState<Decision | null>(null);
  const [pending, setPending] = useState<Decision | null>(null);
  const [measurementId, setMeasurementId] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const resolving = useRef(false);

  useEffect(() => {
    const delay = Math.max(0, Date.parse(proposal.expiresAt) - Date.now());
    const timer = window.setTimeout(() => setExpired(true), delay);
    return () => window.clearTimeout(timer);
  }, [proposal.expiresAt]);

  async function resolve(next: Decision) {
    if (resolving.current || decision || Date.parse(proposal.expiresAt) <= Date.now()) return;
    resolving.current = true;
    setPending(next);
    setError(null);
    try {
      const result = await resolvePendingActionAction(proposal.proposalId, next, proposal.actionKind);
      if (result.ok) {
        setMeasurementId(result.measurementId);
        setDecision(next);
      } else {
        setError(result.error);
      }
    } catch {
      setError("Couldn’t complete your decision. Please try again.");
    } finally {
      resolving.current = false;
      setPending(null);
    }
  }

  const status = decision === "confirm" ? "Confirmed" : decision === "reject" ? "Rejected" : expired ? "Expired" : "Needs review";

  return (
    <section aria-label="Proposed change" className="overflow-hidden rounded-md border bg-card">
      <div className="flex items-start gap-3 border-b bg-muted/40 px-4 py-4 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-md border bg-background text-muted-foreground">
          <RiShieldCheckLine className="size-5" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <Badge variant="outline" className="rounded-full px-2" role="status">{status}</Badge>
          <h3 className="wrap-break-word text-base font-medium text-foreground">{proposal.summary}</h3>
        </div>
      </div>
      <div className="grid gap-3 px-4 py-3 sm:px-5">
        <ProposalDetails details={proposal.details} />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 sm:px-5">
        {(decision || expired) && (
          <p className="text-xs text-muted-foreground">
            {decision === "confirm" ? "Change applied." : decision === "reject" ? "No change was made." : "Ask Luna for a new proposal."}
          </p>
        )}
        {!decision && !expired && (
          <div className="ms-auto flex gap-2">
            <Button size="sm" variant="outline" disabled={!!pending} onClick={() => void resolve("reject")}>
              {pending === "reject" ? "Rejecting…" : "Reject"}
            </Button>
            <Button size="sm" disabled={!!pending} onClick={() => void resolve("confirm")}>
              <RiCheckLine aria-hidden />
              {pending === "confirm" ? "Applying…" : "Confirm change"}
            </Button>
          </div>
        )}
        {decision === "confirm" && measurementId && (
          <Link
            href={`/contacts?measurementId=${measurementId}`}
            className="ms-auto inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            View saved measurements <RiArrowRightLine className="size-4 rtl:rotate-180" aria-hidden />
          </Link>
        )}
      </div>
    </section>
  );
}

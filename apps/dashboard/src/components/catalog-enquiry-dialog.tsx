"use client";

import { useEffect, useState } from "react";
import type { CatalogEnquiryRecord, CatalogItemRecord } from "@luna/database";
import { getCatalogEnquiriesAction } from "@/app/catalog-actions";
import { ButtonLink } from "@/components/workspace-button";
import { Sheet, SheetBody, SheetHeader, SheetOverlay } from "@/components/sheet";

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

export function CatalogEnquiryDialog({
  item,
  onClose,
}: {
  item: CatalogItemRecord;
  onClose: () => void;
}) {
  const [rows, setRows] = useState<CatalogEnquiryRecord[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCatalogEnquiriesAction(item.id).then((records) => {
      if (!cancelled) setRows(records ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [item.id]);

  return (
    <SheetOverlay onClose={onClose}>
      <Sheet label={`Enquiries for ${item.name}`} className="max-w-lg">
        <SheetHeader
          title={`Enquiries for ${item.name}`}
          onClose={onClose}
          closeLabel="Close enquiries dialog"
        />

        <SheetBody>
          {rows === null ? (
            <p className="text-sm text-muted-foreground">Loading enquiries…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No enquiries linked yet. They appear here when a conversation is linked to this item.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {rows.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {row.contactName ?? "Unknown contact"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(row.createdAt)}
                      {row.variantName ? ` · ${row.variantName}` : ""}
                      {row.createdBy === null && row.conversationId === null ? " · linked manually" : ""}
                    </p>
                  </div>
                  {row.conversationId && (
                    <ButtonLink href="/inbox" variant="secondary" size="small">
                      Open conversation
                    </ButtonLink>
                  )}
                </li>
              ))}
            </ul>
          )}
        </SheetBody>
      </Sheet>
    </SheetOverlay>
  );
}

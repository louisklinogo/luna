"use client";

import type { ReactNode } from "react";
import { RiCloseLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Sheet as UiSheet, SheetClose, SheetContent, SheetHeader as UiSheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export function SheetOverlay({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return <UiSheet open onOpenChange={(open) => { if (!open) onClose(); }}>{children}</UiSheet>;
}

export function Sheet({ className, children }: { label: string; className?: string; children: ReactNode }) {
  return <SheetContent showCloseButton={false} className={cn("data-[side=right]:w-full data-[side=right]:sm:max-w-2xl", className)}>{children}</SheetContent>;
}

export function SheetHeader({ title, closeLabel, className, titleClassName }: {
  title: string;
  onClose: () => void;
  closeLabel: string;
  className?: string;
  titleClassName?: string;
}) {
  return (
    <UiSheetHeader className={cn("flex-row items-center justify-between gap-4", className)}>
      <SheetTitle className={titleClassName}>{title}</SheetTitle>
      <SheetClose render={<Button size="icon-sm" variant="ghost" aria-label={closeLabel} />}><RiCloseLine aria-hidden /></SheetClose>
    </UiSheetHeader>
  );
}

export function SheetBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("min-h-0 flex-1 overflow-y-auto p-4 sm:p-6", className)}>{children}</div>;
}

export function SheetFooter({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex items-center justify-end gap-2 border-t p-4", className)}>{children}</div>;
}

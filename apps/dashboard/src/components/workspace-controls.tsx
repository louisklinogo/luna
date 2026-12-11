"use client";

import type { ComponentProps, ReactNode } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

export function InitialsAvatar({ size, initials }: { size?: "sm" | "md"; initials: string }) {
  return <Avatar aria-hidden size={size === "sm" ? "sm" : "default"}><AvatarFallback>{initials}</AvatarFallback></Avatar>;
}

export function FilterGroup({
  selectedKeys, onSelectionChange, className, ...props
}: Omit<ComponentProps<typeof ToggleGroup>, "value" | "onValueChange" | "children"> & {
  selectedKeys: Set<string>;
  onSelectionChange: (keys: Set<string>) => void;
  children: ReactNode;
}) {
  return <ToggleGroup {...props} value={[...selectedKeys]} deselectable={false} variant="outline" size="sm" spacing={0}
    onValueChange={(keys) => onSelectionChange(new Set(keys))}
    className={cn("inline-flex max-w-full flex-wrap items-center gap-px", className)} />;
}

export function FilterOption({ id, children }: { id: string; children: ReactNode }) {
  return <ToggleGroupItem value={id}>{children}</ToggleGroupItem>;
}

export type StatusColor = "blue" | "cyan" | "gray" | "lime" | "neutral" | "orange" | "purple" | "red" | "rose" | "yellow";

const statusColorClasses: Record<StatusColor, string> = {
  blue: "border-primary/30 bg-primary/10 text-primary",
  cyan: "border-primary/30 bg-primary/10 text-primary",
  gray: "border-border bg-muted text-muted-foreground",
  lime: "border-success/35 bg-success/15 text-success-foreground",
  neutral: "border-border bg-muted text-muted-foreground",
  orange: "border-warning/35 bg-warning/15 text-warning-foreground",
  purple: "border-secondary bg-secondary text-secondary-foreground",
  red: "border-destructive/35 bg-destructive/10 text-destructive",
  rose: "border-destructive/35 bg-destructive/10 text-destructive",
  yellow: "border-warning/35 bg-warning/15 text-warning-foreground",
};

export function statusColorClassName(color: StatusColor): string {
  return statusColorClasses[color];
}

export function StatusBadge({
  variant, color, children,
}: {
  variant?: "caption" | "bold";
  color?: StatusColor;
  children: ReactNode;
}) {
  const badgeVariant = color === "red" || color === "rose" ? "destructive" : variant === "bold" ? "secondary" : "outline";
  return <Badge variant={badgeVariant} className={cn("rounded-full", color ? statusColorClassName(color) : undefined)}>{children}</Badge>;
}

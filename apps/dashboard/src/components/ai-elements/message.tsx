"use client";

import { cjk } from "@streamdown/cjk";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import { mermaid } from "@streamdown/mermaid";
import type { UIMessage } from "ai";
import { Streamdown } from "streamdown";
import type { ComponentProps, HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type MessageProps = HTMLAttributes<HTMLDivElement> & {
  from: UIMessage["role"];
};

export function Message({ from, className, ...props }: MessageProps) {
  return (
    <div
      data-slot="ai-message"
      data-from={from}
      className={cn(
        "flex w-full flex-col gap-2",
        from === "user" && "ml-auto max-w-[88%] items-end",
        from === "assistant" && "max-w-full items-start",
        className,
      )}
      {...props}
    />
  );
}

export function MessageContent({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="ai-message-content"
      className={cn(
        "min-w-0 max-w-full text-sm leading-6",
        className,
      )}
      {...props}
    />
  );
}

const streamdownPlugins = { cjk, code, math, mermaid };

export function MessageResponse({
  className,
  ...props
}: ComponentProps<typeof Streamdown>) {
  return (
    <Streamdown
      plugins={streamdownPlugins}
      className={cn(
        "min-w-0 wrap-break-word [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
        className,
      )}
      {...props}
    />
  );
}

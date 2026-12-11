"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  RiArrowDownLine,
  RiArrowUpLine,
  RiCalendarLine,
  RiCheckboxCircleLine,
  RiErrorWarningLine,
  RiRuler2Line,
  RiSearchLine,
  RiStopLine,
} from "@remixicon/react";
import { useChat } from "@ai-sdk/react";
import { getToolName, isToolUIPart, type UIMessage } from "ai";
import { useTriggerChatTransport } from "@trigger.dev/sdk/chat/react";
import { authorizeWorkspaceChatMessage, mintWorkspaceChatToken, startWorkspaceChatSession } from "@/app/chat/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { ChatProposal, proposalFromOutput } from "@/components/chat/chat-proposal";
import { cn as cx } from "@/lib/utils";

const starters = [
  { label: "Today’s fittings", icon: RiCalendarLine, kind: "today" },
  { label: "Find a client", icon: RiSearchLine, kind: "draft", prompt: "Find a client named " },
  { label: "Record measurements", icon: RiRuler2Line, kind: "draft", prompt: "I want to record measurements for " },
] as const;

const activityLabels: Record<string, string> = {
  searchContacts: "Client lookup",
  getClientMeasurements: "Measurement lookup",
  searchOrders: "Order lookup",
  listAppointments: "Checked the calendar",
  listAvailability: "Checked availability",
  listTasks: "Checked tasks",
  getFinancialSummary: "Checked finances",
};

function ChatMessage({ message, streaming }: { message: UIMessage; streaming: boolean }) {
  if (message.role === "user") {
    return (
      <Message from="user" aria-label="Your message" className="max-w-[88%]">
        <MessageContent className="rounded-md bg-secondary px-4 py-3">
        {message.parts.map((part, index) => part.type === "text" && (
          <p key={index} className="whitespace-pre-wrap wrap-break-word text-sm leading-6">{part.text}</p>
        ))}
        </MessageContent>
      </Message>
    );
  }

  if (message.role !== "assistant") return null;
  const parts = message.parts.filter((part) => (part.type === "text" && part.text.trim()) || isToolUIPart(part));
  if (!parts.length) return null;

  return (
    <Message from="assistant" aria-label="Luna" className="max-w-full gap-2">
      <p className="text-xs font-medium text-muted-foreground">Luna</p>
      <MessageContent className="max-w-full gap-3 p-0 text-sm">
      {parts.map((part, index) => {
        if (part.type === "text") {
          return (
            <MessageResponse
              key={index}
              mode={streaming ? "streaming" : "static"}
              disallowedElements={["img"]}
              className="min-w-0 wrap-break-word text-sm leading-6 [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-s-2 [&_blockquote]:border-border [&_blockquote]:ps-3 [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-medium [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3"
            >
              {part.text}
            </MessageResponse>
          );
        }
        if (!isToolUIPart(part)) return null;

        if (part.state === "output-available") {
          const proposal = proposalFromOutput(part.output);
          if (proposal) return <ChatProposal key={proposal.proposalId} proposal={proposal} />;
          const label = activityLabels[getToolName(part)];
          if (!label) return null;
          return (
            <p key={part.toolCallId} className="flex items-center gap-2 text-xs text-muted-foreground">
              <RiCheckboxCircleLine className="size-4" aria-hidden /> {label}
            </p>
          );
        }

        if (part.state === "output-error" || part.state === "output-denied") {
          return (
            <p key={part.toolCallId} className="flex items-center gap-2 text-xs text-destructive">
              <RiErrorWarningLine className="size-4" aria-hidden /> A workspace action couldn’t be completed.
            </p>
          );
        }

        return null;
      })}
      </MessageContent>
    </Message>
  );
}

export function PwaChat({ chatId, memberName, workspaceName, workspaceTimezone }: {
  chatId: string;
  memberName: string;
  workspaceName: string;
  workspaceTimezone: string;
}) {
  const [draft, setDraft] = useState("");
  const [authorizing, setAuthorizing] = useState(false);
  const [authorizationFailed, setAuthorizationFailed] = useState(false);
  const [scrollFade, setScrollFade] = useState(0);
  const [awayFromLatest, setAwayFromLatest] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const sending = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const transport = useTriggerChatTransport({
    task: "luna-pwa-agent",
    accessToken: ({ chatId: sessionId }) => mintWorkspaceChatToken(sessionId),
    startSession: ({ chatId: sessionId }) => startWorkspaceChatSession({ chatId: sessionId }),
  });
  const { messages, sendMessage, status, stop, error, clearError } = useChat({ id: chatId, transport });
  const hasMessages = messages.length > 0;
  const isBusy = status === "submitted" || status === "streaming";
  const lastMessage = messages.at(-1);
  const waitingForReply = isBusy && (lastMessage?.role !== "assistant" ||
    !lastMessage.parts.some((part) => part.type === "text" && part.text.trim()));

  useEffect(() => {
    if (followLatest.current && hasMessages) {
      const viewport = scrollRef.current;
      viewport?.scrollTo({ top: viewport.scrollHeight });
    }
  }, [hasMessages, messages, status]);

  function updateScroll() {
    const viewport = scrollRef.current;
    if (!viewport) return;
    const distance = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
    followLatest.current = distance < 48;
    setAwayFromLatest(!followLatest.current);
    setScrollFade(Math.min(1, Math.max(0, viewport.scrollTop) / 24));
  }

  function jumpToLatest() {
    followLatest.current = true;
    const viewport = scrollRef.current;
    viewport?.scrollTo({ top: viewport.scrollHeight });
  }

  async function submitMessage(value: string) {
    const text = value.trim();
    if (!text || isBusy || sending.current) return;

    sending.current = true;
    setAuthorizing(true);
    setAuthorizationFailed(false);
    clearError();
    try {
      const metadata = await authorizeWorkspaceChatMessage(chatId);
      followLatest.current = true;
      setAwayFromLatest(false);
      setDraft((current) => current.trim() === text ? "" : current);
      setAuthorizing(false);
      await sendMessage({ text }, { metadata });
    } catch {
      setAuthorizationFailed(true);
    } finally {
      sending.current = false;
      setAuthorizing(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitMessage(draft);
  }

  function handleStarter(starter: (typeof starters)[number]) {
    const prompt = starter.kind === "today"
      ? "Show fittings scheduled on " + new Intl.DateTimeFormat("en-GB", {
        dateStyle: "long",
        timeZone: workspaceTimezone,
      }).format(new Date()) + " (" + workspaceTimezone + ")."
      : starter.prompt;
    if (starter.kind === "today" && !draft.trim()) {
      void submitMessage(prompt);
      return;
    }
    setDraft((current) => current.trim() ? current.trimEnd() + "\n" + prompt : prompt);
    textareaRef.current?.focus();
  }

  const firstName = memberName.trim().split(/\s+/)[0];
  const notice = authorizationFailed
    ? "Couldn’t send your message. Please try again."
    : error ? "Luna couldn’t finish that reply. You can send another message." : null;

  return (
    <section aria-label={`Ask Luna for ${workspaceName}`} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className={cx("relative flex min-h-0 flex-1 flex-col", !hasMessages && "overflow-y-auto")}>
        <div className={cx("relative min-h-0 flex-1", !hasMessages && "hidden")}>
          <div
            ref={scrollRef}
            onScroll={updateScroll}
            tabIndex={0}
            aria-label="Conversation with Luna"
            className="absolute inset-0 overflow-y-auto px-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6"
          >
            <div role="log" aria-label="Conversation messages" className="mx-auto flex w-full max-w-[45rem] flex-col gap-7 py-6 sm:py-9">
              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} streaming={status === "streaming" && lastMessage?.id === message.id} />
              ))}
              {waitingForReply && (
                <p role="status" className="text-sm text-muted-foreground">Preparing a reply…</p>
              )}
            </div>
          </div>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-1 h-6" aria-hidden="true">
            <div className="absolute inset-x-0 top-0 h-6 backdrop-blur-[1px] [mask-image:linear-gradient(to_bottom,black_45%,transparent)]" style={{ opacity: scrollFade }} />
            <div className="absolute inset-x-0 top-0 h-4 backdrop-blur-[4px] [mask-image:linear-gradient(to_bottom,black_35%,transparent)]" style={{ opacity: scrollFade }} />
            <div className="absolute inset-x-0 top-0 h-6 bg-linear-to-b from-background to-transparent" style={{ opacity: scrollFade }} />
          </div>
          {awayFromLatest && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
              <Button type="button" variant="outline" size="sm" className="pointer-events-auto rounded-full" onClick={jumpToLatest}>
                <RiArrowDownLine aria-hidden /> Latest
              </Button>
            </div>
          )}
        </div>

        <div className={cx(
          "mx-auto flex w-full max-w-3xl shrink-0 flex-col px-4 sm:px-6",
          hasMessages ? "gap-2 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2" : "gap-5 pb-8 pt-12 sm:gap-6 sm:pt-[min(12vh,6rem)]",
        )}>
          {!hasMessages && (
            <h1 className="text-center text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
              {firstName ? `Hi, ${firstName}.` : "Ask Luna"}
            </h1>
          )}

          {notice && <p role="alert" className="text-sm text-destructive">{notice}</p>}

          <form onSubmit={handleSubmit} className="flex flex-col gap-2">
            <div className="grid gap-1 border bg-card p-2 shadow-sm transition-shadow focus-within:border-ring focus-within:shadow-md">
              <Textarea
                ref={textareaRef}
                aria-label="Message Luna"
                placeholder={hasMessages ? "Message Luna…" : "Ask about a client, fitting, or order…"}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                rows={hasMessages ? 1 : 2}
                maxLength={10000}
                className="field-sizing-content max-h-40 min-h-12 resize-none border-0 bg-transparent px-2 py-2 text-sm leading-6 shadow-none focus-visible:border-0 focus-visible:ring-0"
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    event.currentTarget.closest("form")?.requestSubmit();
                  }
                }}
              />
              <div className="flex items-center justify-end gap-2 px-1">
                {authorizing && <span role="status" className="sr-only">Sending…</span>}
                {isBusy ? (
                  <Button type="button" variant="outline" size="icon-sm" aria-label="Stop reply" title="Stop reply" onClick={() => void stop()}><RiStopLine aria-hidden /></Button>
                ) : (
                  <Button type="submit" size="icon-sm" aria-label="Send message" title="Send message" disabled={authorizing || !draft.trim()}><RiArrowUpLine aria-hidden /></Button>
                )}
              </div>
            </div>
          </form>

          {!hasMessages && (
            <div className="mx-auto flex max-w-full flex-wrap justify-center gap-2" aria-label="Suggested prompts">
              {starters.map((starter) => {
                const Icon = starter.icon;
                return (
                  <Button
                    key={starter.label}
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={authorizing}
                    onClick={() => handleStarter(starter)}
                  >
                    <Icon aria-hidden /> {starter.label}
                  </Button>
                );
              })}
            </div>
          )}
          {!hasMessages && (
            <div className="flex justify-center lg:hidden">
              <Link href="/dashboard" className="rounded-md px-2 py-1 text-sm text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring">Open workspace overview</Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

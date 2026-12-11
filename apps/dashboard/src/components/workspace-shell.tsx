"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  RiAsterisk,
  RiBankLine,
  RiExchangeDollarLine,
  RiShoppingBag3Line,
  RiCalendarLine,
  RiChat3Line,
  RiCustomerServiceLine,
  RiGroupLine,
  RiHomeLine,
  RiImageAiLine,
  RiMenuLine,
  RiMenuFoldLine,
  RiMenuUnfoldLine,
  RiSearchLine,
  RiArrowRightSLine,
  RiSettings4Line,
} from "@remixicon/react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  CommandDialog,
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { useWorkspaceData } from "@/components/workspace-data-provider";
import { NotificationMenu } from "@/components/notification-menu";
import { ThemeButton } from "@/components/theme-button";
import { cn as cx } from "@/lib/utils";

const navigationItems = [
  { key: "chat", label: "Ask Luna", icon: RiChat3Line, href: "/chat" },
  { key: "overview", label: "Overview", icon: RiHomeLine, href: "/dashboard" },
  { key: "inbox", label: "Inbox", icon: RiCustomerServiceLine, href: "/inbox" },
  { key: "contacts", label: "Clients", icon: RiGroupLine, href: "/contacts" },
  { key: "bookings", label: "Bookings", icon: RiCalendarLine, href: "/bookings" },
  { key: "orders", label: "Orders", icon: RiShoppingBag3Line, href: "/orders" },
  { key: "transactions", label: "Transactions", icon: RiExchangeDollarLine, href: "/transactions" },
  { key: "catalog", label: "Catalog", icon: RiImageAiLine, href: "/catalog" },
  { key: "automation", label: "Automation", icon: RiAsterisk, href: "/automation" },
  { key: "reports", label: "Reports", icon: RiBankLine, href: "/reports" },
  { key: "settings", label: "Settings", icon: RiSettings4Line, href: "/settings" },
] as const;

function selectedKey(pathname: string): string {
  return navigationItems.find((item) =>
    item.href === pathname || pathname.startsWith(`${item.href}/`),
  )?.key ?? "overview";
}

function Navigation({
  selected,
  unreadMessageCount,
  expanded,
  onNavigate,
  canReadFinance,
}: {
  selected: string;
  unreadMessageCount: number;
  expanded: boolean;
  onNavigate?: () => void;
  canReadFinance: boolean;
}) {
  return (
    <nav aria-label="Workspace" className="flex flex-col gap-1">
      {navigationItems.filter((item) => canReadFinance || item.key !== "transactions").map((item) => {
        const Icon = item.icon;
        const isSelected = selected === item.key;
        return (
          <Link
            key={item.key}
            href={item.href}
            title={item.label}
            aria-label={item.label}
            aria-current={isSelected ? "page" : undefined}
            onClick={onNavigate}
            className={cx(
              "relative flex min-h-9 items-center gap-3 px-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              expanded ? "justify-start" : "size-9 justify-center px-0",
              isSelected && "bg-accent text-accent-foreground",
            )}
          >
            <Icon aria-hidden className="size-[18px] shrink-0" />
            {expanded && <span className="min-w-0 truncate">{item.label}</span>}
            {item.key === "inbox" && unreadMessageCount > 0 && (
              <span className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium leading-none text-primary-foreground">
                {unreadMessageCount > 9 ? "9+" : unreadMessageCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function WorkspaceShell({
  children,
  workspaceName,
  userName,
  userEmail,
  canReadFinance = false,
}: {
  children: ReactNode;
  workspaceName: string;
  userName: string;
  userEmail: string;
  canReadFinance?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const { unreadMessageCount } = useWorkspaceData();
  const selected = selectedKey(pathname);
  const pageTitle = navigationItems.find((item) => item.href === pathname || pathname.startsWith(`${item.href}/`))?.label ?? "Overview";
  const initials = userName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  useEffect(() => {
    function openSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener("keydown", openSearch);
    return () => window.removeEventListener("keydown", openSearch);
  }, []);

  async function signOut() {
    const result = await authClient.signOut();
    if (result.error) return;
    router.replace("/sign-in");
    router.refresh();
  }

  return (
    <div className="flex h-dvh min-w-0 overflow-hidden bg-background text-foreground">
      <aside className={cx(
        "hidden shrink-0 flex-col gap-3 border-r bg-sidebar py-3 transition-[width] duration-200 lg:flex",
        sidebarExpanded ? "w-56 px-2" : "w-12 items-center px-1.5",
      )}>
        <Button
          variant="ghost"
          size={sidebarExpanded ? "sm" : "icon-sm"}
          className={cx("mb-2", sidebarExpanded && "w-full justify-start gap-3")}
          title={sidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
          aria-label={sidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
          aria-expanded={sidebarExpanded}
          onClick={() => setSidebarExpanded((expanded) => !expanded)}
        >
          {sidebarExpanded ? <RiMenuFoldLine aria-hidden /> : <RiMenuUnfoldLine aria-hidden />}
          {sidebarExpanded && <span>Collapse</span>}
        </Button>
        <Button
          variant="ghost"
          size={sidebarExpanded ? "sm" : "icon-sm"}
          className={cx(sidebarExpanded && "w-full justify-start gap-3")}
          title="Search workspace pages"
          aria-label="Search workspace pages"
          onClick={() => setSearchOpen(true)}
        >
          <RiSearchLine aria-hidden />
          {sidebarExpanded && <span>Search</span>}
        </Button>
        <Navigation selected={selected} unreadMessageCount={unreadMessageCount} expanded={sidebarExpanded} canReadFinance={canReadFinance} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-3 border-b bg-background px-3 sm:px-5">
          <Sheet open={mobileNavigationOpen} onOpenChange={setMobileNavigationOpen}>
            <Button
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileNavigationOpen(true)}
            >
              <RiMenuLine aria-hidden />
            </Button>
            <SheetContent side="left" className="gap-5 p-4">
              <SheetHeader className="px-0 pt-0">
                <SheetTitle className="flex items-center gap-2">
                  <RiAsterisk aria-hidden className="size-4" /> Luna
                </SheetTitle>
                <SheetDescription className="truncate">{workspaceName}</SheetDescription>
              </SheetHeader>
              <Navigation
                canReadFinance={canReadFinance}
                selected={selected}
                unreadMessageCount={unreadMessageCount}
                expanded
                onNavigate={() => setMobileNavigationOpen(false)}
              />
              <Button
                variant="outline"
                className="justify-start"
                onClick={() => {
                  setMobileNavigationOpen(false);
                  setSearchOpen(true);
                }}
              >
                <RiSearchLine aria-hidden />
                Search
              </Button>
            </SheetContent>
          </Sheet>

          <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
            <ol className="flex min-w-0 items-center gap-1.5 text-sm">
              <li className="min-w-0">
                <Link href="/dashboard" className="block max-w-32 truncate font-medium text-foreground hover:underline sm:max-w-52">
                  {workspaceName}
                </Link>
              </li>
              <li aria-hidden="true" className="shrink-0 text-muted-foreground">
                <RiArrowRightSLine className="size-4" />
              </li>
              <li aria-current="page" className="min-w-0 truncate text-muted-foreground">{pageTitle}</li>
            </ol>
          </nav>
          <ThemeButton />
          <NotificationMenu />

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Account menu for ${userName}`}
              render={
                <Button variant="ghost" size="icon" aria-label={`Account menu for ${userName}`}>
                  <Avatar className="size-7 rounded-full">
                    <AvatarFallback className="bg-muted text-[10px] font-medium text-muted-foreground">
                      {initials || "LU"}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              }
            />
            <DropdownMenuContent align="end" sideOffset={8}>
              <DropdownMenuGroup>
                <DropdownMenuLabel className="font-normal">
                  <span className="block truncate text-sm font-medium">{userName}</span>
                  <span className="block truncate text-xs text-muted-foreground">{userEmail}</span>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => void signOut()}>Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main
          id="main-content"
          className={cx(
            "flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto",
            pathname !== "/chat" && "gap-6 p-5 md:p-8",
          )}
        >
          {children}
        </main>
      </div>

      <CommandDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        title="Search Luna"
        description="Find a workspace page."
      >
        <Command>
          <CommandInput placeholder="Search workspace pages…" />
          <CommandList>
            <CommandEmpty>No matching pages.</CommandEmpty>
            <CommandGroup heading="Workspace">
              {navigationItems.filter((item) => canReadFinance || item.key !== "transactions").map((item) => {
                const Icon = item.icon;
                return (
                  <CommandItem
                    key={item.key}
                    value={item.label}
                    onSelect={() => {
                      setSearchOpen(false);
                      router.push(item.href);
                    }}
                  >
                    <Icon aria-hidden className="size-4 text-muted-foreground" />
                    {item.label}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </div>
  );
}

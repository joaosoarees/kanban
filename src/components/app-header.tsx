import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/logo";
import { UserMenu } from "@/components/user-menu";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { HeaderSearch } from "@/features/search/components/header-search";
import { requireUser } from "@/server/session";

function HeaderFrame({ actions }: { actions?: ReactNode }) {
  return (
    <header className="group/header flex h-14 items-center justify-between gap-3 border-b bg-card px-3 sm:px-6">
      <nav
        aria-label="Navegação principal"
        className="flex min-w-0 items-center gap-2 max-md:group-has-[[data-search-open]]/header:hidden"
      >
        <Link
          href="/"
          aria-label="Kanbanary, seus workspaces"
          className="flex shrink-0 items-center gap-2 rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-hidden"
        >
          <LogoMark />
          <span className="hidden text-base font-semibold tracking-tight sm:inline">
            Kanbanary
          </span>
        </Link>
      </nav>
      {actions ?? <span aria-hidden className="size-10 shrink-0" />}
    </header>
  );
}

export async function AppHeader() {
  const user = await requireUser();

  return (
    <HeaderFrame
      actions={
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
          <HeaderSearch />
          <NotificationBell />
          <UserMenu name={user.name} email={user.email} />
        </div>
      }
    />
  );
}

export function AppHeaderFallback() {
  return <HeaderFrame />;
}

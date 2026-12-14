"use client";

import { LayoutGrid, Search, Settings, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/logo";
import { BoardsPlacement } from "@/components/sidebar/sidebar-boards";
import { SidebarLink } from "@/components/sidebar/sidebar-links";
import {
  sidebarPaths,
  useIsCurrentPath,
} from "@/components/sidebar/sidebar-paths";
import { UserMenu } from "@/components/user-menu";
import { NewBoardButton } from "@/features/boards/components/board/new-board-button";
import {
  WorkspaceSwitcher,
  type SwitcherWorkspace,
} from "@/features/workspaces/components/workspace-switcher";
import { SEARCH_PATH } from "@/features/search/lib/card-search";

export type SidebarWorkspace = SwitcherWorkspace & {
  canManageBoards: boolean;
  canConfigure: boolean;
};

export type SidebarData = {
  user: { name: string; email: string };
  workspace: SidebarWorkspace;
  workspaces: SidebarWorkspace[];
};

export function SidebarHome() {
  return (
    <Link
      href="/"
      aria-label="Kanbanary, seus workspaces"
      className="flex shrink-0 items-center gap-2 rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-hidden"
    >
      <LogoMark />
      <span className="text-base font-semibold tracking-tight">Kanbanary</span>
    </Link>
  );
}

type SidebarPanelProps = {
  data: SidebarData;
  boards: ReactNode;
  headerAction: ReactNode;
};

export function SidebarPanel({
  data,
  boards,
  headerAction,
}: SidebarPanelProps) {
  const { user, workspace, workspaces } = data;
  const isCurrent = useIsCurrentPath();
  const paths = sidebarPaths(workspace.slug);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 pr-2 pl-4">
        <SidebarHome />
        {headerAction}
      </div>
      <div className="shrink-0 px-2 pt-2">
        <WorkspaceSwitcher
          current={workspace}
          workspaces={workspaces}
          trigger="card"
        />
      </div>
      <div className="shrink-0 px-2 pt-1.5">
        <SidebarLink
          href={SEARCH_PATH}
          icon={Search}
          label="Buscar"
          current={false}
        />
      </div>
      <nav
        aria-label="Quadros do workspace"
        className="flex min-h-0 flex-1 flex-col pt-3"
      >
        <div className="flex h-8 shrink-0 items-center justify-between pr-3 pl-4.5">
          <h2 className="text-[13px]/5 font-semibold text-fg-muted">Quadros</h2>
          {workspace.canManageBoards && (
            <NewBoardButton
              workspaceId={workspace.id}
              boardsHref={paths.root}
              label="Novo quadro"
              appearance="icon"
            />
          )}
        </div>
        <div className="shrink-0 px-2 pt-1">
          <SidebarLink
            href={paths.root}
            icon={LayoutGrid}
            label="Todos os quadros"
            current={isCurrent(paths.root)}
          />
        </div>
        <div aria-hidden className="mx-4 my-1.5 h-px shrink-0 bg-border" />
        <div
          data-sidebar-scroll=""
          className="relative min-h-0 flex-1 overflow-y-auto px-2 pb-2"
        >
          <BoardsPlacement allowCreate>{boards}</BoardsPlacement>
        </div>
      </nav>
      <nav
        aria-label="Workspace"
        className="flex shrink-0 flex-col gap-0.5 border-t p-2"
      >
        <SidebarLink
          href={paths.members}
          icon={Users}
          label="Membros"
          current={isCurrent(paths.members)}
        />
        {workspace.canConfigure && (
          <SidebarLink
            href={paths.settings}
            icon={Settings}
            label="Configurações"
            current={isCurrent(paths.settings)}
          />
        )}
      </nav>
      <div className="shrink-0 border-t p-2">
        <UserMenu
          name={user.name}
          email={user.email}
          trigger="row"
          side="top"
        />
      </div>
    </div>
  );
}

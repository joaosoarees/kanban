"use client";

import { SquareKanban } from "lucide-react";
import { createContext, use, type ReactNode } from "react";
import { SidebarLink } from "@/components/sidebar/sidebar-links";
import {
  sidebarPaths,
  useIsCurrentPath,
} from "@/components/sidebar/sidebar-paths";
import { Skeleton } from "@/components/ui/skeleton";
import { NewBoardButton } from "@/features/boards/components/board/new-board-button";
import { RetryButton } from "@/features/boards/components/board/retry-button";
import { cn } from "@/lib/utils";

export type SidebarBoard = { id: string; name: string };

export type SidebarBoardsWorkspace = {
  id: string;
  slug: string;
  canManageBoards: boolean;
};

const AllowBoardCreateContext = createContext(true);

export function BoardsPlacement({
  allowCreate,
  children,
}: {
  allowCreate: boolean;
  children: ReactNode;
}) {
  return (
    <AllowBoardCreateContext value={allowCreate}>
      {children}
    </AllowBoardCreateContext>
  );
}

function BoardLinks({
  slug,
  boards,
}: {
  slug: string;
  boards: SidebarBoard[];
}) {
  const isCurrent = useIsCurrentPath();
  const paths = sidebarPaths(slug);

  return (
    <ul className="flex flex-col gap-0.5">
      {boards.map((board) => (
        <li key={board.id}>
          <SidebarLink
            href={paths.board(board.id)}
            icon={SquareKanban}
            label={board.name}
            current={isCurrent(paths.board(board.id), { nested: true })}
          />
        </li>
      ))}
    </ul>
  );
}

export function SidebarBoardsError() {
  return (
    <div className="flex flex-col items-start gap-2.5 px-2.5 py-2">
      <p className="text-[13px] text-fg-secondary">
        Não foi possível carregar os quadros.
      </p>
      <RetryButton />
    </div>
  );
}

export function SidebarBoards({
  workspace,
  boards,
}: {
  workspace: SidebarBoardsWorkspace;
  boards: SidebarBoard[];
}) {
  const allowCreate = use(AllowBoardCreateContext);

  if (boards.length === 0) {
    if (workspace.canManageBoards && !allowCreate) {
      return (
        <p className="px-2.5 py-2 text-[13px] text-fg-muted">
          Nenhum quadro ainda.
        </p>
      );
    }
    return workspace.canManageBoards ? (
      <div className="flex flex-col items-start gap-2.5 px-2.5 py-2">
        <p className="text-[13px] text-fg-muted">Nenhum quadro ainda.</p>
        <NewBoardButton
          workspaceId={workspace.id}
          boardsHref={sidebarPaths(workspace.slug).root}
          label="Novo quadro"
          appearance="outline"
          className="h-9"
        />
      </div>
    ) : (
      <p className="px-2.5 py-2 text-[13px] text-fg-muted">
        Nenhum quadro ainda. Peça a um admin para criar o primeiro.
      </p>
    );
  }

  return <BoardLinks slug={workspace.slug} boards={boards} />;
}

const SKELETON_WIDTHS = ["w-36", "w-44", "w-28", "w-40"];

export function SidebarBoardsSkeleton() {
  return (
    <output className="flex flex-col gap-0.5">
      <span className="sr-only">Carregando os quadros…</span>
      {SKELETON_WIDTHS.map((width) => (
        <div
          key={width}
          aria-hidden
          className="flex h-9 items-center gap-2.5 px-2.5"
        >
          <Skeleton className="size-4 rounded-sm bg-muted-strong" />
          <Skeleton className={cn("h-3 rounded-sm bg-muted-strong", width)} />
        </div>
      ))}
    </output>
  );
}

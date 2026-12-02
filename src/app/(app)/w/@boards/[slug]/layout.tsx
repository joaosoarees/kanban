import { Suspense } from "react";
import { SidebarBoardsSkeleton } from "@/components/sidebar/sidebar-boards";
import { WorkspaceBoards } from "@/components/sidebar/workspace-boards";

export default function WorkspaceBoardsLayout({
  children,
  params,
}: LayoutProps<"/w/[slug]">) {
  return (
    <>
      <Suspense fallback={<SidebarBoardsSkeleton />}>
        <WorkspaceBoards params={params} />
      </Suspense>
      {children}
    </>
  );
}

import { unstable_rethrow } from "next/navigation";
import {
  SidebarBoards,
  SidebarBoardsError,
  type SidebarBoard,
  type SidebarBoardsWorkspace,
} from "@/components/sidebar/sidebar-boards";
import { getBoards } from "@/features/boards/server/queries";
import { can } from "@/features/workspaces/lib/permissions";
import { getMyWorkspaces } from "@/features/workspaces/server/queries";

type BoardsResult =
  | {
      status: "ok";
      workspace: SidebarBoardsWorkspace;
      boards: SidebarBoard[];
    }
  | { status: "missing" }
  | { status: "failed" };

async function loadBoards(slug: string): Promise<BoardsResult> {
  try {
    const workspaces = await getMyWorkspaces();
    const workspace = workspaces.find((item) => item.slug === slug);
    if (!workspace) {
      return { status: "missing" };
    }
    const boards = await getBoards(workspace.id);
    return {
      status: "ok",
      workspace: {
        id: workspace.id,
        slug: workspace.slug,
        canManageBoards: can(workspace.role, "manageBoards"),
      },
      boards: boards
        .map(({ id, name }) => ({ id, name }))
        .toSorted(
          (a, b) =>
            a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id),
        ),
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { status: "failed" };
  }
}

export async function WorkspaceBoards({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await loadBoards(slug);

  if (result.status === "missing") {
    return null;
  }
  if (result.status === "failed") {
    return <SidebarBoardsError />;
  }
  return <SidebarBoards workspace={result.workspace} boards={result.boards} />;
}

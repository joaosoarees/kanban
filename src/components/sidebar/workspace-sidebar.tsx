import type { ReactNode } from "react";
import { SidebarShell } from "@/components/sidebar/sidebar-shell";
import { can } from "@/features/workspaces/lib/permissions";
import { getMyWorkspaces } from "@/features/workspaces/server/queries";
import { requireUser } from "@/server/session";

export async function WorkspaceSidebar({ boards }: { boards: ReactNode }) {
  const [user, workspaces] = await Promise.all([
    requireUser(),
    getMyWorkspaces(),
  ]);

  return (
    <SidebarShell
      user={{ name: user.name, email: user.email }}
      workspaces={workspaces.map(({ id, name, slug, role }) => ({
        id,
        name,
        slug,
        canManageBoards: can(role, "manageBoards"),
        canConfigure: can(role, "renameWorkspace"),
      }))}
      boards={boards}
    />
  );
}

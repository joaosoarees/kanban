import { Suspense } from "react";
import { SidebarSkeleton } from "@/components/sidebar/sidebar-shell";
import { WorkspaceSidebar } from "@/components/sidebar/workspace-sidebar";

export default function WorkspacesLayout({
  children,
  boards,
}: LayoutProps<"/w">) {
  return (
    <div className="flex min-h-svh flex-1 flex-col lg:flex-row">
      <Suspense fallback={<SidebarSkeleton />}>
        <WorkspaceSidebar boards={boards} />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

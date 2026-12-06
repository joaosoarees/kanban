import type { ReactNode } from "react";
import { NotificationsProvider } from "@/features/notifications/components/notifications-provider";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <NotificationsProvider>
      <div className="flex min-h-svh flex-col bg-canvas">{children}</div>
    </NotificationsProvider>
  );
}

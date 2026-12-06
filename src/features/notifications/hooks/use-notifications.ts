import { useContext } from "react";
import { NotificationsContext } from "@/features/notifications/components/notifications-provider";

export function useNotifications() {
  const notifications = useContext(NotificationsContext);

  if (!notifications) {
    throw new Error(
      "Cannot use `useNotifications` outside `NotificationsProvider`.",
    );
  }

  return notifications;
}

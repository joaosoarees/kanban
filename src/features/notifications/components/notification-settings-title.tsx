"use client";

import { useEffect, useRef } from "react";
import { NOTIFICATION_SETTINGS_ANCHOR } from "@/features/notifications/lib/notification-topics";

export function NotificationSettingsTitle() {
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (window.location.hash === `#${NOTIFICATION_SETTINGS_ANCHOR}`) {
      titleRef.current?.focus({ preventScroll: true });
    }
  }, []);

  return (
    <h2
      ref={titleRef}
      id={`${NOTIFICATION_SETTINGS_ANCHOR}-title`}
      tabIndex={-1}
      className="text-[15px] font-semibold outline-none"
    >
      Notificações
    </h2>
  );
}

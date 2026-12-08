"use client";

import { useEffect, useRef } from "react";
import {
  NOTIFICATION_SETTINGS_ANCHOR,
  NOTIFICATION_SETTINGS_OPEN_EVENT,
} from "@/features/notifications/lib/notification-topics";

export function NotificationSettingsTitle() {
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (window.location.hash === `#${NOTIFICATION_SETTINGS_ANCHOR}`) {
      titleRef.current?.focus({ preventScroll: true });
    }
  }, []);

  useEffect(() => {
    function showSettings() {
      titleRef.current?.scrollIntoView({ block: "start" });
      titleRef.current?.focus({ preventScroll: true });
    }

    window.addEventListener(NOTIFICATION_SETTINGS_OPEN_EVENT, showSettings);
    return () => {
      window.removeEventListener(
        NOTIFICATION_SETTINGS_OPEN_EVENT,
        showSettings,
      );
    };
  }, []);

  return (
    <h2
      ref={titleRef}
      id={`${NOTIFICATION_SETTINGS_ANCHOR}-title`}
      tabIndex={-1}
      className="scroll-mt-[45px] text-[15px] font-semibold outline-none"
    >
      Notificações
    </h2>
  );
}

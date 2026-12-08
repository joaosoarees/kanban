"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import { Switch } from "@/components/ui/switch";
import {
  NOTIFICATION_TOPIC_SETTINGS,
  type NotificationTopicSetting,
} from "@/features/notifications/lib/notification-topics";
import { setNotificationTopicAction } from "@/features/notifications/server/actions";
import type { NotificationTopic } from "@/generated/prisma/enums";
import { runAction } from "@/lib/run-action";
import { cn } from "@/lib/utils";

const FOOTNOTE =
  "flex min-h-[38px] items-start gap-1.5 text-[13px]/[19px] text-pretty sm:min-h-[19px]";

export function NotificationTopicSwitches({
  muted,
}: {
  muted: NotificationTopic[];
}) {
  const [failedName, setFailedName] = useState<string | null>(null);

  return (
    <>
      <div className="-mt-1 flex flex-col">
        {NOTIFICATION_TOPIC_SETTINGS.map((setting) => (
          <TopicRow
            key={setting.topic}
            setting={setting}
            enabled={!muted.includes(setting.topic)}
            onSave={() => {
              setFailedName(null);
            }}
            onFailure={() => {
              setFailedName(setting.name);
            }}
          />
        ))}
      </div>
      <TopicsFootnote failedName={failedName} />
    </>
  );
}

function TopicRow({
  setting,
  enabled,
  onSave,
  onFailure,
}: {
  setting: NotificationTopicSetting;
  enabled: boolean;
  onSave: () => void;
  onFailure: () => void;
}) {
  const id = useId();
  const [isSaving, startSaving] = useTransition();
  const [shownEnabled, showEnabled] = useOptimistic(enabled);

  const toggle = (next: boolean) => {
    if (isSaving) {
      return;
    }
    onSave();
    startSaving(async () => {
      showEnabled(next);
      const result = await runAction(
        async () => setNotificationTopicAction(setting.topic, next),
        "Não deu para salvar.",
      );
      if (result.status === "error") {
        onFailure();
      }
    });
  };

  return (
    <label
      htmlFor={`${id}-switch`}
      className="flex cursor-pointer items-start gap-4 border-t py-3 first:border-t-0"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          id={`${id}-name`}
          className="text-sm/5 font-medium text-foreground"
        >
          {setting.name}
        </span>
        <span
          id={`${id}-description`}
          className="text-[13px]/[19px] text-pretty text-fg-muted"
        >
          {setting.description}
        </span>
      </span>
      <Switch
        id={`${id}-switch`}
        checked={shownEnabled}
        onCheckedChange={toggle}
        aria-busy={isSaving || undefined}
        aria-labelledby={`${id}-name`}
        aria-describedby={`${id}-description`}
        className="mt-0.5"
      />
    </label>
  );
}

export function TopicsFootnote({ failedName }: { failedName: string | null }) {
  if (failedName === null) {
    return (
      <p className={cn(FOOTNOTE, "text-fg-muted")}>
        Desligar não apaga o que já está no sino.
      </p>
    );
  }
  return (
    <p role="alert" className={cn(FOOTNOTE, "text-danger-text")}>
      <span
        aria-hidden
        className="mt-[7px] size-[5px] shrink-0 rounded-full bg-destructive"
      />
      Não deu para salvar “{failedName}”. Tente de novo.
    </p>
  );
}

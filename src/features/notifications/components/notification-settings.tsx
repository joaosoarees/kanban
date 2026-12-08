import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { NotificationSettingsTitle } from "@/features/notifications/components/notification-settings-title";
import {
  NotificationTopicSwitches,
  TopicsFootnote,
} from "@/features/notifications/components/notification-topic-switches";
import { NOTIFICATION_SETTINGS_ANCHOR } from "@/features/notifications/lib/notification-topics";
import { getMutedTopics } from "@/features/notifications/server/queries";
import { requireUser } from "@/server/session";

const SKELETON_ROWS = [
  { name: "w-32", height: "min-h-[60px] sm:min-h-[41px]" },
  { name: "w-24", height: "min-h-[60px] sm:min-h-[41px]" },
  { name: "w-36", height: "min-h-[79px] sm:min-h-[60px]" },
  { name: "w-28", height: "min-h-[79px] sm:min-h-[41px]" },
];

export function NotificationSettings() {
  return (
    <section
      id={NOTIFICATION_SETTINGS_ANCHOR}
      aria-labelledby={`${NOTIFICATION_SETTINGS_ANCHOR}-title`}
      className="flex scroll-mt-6 flex-col gap-4 rounded-xl border bg-card p-5"
    >
      <div className="flex flex-col gap-1">
        <NotificationSettingsTitle />
        <p className="text-sm text-pretty text-muted-foreground">
          Escolha o que chega no sino. Vale para todos os seus workspaces.
        </p>
      </div>
      <Suspense fallback={<NotificationTopicsSkeleton />}>
        <NotificationTopics />
      </Suspense>
    </section>
  );
}

async function NotificationTopics() {
  const user = await requireUser();
  const muted = await getMutedTopics(user.id);
  return <NotificationTopicSwitches muted={muted} />;
}

function NotificationTopicsSkeleton() {
  return (
    <>
      <div aria-hidden className="-mt-1 flex flex-col">
        {SKELETON_ROWS.map((row) => (
          <div
            key={row.name}
            className="flex items-start gap-4 border-t py-3 first:border-t-0"
          >
            <div
              className={`flex flex-1 flex-col gap-[7px] pt-[3px] ${row.height}`}
            >
              <Skeleton className={`h-3.5 bg-muted-strong ${row.name}`} />
              <Skeleton className="h-3 w-3/5 bg-muted-strong" />
            </div>
            <Skeleton className="mt-0.5 h-5 w-9 rounded-full bg-muted-strong" />
          </div>
        ))}
      </div>
      <TopicsFootnote failedName={null} />
    </>
  );
}

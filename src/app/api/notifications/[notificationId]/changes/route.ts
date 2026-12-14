import * as z from "zod";
import type { GroupChanges } from "@/features/notifications/lib/notification";
import { getGroupChanges } from "@/features/notifications/server/queries";
import type { ActionError, ActionResult } from "@/lib/action-result";
import { getCurrentUser } from "@/server/session";

const NO_STORE = { "Cache-Control": "private, no-store" };

const SIGNED_OUT: ActionError = {
  status: "error",
  message: "Sua sessão terminou. Entre de novo para ver as notificações.",
};

const NOTIFICATION_GONE: ActionError = {
  status: "error",
  message: "Este aviso não está mais disponível.",
  gone: true,
};

const notificationIdSchema = z.uuid();

function reply(body: ActionResult<GroupChanges>, status: number) {
  return Response.json(body, { status, headers: NO_STORE });
}

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/notifications/[notificationId]/changes">,
) {
  const user = await getCurrentUser();
  if (user === null) {
    return reply(SIGNED_OUT, 401);
  }

  const notificationId = notificationIdSchema.safeParse(
    (await params).notificationId,
  );
  if (!notificationId.success) {
    return reply(NOTIFICATION_GONE, 404);
  }

  const changes = await getGroupChanges(user.id, notificationId.data);
  return changes
    ? reply({ status: "success", data: changes }, 200)
    : reply(NOTIFICATION_GONE, 404);
}

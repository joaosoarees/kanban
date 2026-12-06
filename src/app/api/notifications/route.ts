import type { NextRequest } from "next/server";
import {
  notificationPageSchema,
  type NotificationPage,
} from "@/features/notifications/lib/notification";
import { getNotifications } from "@/features/notifications/server/queries";
import {
  INVALID,
  type ActionError,
  type ActionResult,
} from "@/lib/action-result";
import { getCurrentUser } from "@/server/session";

const NO_STORE = { "Cache-Control": "private, no-store" };

const SIGNED_OUT: ActionError = {
  status: "error",
  message: "Sua sessão terminou. Entre de novo para ver as notificações.",
};

function reply(body: ActionResult<NotificationPage>, status: number) {
  return Response.json(body, { status, headers: NO_STORE });
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (user === null) {
    return reply(SIGNED_OUT, 401);
  }

  const query = notificationPageSchema.safeParse({
    before: request.nextUrl.searchParams.get("before"),
  });
  if (!query.success) {
    return reply(INVALID, 400);
  }

  const page = await getNotifications(user.id, query.data.before);
  return reply({ status: "success", data: page }, 200);
}

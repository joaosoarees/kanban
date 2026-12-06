import type { NextRequest } from "next/server";
import { parseToday } from "@/features/notifications/lib/due-reminders";
import { countUnreadNotifications } from "@/features/notifications/server/queries";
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

type UnreadCount = { unreadCount: number };

function reply(body: ActionResult<UnreadCount>, status: number) {
  return Response.json(body, { status, headers: NO_STORE });
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (user === null) {
    return reply(SIGNED_OUT, 401);
  }

  const today = parseToday(
    request.nextUrl.searchParams.get("today"),
    new Date(),
  );
  if (today === null) {
    return reply(INVALID, 400);
  }

  const unreadCount = await countUnreadNotifications(user.id, today);
  return reply({ status: "success", data: { unreadCount } }, 200);
}

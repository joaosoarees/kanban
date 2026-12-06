import "server-only";
import { recordActivities } from "@/features/boards/server/activity";
import { deleteWorkspaceNotifications } from "@/features/notifications/server/workspace-cleanup";
import type { Prisma, Role } from "@/generated/prisma/client";
import type { ActionError } from "@/lib/action-result";

export const MEMBER_CHANGED: ActionError = {
  status: "error",
  message: "Os dados dessa pessoa mudaram. Confira e tente de novo.",
};

export async function removeMembership(
  tx: Prisma.TransactionClient,
  actorId: string,
  target: { workspaceId: string; userId: string; role: Role },
) {
  const { workspaceId, userId } = target;
  await tx.$queryRaw`
    SELECT id FROM boards
    WHERE "workspaceId" = ${workspaceId}::uuid
    ORDER BY id
    FOR UPDATE
  `;

  const { count } = await tx.membership.deleteMany({ where: target });
  if (count === 0) {
    return MEMBER_CHANGED;
  }

  const unassigned = await tx.card.updateManyAndReturn({
    where: { assigneeId: userId, column: { board: { workspaceId } } },
    data: { assigneeId: null },
    select: { id: true },
  });
  if (unassigned.length > 0) {
    const member = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true },
    });
    await recordActivities(
      tx,
      actorId,
      unassigned.map(({ id }) => id),
      { type: "ASSIGNEE_CHANGED", from: member.name, to: null },
    );
  }
  await tx.invite.deleteMany({ where: { workspaceId, invitedById: userId } });
  await deleteWorkspaceNotifications(tx, userId, workspaceId);
  return null;
}

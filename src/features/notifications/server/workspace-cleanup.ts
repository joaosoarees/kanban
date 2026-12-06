import "server-only";
import type { Prisma } from "@/generated/prisma/client";

export async function deleteWorkspaceNotifications(
  tx: Prisma.TransactionClient,
  recipientId: string,
  workspaceId: string,
) {
  await tx.notification.deleteMany({
    where: { recipientId, card: { column: { board: { workspaceId } } } },
  });
}

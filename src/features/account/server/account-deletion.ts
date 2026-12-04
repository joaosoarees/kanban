import "server-only";
import {
  deletionChanged,
  planAccountDeletion,
  type DeletionMembership,
  type DeletionPlan,
} from "@/features/account/lib/account-deletion";
import { removeMembership } from "@/features/members/server/membership";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { transact } from "@/server/transaction";

export type DeletionOutcome =
  | {
      status: "deleted";
      email: string;
      name: string;
      deletedWorkspaceIds: string[];
      leftWorkspaces: number;
    }
  | { status: "changed" }
  | { status: "password-changed" }
  | { status: "gone" };

async function loadDeletionMemberships(
  client: Prisma.TransactionClient,
  userId: string,
): Promise<DeletionMembership[]> {
  return client.$queryRaw<DeletionMembership[]>`
    SELECT
      workspace.id AS "workspaceId",
      workspace.slug,
      workspace.name,
      membership.role,
      (
        SELECT count(*)::int FROM memberships other
        WHERE other."workspaceId" = workspace.id
      ) AS "memberCount"
    FROM memberships membership
    JOIN workspaces workspace ON workspace.id = membership."workspaceId"
    WHERE membership."userId" = ${userId}::uuid
    ORDER BY workspace.name, workspace.id
  `;
}

export async function getAccountDeletionPlan(
  userId: string,
): Promise<DeletionPlan> {
  return planAccountDeletion(await loadDeletionMemberships(db, userId));
}

async function lockWorkspaces(
  tx: Prisma.TransactionClient,
  workspaceIds: string[],
) {
  if (workspaceIds.length === 0) {
    return;
  }
  await tx.$queryRaw`
    SELECT id FROM workspaces
    WHERE id = ANY(${workspaceIds}::uuid[])
    ORDER BY id
    FOR NO KEY UPDATE
  `;
}

async function lockAccount(tx: Prisma.TransactionClient, userId: string) {
  const rows = await tx.$queryRaw<
    { email: string; name: string; passwordHash: string }[]
  >`
    SELECT email, name, "passwordHash" FROM users
    WHERE id = ${userId}::uuid
    FOR UPDATE
  `;
  return rows.at(0);
}

async function leaveWorkspaces(
  tx: Prisma.TransactionClient,
  userId: string,
  memberships: DeletionMembership[],
): Promise<void> {
  if (memberships.length === 0) {
    return;
  }
  const [next, ...rest] = memberships;
  const refused = await removeMembership(tx, userId, {
    workspaceId: next.workspaceId,
    userId,
    role: next.role,
  });
  if (refused) {
    throw new Error("Membership changed under the workspace lock");
  }
  await leaveWorkspaces(tx, userId, rest);
}

export async function deleteAccount(
  userId: string,
  passwordHash: string,
  confirmedDeletingIds: string[],
): Promise<DeletionOutcome> {
  return transact(async (tx) => {
    const before = await tx.membership.findMany({
      where: { userId },
      select: { workspaceId: true },
    });
    const lockedIds = new Set(before.map(({ workspaceId }) => workspaceId));
    await lockWorkspaces(tx, [...lockedIds]);

    const account = await lockAccount(tx, userId);
    if (!account) {
      return { status: "gone" };
    }
    if (account.passwordHash !== passwordHash) {
      return { status: "password-changed" };
    }

    const memberships = await loadDeletionMemberships(tx, userId);
    const plan = planAccountDeletion(memberships);
    const unlocked = memberships.some(
      ({ workspaceId }) => !lockedIds.has(workspaceId),
    );
    if (unlocked || deletionChanged(plan, confirmedDeletingIds)) {
      return { status: "changed" };
    }

    const leaving = new Set(plan.leaving.map(({ id }) => id));
    await leaveWorkspaces(
      tx,
      userId,
      memberships.filter(({ workspaceId }) => leaving.has(workspaceId)),
    );

    const deletedWorkspaceIds = plan.deleting.map(({ id }) => id);
    await tx.workspace.deleteMany({
      where: { id: { in: deletedWorkspaceIds } },
    });
    await tx.user.delete({ where: { id: userId }, select: { id: true } });
    return {
      status: "deleted",
      email: account.email,
      name: account.name,
      deletedWorkspaceIds,
      leftWorkspaces: leaving.size,
    };
  });
}

import "server-only";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { cache } from "react";
import * as z from "zod";
import {
  can,
  type MemberTarget,
  type WorkspaceAction,
} from "@/features/workspaces/lib/permissions";
import type { WorkspaceSummary } from "@/features/workspaces/server/queries";
import type { Prisma } from "@/generated/prisma/client";
import { FORBIDDEN, type ActionError } from "@/lib/action-result";
import { hasNoNul } from "@/lib/text";
import { db } from "@/server/db";
import { getCurrentUser, requireUser } from "@/server/session";

export const WORKSPACE_GONE: ActionError = {
  status: "error",
  message: "Esse workspace não existe mais.",
};

export function revalidateWorkspace(slug: string) {
  revalidatePath(`/w/${slug}`, "layout");
}

async function actorOf(userId: string, workspaceId: unknown) {
  const id = z.uuid().safeParse(workspaceId);
  if (!id.success) {
    return null;
  }

  const membership = await db.membership.findUnique({
    where: { userId_workspaceId: { userId, workspaceId: id.data } },
    select: { role: true, workspace: { select: { slug: true, name: true } } },
  });
  if (!membership) {
    return null;
  }

  return {
    userId,
    workspaceId: id.data,
    role: membership.role,
    slug: membership.workspace.slug,
    name: membership.workspace.name,
  };
}

type Actor = NonNullable<Awaited<ReturnType<typeof actorOf>>>;

function allowedTo(actor: Actor | null, action: WorkspaceAction) {
  return actor && can(actor.role, action) ? actor : null;
}

export async function loadActor(workspaceId: unknown) {
  const user = await requireUser();
  return actorOf(user.id, workspaceId);
}

export async function loadActorAllowedTo(
  workspaceId: unknown,
  action: WorkspaceAction,
) {
  return allowedTo(await loadActor(workspaceId), action);
}

export async function loadActorFor(
  user: { id: string },
  workspaceId: unknown,
  action: WorkspaceAction,
) {
  return allowedTo(await actorOf(user.id, workspaceId), action);
}

export async function recheckActor(
  tx: Prisma.TransactionClient,
  actor: { userId: string; workspaceId: string },
  action: WorkspaceAction,
  target?: MemberTarget,
): Promise<ActionError | null> {
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM workspaces
    WHERE id = ${actor.workspaceId}::uuid
    FOR NO KEY UPDATE
  `;
  if (locked.length === 0) {
    return WORKSPACE_GONE;
  }

  const membership = await tx.membership.findUnique({
    where: {
      userId_workspaceId: {
        userId: actor.userId,
        workspaceId: actor.workspaceId,
      },
    },
    select: { role: true },
  });
  if (!membership || !can(membership.role, action, target)) {
    return FORBIDDEN;
  }
  return null;
}

export const findMembership = cache(
  async (slug: string): Promise<WorkspaceSummary | null> => {
    const user = await getCurrentUser();
    if (!user || !hasNoNul(slug)) {
      return null;
    }

    const membership = await db.membership.findFirst({
      where: { userId: user.id, workspace: { slug } },
      select: {
        role: true,
        workspace: {
          select: {
            id: true,
            name: true,
            slug: true,
            _count: { select: { memberships: true } },
          },
        },
      },
    });
    if (!membership) {
      return null;
    }

    const { workspace, role } = membership;
    return {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      role,
      memberCount: workspace._count.memberships,
    };
  },
);

export const requireMembership = cache(async (slug: string) => {
  await requireUser();
  const workspace = await findMembership(slug);
  if (!workspace) {
    notFound();
  }
  return workspace;
});

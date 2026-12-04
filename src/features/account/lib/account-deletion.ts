import type { Role } from "@/generated/prisma/enums";

export type DeletionMembership = {
  workspaceId: string;
  slug: string;
  name: string;
  role: Role;
  memberCount: number;
};

export type WorkspaceRef = {
  id: string;
  slug: string;
  name: string;
  role: Role;
};

export type DeletionPlan = {
  blocking: WorkspaceRef[];
  deleting: WorkspaceRef[];
  leaving: WorkspaceRef[];
};

function refOf(membership: DeletionMembership): WorkspaceRef {
  return {
    id: membership.workspaceId,
    slug: membership.slug,
    name: membership.name,
    role: membership.role,
  };
}

export function planAccountDeletion(
  memberships: DeletionMembership[],
): DeletionPlan {
  const plan: DeletionPlan = { blocking: [], deleting: [], leaving: [] };
  for (const membership of memberships) {
    if (membership.memberCount === 1) {
      plan.deleting.push(refOf(membership));
    } else if (membership.role === "OWNER") {
      plan.blocking.push(refOf(membership));
    } else {
      plan.leaving.push(refOf(membership));
    }
  }
  return plan;
}

export function deletionChanged(
  plan: DeletionPlan,
  confirmedDeletingIds: string[],
): boolean {
  if (plan.blocking.length > 0) {
    return true;
  }
  const confirmed = new Set(confirmedDeletingIds);
  return (
    confirmed.size !== plan.deleting.length ||
    plan.deleting.some(({ id }) => !confirmed.has(id))
  );
}

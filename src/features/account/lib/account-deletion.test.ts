import { describe, expect, it } from "vitest";
import {
  deletionChanged,
  planAccountDeletion,
  type DeletionMembership,
} from "./account-deletion";

function makeMembership(
  overrides: Partial<DeletionMembership> = {},
): DeletionMembership {
  return {
    workspaceId: "w1",
    slug: "time",
    name: "Time",
    role: "MEMBER",
    memberCount: 3,
    ...overrides,
  };
}

describe("planAccountDeletion", () => {
  it("should block a workspace where the person is the only owner among other members", () => {
    const owned = makeMembership({ role: "OWNER", memberCount: 2 });

    const plan = planAccountDeletion([owned]);

    expect(plan).toEqual({
      blocking: [{ id: "w1", slug: "time", name: "Time", role: "OWNER" }],
      deleting: [],
      leaving: [],
    });
  });

  it("should delete a workspace where the person is the only member", () => {
    const solo = makeMembership({ role: "OWNER", memberCount: 1 });

    const plan = planAccountDeletion([solo]);

    expect(plan).toEqual({
      blocking: [],
      deleting: [{ id: "w1", slug: "time", name: "Time", role: "OWNER" }],
      leaving: [],
    });
  });

  it("should leave workspaces owned by someone else, whatever the role", () => {
    const asAdmin = makeMembership({ workspaceId: "w1", role: "ADMIN" });
    const asMember = makeMembership({
      workspaceId: "w2",
      slug: "b",
      name: "B",
    });

    const plan = planAccountDeletion([asAdmin, asMember]);

    expect(plan).toEqual({
      blocking: [],
      deleting: [],
      leaving: [
        { id: "w1", slug: "time", name: "Time", role: "ADMIN" },
        { id: "w2", slug: "b", name: "B", role: "MEMBER" },
      ],
    });
  });

  it("should return empty lists for a person with no workspace", () => {
    const plan = planAccountDeletion([]);

    expect(plan).toEqual({ blocking: [], deleting: [], leaving: [] });
  });
});

describe("deletionChanged", () => {
  const solo = makeMembership({
    workspaceId: "w1",
    role: "OWNER",
    memberCount: 1,
  });
  const shared = makeMembership({ workspaceId: "w2" });

  it("should accept the plan the dialog showed", () => {
    const plan = planAccountDeletion([solo, shared]);

    const changed = deletionChanged(plan, ["w1"]);

    expect(changed).toBe(false);
  });

  it("should accept the same workspaces in another order", () => {
    const otherSolo = makeMembership({
      workspaceId: "w3",
      role: "OWNER",
      memberCount: 1,
    });
    const plan = planAccountDeletion([solo, otherSolo]);

    const changed = deletionChanged(plan, ["w3", "w1"]);

    expect(changed).toBe(false);
  });

  it("should refuse when a workspace now blocks the deletion", () => {
    const owned = makeMembership({
      workspaceId: "w1",
      role: "OWNER",
      memberCount: 2,
    });
    const plan = planAccountDeletion([owned]);

    const changed = deletionChanged(plan, []);

    expect(changed).toBe(true);
  });

  it("should refuse when a workspace to delete was not shown", () => {
    const plan = planAccountDeletion([solo]);

    const changed = deletionChanged(plan, []);

    expect(changed).toBe(true);
  });

  it("should refuse when a workspace shown for deletion now has other members", () => {
    const plan = planAccountDeletion([shared]);

    const changed = deletionChanged(plan, ["w2"]);

    expect(changed).toBe(true);
  });

  it("should refuse a repeated id that hides a missing one", () => {
    const otherSolo = makeMembership({
      workspaceId: "w3",
      role: "OWNER",
      memberCount: 1,
    });
    const plan = planAccountDeletion([solo, otherSolo]);

    const changed = deletionChanged(plan, ["w1", "w1"]);

    expect(changed).toBe(true);
  });
});

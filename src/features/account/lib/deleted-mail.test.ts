import { describe, expect, it } from "vitest";
import { deletedWorkspacesLine } from "./deleted-mail";

describe("deletedWorkspacesLine", () => {
  it("should say the person was in no workspace when nothing was deleted or left", () => {
    const line = deletedWorkspacesLine({ deleted: 0, left: 0 });

    expect(line).toBe("Você não participava de nenhum workspace.");
  });

  it("should only mention the deleted workspace when none was left", () => {
    const line = deletedWorkspacesLine({ deleted: 1, left: 0 });

    expect(line).toBe("O workspace em que só você estava foi excluído junto.");
  });

  it("should count the deleted workspaces when several were deleted and none left", () => {
    const line = deletedWorkspacesLine({ deleted: 3, left: 0 });

    expect(line).toBe(
      "Os 3 workspaces em que só você estava foram excluídos junto.",
    );
  });

  it("should only mention the left workspace when none was deleted", () => {
    const line = deletedWorkspacesLine({ deleted: 0, left: 1 });

    expect(line).toBe(
      "Você saiu do workspace que tinha outras pessoas, e o que você escreveu nele continua lá.",
    );
  });

  it("should count the left workspaces when several were left", () => {
    const line = deletedWorkspacesLine({ deleted: 0, left: 2 });

    expect(line).toBe(
      "Você saiu dos 2 workspaces que tinham outras pessoas, e o que você escreveu neles continua lá.",
    );
  });

  it("should mention both groups when workspaces were deleted and left", () => {
    const line = deletedWorkspacesLine({ deleted: 1, left: 2 });

    expect(line).toBe(
      "O workspace em que só você estava foi excluído junto. Você saiu dos 2 workspaces que tinham outras pessoas, e o que você escreveu neles continua lá.",
    );
  });
});

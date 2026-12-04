import * as z from "zod";
import { hasNoNul, hasVisibleText, INVALID_CHARACTER } from "@/lib/text";

export const WORKSPACE_NAME_MAX_LENGTH = 60;

export const WORKSPACE_NAME_MISMATCH =
  "Digite o nome do workspace exatamente como aparece.";

export const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .max(
      WORKSPACE_NAME_MAX_LENGTH,
      `Use no máximo ${WORKSPACE_NAME_MAX_LENGTH} caracteres.`,
    )
    .refine(hasVisibleText, "Dê um nome ao workspace.")
    .refine(hasNoNul, INVALID_CHARACTER),
});

export const renameWorkspaceSchema = createWorkspaceSchema;

export function workspaceNameConfirmationSchema(workspaceName: string) {
  return z.object({
    confirmation: z
      .string()
      .refine((value) => value === workspaceName, WORKSPACE_NAME_MISMATCH),
  });
}

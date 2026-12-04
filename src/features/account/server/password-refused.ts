import "server-only";
import type { PasswordCheck } from "@/features/auth/server/password-check";
import type { ActionError } from "@/lib/action-result";

const WRONG_PASSWORD = "Senha atual incorreta.";

export function passwordRefused(
  check: Exclude<PasswordCheck, { status: "match" }>,
  field: "currentPassword" | "password",
): ActionError {
  const message =
    check.status === "locked"
      ? `Muitas tentativas com a senha errada. Tente de novo em ${check.minutes} min.`
      : WRONG_PASSWORD;
  return { status: "error", message, fieldErrors: { [field]: [message] } };
}

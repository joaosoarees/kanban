"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { accountDeletedMail } from "@/features/account/emails/account-deleted";
import { deleteAccountSchema } from "@/features/account/lib/schemas";
import { deleteAccount } from "@/features/account/server/account-deletion";
import { passwordRefused } from "@/features/account/server/password-refused";
import { checkAccountPassword } from "@/features/auth/server/password-check";
import {
  purgeAttachmentsAfterResponse,
  workspaceAttachmentPrefix,
} from "@/features/boards/server/attachments";
import { invalidFields, type ActionResult } from "@/lib/action-result";
import { sendMail } from "@/server/mail/send";
import { endSession, forgetInvite, requireUser } from "@/server/session";

function sendDeletedMailAfterResponse(
  mail: Parameters<typeof accountDeletedMail>[0],
) {
  after(async () => {
    try {
      await sendMail(await accountDeletedMail(mail));
    } catch (error) {
      console.error(error);
    }
  });
}

async function leaveDeletedAccount(): Promise<ActionResult> {
  await endSession();
  await forgetInvite();
  return { status: "success", data: undefined };
}

export async function deleteAccountAction(
  input: unknown,
): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = deleteAccountSchema.safeParse(input);
  if (!parsed.success) {
    return invalidFields(parsed.error);
  }

  const { password, deletingWorkspaceIds } = parsed.data;
  const check = await checkAccountPassword(user.id, password, new Date());
  if (check.status === "gone") {
    return leaveDeletedAccount();
  }
  if (check.status !== "match") {
    return passwordRefused(check, "password");
  }

  const outcome = await deleteAccount(
    user.id,
    check.passwordHash,
    deletingWorkspaceIds,
  );
  if (outcome.status === "changed") {
    revalidatePath("/account");
    return {
      status: "error",
      message:
        "Algo mudou nos seus workspaces. Revise a lista e confirme de novo.",
      gone: true,
    };
  }
  if (outcome.status === "password-changed") {
    return {
      status: "error",
      message:
        "Sua senha mudou em outro lugar. Entre de novo para excluir a conta.",
    };
  }

  if (outcome.status === "deleted") {
    purgeAttachmentsAfterResponse(
      outcome.deletedWorkspaceIds.map(workspaceAttachmentPrefix),
    );
    sendDeletedMailAfterResponse({
      to: outcome.email,
      name: outcome.name,
      workspaces: {
        deleted: outcome.deletedWorkspaceIds.length,
        left: outcome.leftWorkspaces,
      },
    });
  }
  return leaveDeletedAccount();
}

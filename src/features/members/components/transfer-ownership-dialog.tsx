"use client";

import { useWatch } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { transferOwnershipAction } from "@/features/members/server/actions";
import type { WorkspaceMember } from "@/features/members/server/queries";
import { WORKSPACE_NAME_MISMATCH } from "@/features/workspaces/lib/schemas";
import { useActionForm } from "@/hooks/use-action-form";

const TRANSFER_FAILED = "Não foi possível transferir a posse. Tente de novo.";

function confirmationSchema(workspaceName: string) {
  return z.object({
    confirmation: z
      .string()
      .refine((value) => value === workspaceName, WORKSPACE_NAME_MISMATCH),
  });
}

type TransferOwnershipDialogProps = {
  workspaceId: string;
  workspaceName: string;
  target: WorkspaceMember | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function TransferOwnershipDialog({
  workspaceId,
  workspaceName,
  target,
  open,
  onOpenChange,
}: TransferOwnershipDialogProps) {
  const {
    form: {
      register,
      control,
      reset,
      formState: { errors },
    },
    submit,
    isPending,
  } = useActionForm({
    schema: confirmationSchema(workspaceName),
    defaultValues: { confirmation: "" },
    action: async ({ confirmation }) =>
      transferOwnershipAction(workspaceId, {
        userId: target?.userId,
        confirmation,
      }),
    failure: TRANSFER_FAILED,
    onSuccess: () => {
      onOpenChange(false);
      reset();
      toast.success(`A posse passou para ${target?.name ?? ""}.`);
    },
  });
  const confirmation = useWatch({ control, name: "confirmation" });

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
        if (!nextOpen) {
          reset();
        }
      }}
      title={`Passar a posse de ${workspaceName} para ${target?.name ?? ""}?`}
      description="Você passa a ser admin. Só quem tem a posse pode devolvê-la."
      confirmLabel="Transferir posse"
      pendingLabel="Transferindo…"
      confirmDisabled={confirmation !== workspaceName}
      tone="brand"
      form={{
        submit,
        isPending,
        error: errors.confirmation?.message ?? errors.root?.message,
      }}
    >
      <fieldset
        disabled={isPending}
        className="m-0 mt-4 flex min-w-0 flex-col gap-2 border-0 p-0"
      >
        <Label htmlFor="transfer-confirmation" className="block font-normal">
          Digite <strong className="font-semibold">{workspaceName}</strong> para
          confirmar
        </Label>
        <Input
          id="transfer-confirmation"
          {...register("confirmation")}
          autoComplete="off"
          spellCheck={false}
          className="h-10"
        />
      </fieldset>
    </ConfirmDialog>
  );
}

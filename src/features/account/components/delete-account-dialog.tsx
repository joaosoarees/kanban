"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import { dangerOutlineButton } from "@/components/button-styles";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { DeletionGroups } from "@/features/account/components/deletion-groups";
import type { DeletionPlan } from "@/features/account/lib/account-deletion";
import { deleteAccountSchema } from "@/features/account/lib/schemas";
import { deleteAccountAction } from "@/features/account/server/deletion-actions";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/utils";

const DELETE_FAILED = "Não foi possível excluir a conta. Tente de novo.";

const passwordSchema = deleteAccountSchema.pick({ password: true });

export function DeleteAccountDialog({ plan }: { plan: DeletionPlan }) {
  const [open, setOpen] = useState(false);
  const [changed, setChanged] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const isBlocked = plan.blocking.length > 0;
  const {
    form: {
      register,
      control,
      reset,
      clearErrors,
      formState: { errors },
    },
    submit,
    isPending,
  } = useActionForm({
    schema: passwordSchema,
    defaultValues: { password: "" },
    action: async ({ password }) => {
      setChanged(false);
      return deleteAccountAction({
        password,
        deletingWorkspaceIds: plan.deleting.map(({ id }) => id),
      });
    },
    failure: DELETE_FAILED,
    onSuccess: () => {
      setIsLeaving(true);
      window.location.replace("/sign-in?conta=excluida");
    },
    onError: (error) => {
      if (error.gone === true) {
        clearErrors("root");
        setChanged(true);
      }
    },
  });
  const password = useWatch({ control, name: "password" });
  const isBusy = isPending || isLeaving;

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setOpen(true);
        }}
        className={cn("h-10 w-full px-4 sm:w-36", dangerOutlineButton)}
      >
        <Trash2 aria-hidden />
        Excluir conta
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) {
            reset();
            setChanged(false);
          }
        }}
        title="Excluir sua conta?"
        description="Apaga sua conta e não dá para desfazer. Confira o que acontece com cada workspace."
        confirmLabel="Excluir conta"
        pendingLabel="Excluindo…"
        cancelLabel={isBlocked ? "Fechar" : "Cancelar"}
        confirmDisabled={isBlocked || password === ""}
        form={{ submit, isPending: isBusy, error: errors.root?.message }}
      >
        {changed && (
          <output className="mt-4 block rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-sm text-danger-text">
            Algo mudou nos seus workspaces. Revise a lista e confirme de novo.
          </output>
        )}
        <DeletionGroups plan={plan} />
        {!isBlocked && (
          <fieldset
            disabled={isBusy}
            className="m-0 mt-4 min-w-0 border-0 border-t p-0 pt-4"
          >
            <TextField
              id="delete-account-password"
              type="password"
              required
              label="Senha atual"
              autoComplete="current-password"
              error={errors.password?.message}
              {...register("password")}
            />
          </fieldset>
        )}
      </ConfirmDialog>
    </>
  );
}

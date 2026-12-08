import { unstable_rethrow } from "next/navigation";
import { DeleteAccountDialog } from "@/features/account/components/delete-account-dialog";
import type { DeletionPlan } from "@/features/account/lib/account-deletion";
import { getAccountDeletionPlan } from "@/features/account/server/account-deletion";
import { RetryButton } from "@/features/boards/components/board/retry-button";
import { requireUser } from "@/server/session";

async function loadDeletionPlan(userId: string) {
  try {
    return await getAccountDeletionPlan(userId);
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return null;
  }
}

export async function DeleteAccountSection() {
  const user = await requireUser();
  const plan = await loadDeletionPlan(user.id);
  return <DeleteAccount plan={plan} />;
}

function DeleteAccount({ plan }: { plan: DeletionPlan | null }) {
  return (
    <section
      aria-labelledby="delete-account-title"
      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5"
    >
      <div className="flex max-w-[440px] flex-col gap-1">
        <h2 id="delete-account-title" className="text-[15px] font-semibold">
          Excluir a conta
        </h2>
        {plan === null ? (
          <p className="text-sm/relaxed text-danger-text">
            Não foi possível conferir seus workspaces.
          </p>
        ) : (
          <p className="text-sm/relaxed text-pretty text-muted-foreground">
            Apaga sua conta e os workspaces em que só você está. Dos outros,
            você sai. Não dá para&nbsp;desfazer.
          </p>
        )}
      </div>
      <div className="w-full sm:ml-auto sm:w-auto">
        {plan === null ? <RetryButton /> : <DeleteAccountDialog plan={plan} />}
      </div>
    </section>
  );
}

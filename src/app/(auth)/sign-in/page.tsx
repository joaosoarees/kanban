import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountDeletedNote } from "@/features/account/components/account-deleted-note";
import { AuthHeading } from "@/features/auth/components/auth-heading";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { InviteNote } from "@/features/members/components/invite-note";
import { loadRememberedInvite } from "@/features/members/server/invite-acceptance";

export const metadata: Metadata = { title: "Entrar" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <Suspense fallback={null}>
      <SignInContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SignInContent({
  searchParams,
}: Pick<PageProps<"/sign-in">, "searchParams">) {
  const { conta } = await searchParams;
  const accountDeleted = conta === "excluida";
  const invite = accountDeleted ? null : await loadRememberedInvite();

  return (
    <>
      {accountDeleted && <AccountDeletedNote />}
      {invite && <InviteNote invite={invite} />}
      <AuthHeading
        title="Entre na sua conta"
        description={
          invite
            ? "Depois de entrar, o convite é aceito e você vai para o workspace."
            : "Seus quadros estão esperando por você."
        }
      />
      <SignInForm key={invite?.email} invitedEmail={invite?.email} />
    </>
  );
}

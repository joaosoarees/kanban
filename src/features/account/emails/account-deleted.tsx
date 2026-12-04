import {
  deletedWorkspacesLine,
  type DeletedWorkspaceCounts,
} from "@/features/account/lib/deleted-mail";
import { MailLayout, MailText } from "@/server/mail/layout";
import { renderMail } from "@/server/mail/render";

type AccountDeletedProps = {
  to: string;
  name: string;
  workspaces: DeletedWorkspaceCounts;
};

export function AccountDeleted({ to, name, workspaces }: AccountDeletedProps) {
  return (
    <MailLayout
      to={to}
      preview="Sua conta no Kanbanary foi excluída."
      title="Sua conta foi excluída"
      note="Este é o último e-mail que o Kanbanary manda para este endereço."
    >
      <MailText>Olá, {name}. Sua conta no Kanbanary foi excluída.</MailText>
      <MailText>{deletedWorkspacesLine(workspaces)}</MailText>
      <MailText small>
        Se não foi você, alguém sabia a sua senha. Troque a senha de outros
        serviços em que você usava a mesma. Para voltar ao Kanbanary, crie uma
        conta nova com este e-mail.
      </MailText>
    </MailLayout>
  );
}

export async function accountDeletedMail(props: AccountDeletedProps) {
  return renderMail(
    props.to,
    "Sua conta no Kanbanary foi excluída",
    <AccountDeleted {...props} />,
  );
}

import { MailLayout, MailText } from "@/server/mail/layout";
import { renderMail } from "@/server/mail/render";

type AccountDeletedProps = {
  to: string;
  name: string;
  deletedWorkspaces: number;
};

function workspacesLine(count: number) {
  if (count === 0) {
    return "Você saiu dos workspaces de que participava, e o que você escreveu neles continua lá.";
  }
  const deleted =
    count === 1
      ? "O workspace em que só você estava foi excluído junto"
      : `Os ${count} workspaces em que só você estava foram excluídos junto`;
  return `${deleted}. Dos outros, você saiu, e o que você escreveu neles continua lá.`;
}

export function AccountDeleted({
  to,
  name,
  deletedWorkspaces,
}: AccountDeletedProps) {
  return (
    <MailLayout
      to={to}
      preview="Sua conta no Kanbanary foi excluída."
      title="Sua conta foi excluída"
      note="Este é o último e-mail que o Kanbanary manda para este endereço."
    >
      <MailText>Olá, {name}. Sua conta no Kanbanary foi excluída.</MailText>
      <MailText>{workspacesLine(deletedWorkspaces)}</MailText>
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

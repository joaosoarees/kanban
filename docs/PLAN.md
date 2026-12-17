# Kanban — plano

Projeto de estudo para treinar as skills. Roda local em Docker Compose e em produção numa VPS com Coolify (ver [DEPLOY.md](DEPLOY.md)). O código é público no GitHub (o plano gratuito só tem branch protection em repositório público).

## Stack

- Next.js (App Router), TypeScript, Tailwind v4, shadcn/ui (Base UI, preset nova)
- Postgres 18 via Docker Compose, Prisma 7, IDs UUID v7
- Auth própria: e-mail + senha (bcrypt), sessão em JWT HS256 (`jose`) num cookie HttpOnly, `getCurrentUser()` como única checagem. Sem Auth.js: a v5 nunca saiu do beta.
- React Hook Form + Zod em todo campo digitado, sempre pelo hook `useActionForm`; ações de um clique (etiqueta, responsável, mover, arrastar) chamam a action pelo mesmo executor, sem `useForm`
- `useOptimistic` + Server Actions em toda interação do board (rollback + toast no erro)
- Zustand + persist só para preferências de UI (colunas recolhidas, sidebar)
- Filtros e card aberto na URL (search params)
- `fractional-indexing` para ordenar colunas e cards

## Arquitetura

- Convenção do Next, sem camadas extras: Server Components e Server Actions usam o Prisma direto.
- Sem use cases, repositórios, containers de DI ou interfaces criadas só para testar.
- Membership e papel checados no layout e em cada Server Action.
- URLs: `/w/[workspaceSlug]/b/[boardId]`. Sem tempo real.

## Erros

1. Erros esperados (validação, permissão, conflito): a action retorna `{ status: "error", message }`, sem lançar exceção.
2. Recurso inexistente ou sem acesso: `notFound()` nas páginas (404, não 403). Nas actions, sem acesso devolve `FORBIDDEN`, e recurso que deixou de existir devolve o `*_GONE` dele.
3. Erros inesperados: `error.tsx` em níveis (`global-error`, área logada, workspace, board).

Entra a partir da fatia 3; cada fatia nova ganha seu `error.tsx` e `loading.tsx` quando fizer sentido.

## Domínio

- Workspace → Board → Coluna → Card. O card tem título, descrição, responsável e etiquetas.
- Papéis fixos no código: OWNER, ADMIN, MEMBER.
- Membros entram por convite com aceite (fatia 15). Todos os papéis veem a lista de membros; convidar e gerenciar convites é de OWNER e ADMIN.

```
User (id, name, email @unique, passwordHash)
Workspace (id, name, slug @unique)
Membership (userId, workspaceId, role) @@id([userId, workspaceId])
Board (id, workspaceId, name)
Column (id, boardId, name, position: String) @@index([boardId, position])
Card (id, columnId, assigneeId?, title, description?, position: String) @@unique([columnId, position]) @@index([assigneeId])
Label (id, boardId, name, color: LabelColor) UNIQUE (boardId, lower(name))
CardLabel (cardId, labelId) @@id([cardId, labelId]) @@index([labelId])
```

Toda coluna `position` precisa de `COLLATE "C"` no SQL da migration: o Prisma não representa essa collation, e o `en_US` do banco ordenaria as chaves errado.

Deletes em cascata de Workspace até Card.

### Responsável, etiquetas e filtros (fatia 7)

- Cada card tem no máximo um responsável, que precisa ser membro do workspace. Atribuir trava o membership com `FOR KEY SHARE`; remover um membro ou sair limpa os cards dele na mesma transação, e a confirmação informa quantos.
- Etiquetas pertencem ao quadro e qualquer membro as gerencia. Paleta fixa de 8 cores, nome com até 30 caracteres, único no quadro sem diferenciar maiúsculas. Limites: 50 por quadro e 8 por card, sob o lock do quadro.
- Aplicar etiqueta usa um único `INSERT ... SELECT` que exige card e etiqueta no mesmo quadro. Excluir etiqueta pede confirmação com a quantidade de cards.
- Etiquetas e responsável salvam na hora, de forma otimista e idempotente; a última escrita vence.
- Filtros no cliente: `?labels=id,id&assignee=id|none`. Etiquetas valem como "qualquer uma", combinadas com o responsável por "e". IDs inválidos são ignorados.
- Com filtro ativo o arraste de cards fica desligado, o menu "Mover para" só troca de coluna e reordenar colunas continua permitido. Um card que deixa de bater com o filtro segue visível até o filtro mudar ou a página recarregar. A coluna mostra "3 de 12".
- Edição só no diálogo do card. O card mostra até 3 etiquetas, "+N" e o avatar. O cliente recebe só `id` e nome dos membros; a própria pessoa aparece primeiro, com "(você)", e nomes e etiquetas ficam em ordem alfabética.
- Entrega em três PRs: backend, telas e filtros.

## Qualidade

- `bun lint` e `bun fmt`, com a formatação aplicada no pre-commit.
- Ambiente local em Docker Compose: Postgres e app, com o bun só dentro do container.
- Hooks nativos do git em `.husky`, executados no container: lint-staged e typecheck (`bun check`) no pre-commit, commitlint (Conventional Commits em inglês) no commit-msg.
- CI no GitHub Actions: lint, format, typecheck, test, build. Branch protection na `main`.
- Testes unitários para toda lógica pura não trivial (posição, filtros, schemas, permissões). Sem mocks e sem testes de componente.

## Deploy

- VPS ARM com Coolify, que builda as imagens na própria VPS; sem registry de imagens. Desde a fatia 19, o app é uma Application do Coolify, e o `compose.prod.yaml` sobe só o banco, os dumps e o backup.
- Deploy automático na `main`: o job `deploy` do CI roda depois do `check` e chama a API do Coolify com um token só de `deploy`. Auto-deploy por webhook e previews de PR ficam desligados.
- Imagem de produção com `output: "standalone"`, build com Bun e runtime Node distroless, sem root.
- Postgres no compose, sem porta publicada. O contêiner do app roda as migrations ao iniciar, antes do servidor; elas são sempre compatíveis com a versão anterior do código.
- Segredos gerados pelo Coolify e só de runtime; nenhum segredo ou endereço de infraestrutura (IP, domínio, URL de painel ou de API) no repositório. Região, rótulos do Traefik e nomes de variáveis do Coolify não são segredo nem endereço.
- Backup: `pg_dump` a cada hora e envio diário ao S3 com 7 dias de retenção.
- Rate limit no Traefik para o `POST` das telas de entrada e de conta (ver as fatias 13 e 15).
- Rollback por `git revert` em PR.

## Reorganização (fatias 10 e 11)

- Antes de mover qualquer arquivo, uma auditoria só de leitura com a skill `auditing-code-against-skills` e o vocabulário da `codebase-design` (módulo, interface, profundidade, costura). Os achados viram a lista de PRs da fatia 11.
- Módulos por funcionalidade, mantendo a convenção do Next. Cada `src/features/<feature>/` separa os arquivos pelo lugar onde rodam: `server/` (tudo que toca o banco: `queries.ts` para as leituras dos Server Components e `access.ts` para conferências e travas, com `server-only`, e `actions.ts` para as Server Actions, que o `"use server"` já mantém fora do cliente), `lib/` (lógica pura que roda nos dois lados, como schemas e regras, com teste), `components/` e `hooks/` (hooks de cliente da feature; os compartilhados ficam em `src/hooks`). `src/server/` guarda só a infraestrutura sem feature (`db`, erros do Prisma, sessão, e-mail), e `src/app` só monta as rotas.
- Server Actions e queries continuam usando o Prisma direto, sem use cases, repositórios ou DI. A única interface com dois adaptadores é o envio de e-mail.
- Um PR por feature, sem mudar comportamento. A conferência é feita com lint, typecheck, testes unitários e build, mais uma passada pelo app com Playwright fora do repositório. Sem teste E2E versionado.
- No fim, `CLAUDE.md` e a seção Arquitetura deste plano descrevem a estrutura nova.
- Skills: `auditing-code-against-skills`, `codebase-design`, `nextjs-server-actions`, `nextjs-server-data-fetching`, `nextjs-component-composition`, `nextjs-server-and-client-components`, `react-custom-hooks`, `react-hook-form-zod`, `shadcn-react-hook-form`.

### Resultado da auditoria (fatia 10)

Relatório: https://claude.ai/artifact/GKgUHkBcU9CF3zuHkvFzEq. Bugs confirmados no app: com o `localStorage` bloqueado nenhum workspace abre, e depois de sair a página guarda o conteúdo de quem estava logado. Decisões:

- Features: `auth`, `workspaces` (acesso: `requireMembership`, `loadActorAllowedTo`, `can`), `members` e `boards`. Colunas, cards e etiquetas ficam dentro de `boards`, com subpastas em `components/` (`board/`, `column/`, `card/`, `label/`, `filter/`): separados, criavam dependências nos dois sentidos, porque o quadro renderiza cards e etiquetas e as actions deles travam o quadro. `src/server` tem `db` e o módulo de sessão (`getCurrentUser`, `requireUser`, `startSession`, `endSession`).
- Os helpers de resultado (`invalidFields`, `FORBIDDEN`, `INVALID`) ficam, apesar de a `nextjs-server-action-results` dispensá-los; erros que o cliente precisa distinguir ganham um `code` em vez de comparar mensagens.
- `useActionForm({ schema, defaultValues, action, onSuccess })` devolve o `form` do React Hook Form e um `submit`, e cuida de `zodResolver`, erros de campo vindos do servidor, `unstable_rethrow` e o toast de falha. Editores inline salvam com `handleSubmit` no Enter ou no blur e cancelam com `reset()`.

Ordem dos PRs:

1. [x] Bug: armazenamento bloqueado.
2. [x] Bug: conteúdo depois de sair.
3. [x] `useActionForm` e o executor de actions.
4. [x] `src/server`.
5. [x] `features/auth`.
6. [x] `features/workspaces` e `features/members`.
7. [x] `features/boards`.
8. [x] Cards e etiquetas dentro de `features/boards`, com o route handler da descrição respondendo 401 e 404.
9. [x] Limites de erro (`w/[slug]/error.tsx` e `src/app/error.tsx`: a checagem de sessão de `(auth)` fica no próprio layout, que um `(auth)/error.tsx` não cobre), corridas devolvendo mensagem, papel conferido dentro da transação, `CLAUDE.md` atualizado.

Cada PR de feature migra os campos da feature para o `useActionForm` e ganha teste para as regras puras que mudam de lugar e ainda não têm.

## Contas e e-mail (fatias 12 a 14)

### Envio (fatia 12)

- Nodemailer com uma função `sendMail({ to, subject, html, text })` e dois transportes: SES (`@aws-sdk/client-sesv2`) em produção e SMTP para um Mailpit no `compose.yaml` em desenvolvimento, que mostra os e-mails em `localhost:8025`.
- Remetente em `MAIL_FROM`. Antes de configurar, conferir se o domínio está verificado no SES e se a conta saiu do sandbox.
- Usuário IAM `kanban-mailer`, criado pelo João no console, com só `ses:SendRawEmail` a partir da identidade do domínio. A chave vai para o Coolify como segredo.
- O e-mail é enviado dentro da Server Action, sem fila. Se o envio falhar, a conta continua pendente e a tela oferece reenviar.
- Templates em React Email com o ícone e a marca, mais uma versão em texto puro. O visual passa pelo `craft`. O layout e a caixa do código ficam em `src/server/mail/`, e os três e-mails da conta (código de verificação, aviso de cadastro repetido e código de redefinição) em `src/features/auth/emails/`.
- Skills: `choosing-email-sending-service`, `nodemailer-ses-transport`, `ses-domain-identity`, `ses-sandbox-and-production-access`, `craft`.

### Verificação de e-mail (fatia 13)

- Código de 8 dígitos por e-mail, válido por 15 minutos e guardado como HMAC-SHA256 com `EMAIL_CODE_SECRET`, separado do `SESSION_SECRET`. A comparação é em tempo constante. Em produção a chave vem de `SERVICE_BASE64_64_EMAILCODE`, gerada pelo Coolify.
- Depois de 5 tentativas erradas, o código deixa de valer. A linha fica, com o `sentAt`, para o intervalo de reenvio continuar valendo. Não há janela por conta: ela deixaria qualquer pessoa travar a verificação ou a redefinição de outra conta, e os 8 dígitos já deixam a força bruta em torno de 0,2% ao mês.
- Código errado e código vencido recebem a mesma mensagem: "Código inválido ou vencido. Peça um novo."
- Uma conta pendente não acessa nada:
  - o cadastro não abre sessão e leva para `/verify-email`;
  - o login de uma conta pendente com a senha certa leva à mesma tela e envia um código novo;
  - confirmar o código abre a sessão.
- A tela sabe de quem é o código por um cookie `pending_verification`, com JWT de 30 minutos e `aud` próprio, que o `verifySessionToken` recusa. O e-mail não vai na URL.
- O cookie guarda também o `created_at` do cadastro que o emitiu e só vale enquanto ele for igual ao da linha. Um cadastro novo com o mesmo e-mail invalida os cookies anteriores: quem recebe o código no e-mail não consegue verificar a conta com a senha de outra pessoa que se cadastrou depois. O cookie vencido leva a "Esta tela expirou. Cadastre-se de novo."
- O novo cadastro de uma conta pendente e o login dela seguem o intervalo de 60 s do reenvio: dentro dele, os dados mudam e a tela abre, mas nenhum código novo sai. Sem isso, cadastrar de novo daria 5 chutes novos a cada vez.
- O e-mail sai depois do commit. Se o envio falhar, a action devolve "Não conseguimos enviar o e-mail. Tente de novo em instantes." no próprio formulário; o código fica salvo e pode ser reenviado depois do intervalo. O aviso de cadastro repetido falha com a mesma mensagem.
- Verificar e reenviar recusam conta já verificada, com a mesma resposta de um código errado e de um reenvio feito, para não revelar a conta.
- O aviso de cadastro repetido não tem limite próprio além do rate limit do Traefik por IP.
- `getCurrentUser` exige `email_verified_at`. Todos os usuários atuais ficam pendentes na migration, e o João verifica a conta logo depois do deploy.
- Cadastro com um e-mail já verificado recebe a mesma resposta de um cadastro novo e leva à mesma tela, sem criar código. O dono do endereço recebe um aviso ("alguém tentou criar uma conta com este e-mail"). O caminho calcula o hash da senha mesmo assim, para levar o mesmo tempo.
- Uma conta pendente não expira. Um novo cadastro com o mesmo e-mail substitui a conta pendente na mesma linha: nome, senha e `created_at` novos e um código novo no lugar do anterior. O id e os vínculos com workspaces ficam, e só quem recebe o código no e-mail entra. Apagar e recriar levaria os vínculos de uma conta antiga, como as que a migration deixa pendentes.
- O rate limit do Traefik passa a cobrir também o `POST` de `/verify-email`, `/forgot-password` e `/reset-password`.
- A tela `/verify-email` (campo de 8 dígitos, reenviar com contagem regressiva, trocar de conta) passa pelo `craft` antes de ser implementada.
- As fatias 13 e 14 vão juntas para produção, porque o aviso de cadastro repetido aponta para o "Esqueci a senha". O que não muda o comportamento (schema, regras, código, cookie, actions e templates sem uso) entra em PRs normais; a virada (`getCurrentUser` exigindo a verificação, o cadastro e o login novos e as telas) fica num PR final, depois das telas das duas fatias aprovadas.
- Skills: `designing-data-models`, `modeling-entity-relationships`, `normalizing-relational-schemas`, `relational-keys-and-column-types`, `postgres-constraints-and-keys`, `defining-access-patterns`, `prisma-schema-and-migrations`, `prisma-transactions`, `nextjs-jwt-session`, `nextjs-auth-cookies`, `nextjs-credentials-auth-routes`, `cognito-sign-up-and-confirmation` (fluxo e mensagens), `nextjs-server-action-results`, `shadcn-react-hook-form`, `react-hook-form-zod`, `craft`.

```
User + emailVerifiedAt?, passwordChangedAt?        CHECK (email = lower(email))
EmailCode (userId, purpose: VERIFY_EMAIL | RESET_PASSWORD, codeHash, sentAt, expiresAt, attempts)
  @@id([userId, purpose]), onDelete: Cascade
  CHECK (attempts BETWEEN 0 AND 5), CHECK (expiresAt > sentAt), CHECK (codeHash ~ '^[0-9a-f]{64}$')
```

As leituras usam a chave primária de `email_codes` e o `email` único de `users`. Não há índice novo; conferir com `EXPLAIN` depois da migration.

### Esqueci a senha (fatia 14)

- A resposta é a mesma para qualquer e-mail: "se houver conta, enviamos um código". Só existe código para conta que existe.
- O código `RESET_PASSWORD` usa a mesma tabela, a mesma tela de código e as mesmas regras. O código certo leva à tela de nova senha.
- Redefinir a senha também verifica o e-mail de uma conta pendente.
- `password_changed_at`: a sessão guarda a data da troca de senha que valia quando a senha foi conferida (claim `pwc`), e o `getCurrentUser` só aceita a sessão se ela for igual à da conta. Assim, a troca derruba toda sessão aberta com a senha antiga, inclusive um login que conferiu a senha antes da troca e terminou depois dela. Quem redefiniu a senha recebe uma sessão nova com a data nova. Um token sem `pwc` vale como data vazia, então quem já estava logado no deploy continua logado até a primeira troca. Segue a `nextjs-jwt-session` ("a token version on the user compared in the lookup").
- O cookie `password_reset` guarda primeiro o e-mail pedido (JWT de 30 minutos com `aud` próprio), para a resposta ser a mesma com ou sem conta. O código certo troca o cookie por uma permissão de 10 minutos com o id, que vale uma vez só: ela cai quando `password_changed_at` passa do seu `iat`.
- O e-mail de redefinição sai depois da resposta (`after`), para o tempo do envio não revelar se a conta existe. Por isso, uma falha no envio só fica no log; quem não recebeu pede de novo depois do intervalo.
- A contagem do reenvio parte do cookie para todos, então um e-mail sem conta segue o mesmo ritmo de um com conta.
- As telas passam pelo `craft`.
- Skills: `cognito-password-reset` (fluxo), `nextjs-jwt-session`, `password-hashing`, `craft`.

## Convites, conta, prazo e comentários (fatias 15 a 18)

- As quatro fatias formam um pacote: os PRs entram na branch `release/slices-15-18`, com o `check` do CI verde e merge por rebase, e ela vai para a `main` de uma vez no fim, com um único deploy.
- Depois que o último PR da fatia 18 entrar na release, e antes do merge na `main`, uma auditoria da release inteira contra as skills (`auditing-code-against-skills`): primeiro só leitura, e as correções escolhidas entram em PRs pequenos para a release.
- As telas novas passam pelo `craft` antes de serem implementadas: `/invite`, os convites pendentes em membros, `/account`, o prazo e o "concluído" no card e no diálogo, e os comentários no diálogo.
- Os únicos e-mails novos são o convite, o código de troca de e-mail e o aviso ao endereço antigo. Comentários e prazos não mandam e-mail.

### Convites com aceite (fatia 15)

- O convite substitui o "adicionar pelo e-mail". OWNER e ADMIN convidam com o papel MEMBER ou ADMIN, nunca OWNER. A resposta é sempre "Convite enviado para x", com ou sem conta, e o rate limit de enumeração do adicionar sai junto. A única recusa é para quem já é membro ("Esta pessoa já faz parte do workspace"), que quem convida já vê na lista.
- O link `/invite#<token>` leva um token de 32 bytes aleatórios no fragmento, que o navegador não manda ao servidor; a página o envia no corpo de uma Server Action, então ele fica fora dos logs de acesso. O banco guarda só o SHA-256: com essa entropia, um hash rápido basta. O convite vale por 7 dias e uma vez só.
- Aceitar exige estar logado com o e-mail convidado, já verificado. Com outra conta aberta, a tela diz "Este convite é para outro e-mail" e oferece trocar de conta.
- Sem sessão, a página mostra o workspace e quem convidou, com "Entrar" e "Criar conta"; o cadastro vem com o e-mail preenchido e travado. O token fica num cookie `pending_invite` (JWT com `aud` próprio e a validade do convite), e o aceite acontece depois do login ou da verificação do e-mail, levando ao workspace.
- Token errado, vencido ou revogado caem na mesma tela: "Este convite não vale mais. Peça um novo a quem convidou."
- O aceite roda numa transação com a linha do workspace travada (`recheckActor`): quem convidou ainda precisa ser OWNER ou ADMIN e o papel ainda precisa ser permitido. Aceitar cria o membership e apaga o convite. Quem já é membro só vê o convite sumir e entra no workspace.
- A página de membros ganha "Convites pendentes", só para OWNER e ADMIN, com reenviar e revogar. Reenviar gera um token novo e mais 7 dias; revogar apaga. O vencido continua na lista até um dos dois. Convidar de novo o mesmo e-mail substitui o convite anterior.
- Limites contra spam saindo do domínio no SES: 50 convites pendentes por workspace, 60 s entre reenvios do mesmo convite e 20 envios por dia por quem convida. Os envios do dia são contados numa tabela própria, para que revogar não devolva a cota.
- O rate limit do Traefik passa a cobrir também o `POST` de `/invite` (as actions da página de convite) e de `/account`.
- Skills: `multi-tenant-data-model`, `tenant-role-authorization`, `role-based-access-control`, `relational-keys-and-column-types`, `postgres-constraints-and-keys`, `defining-access-patterns`, `postgres-indexes-and-explain`, `prisma-transactions`, `postgres-locking-and-isolation`, `password-hashing` (quando um hash rápido basta), `nextjs-jwt-session`, `nextjs-auth-cookies`, `nextjs-redirects`, `ses-sandbox-and-production-access`, `cognito-sign-up-and-confirmation` (fluxo), `craft`.

```
Invite (id, workspaceId, email, role: MEMBER | ADMIN, invitedById, tokenHash, sentAt, expiresAt)
  UNIQUE (workspaceId, email), UNIQUE (tokenHash), onDelete: Cascade
  CHECK (email = lower(email)), CHECK (expiresAt > sentAt), CHECK (tokenHash ~ '^[0-9a-f]{64}$')
InviteSend (id, invitedById, sentAt)   @@index([invitedById, sentAt])
```

Implementação em três PRs para a `release/slices-15-18`, depois do backend:

1. Página do convite e aviso nas telas de entrada.
   - A casca das telas de entrada vira um componente, usado por `(auth)` e por `/invite` (`nextjs-layouts-and-templates`, `nextjs-component-composition`).
   - `/invite` mostra os quatro estados, com o carregamento dentro de `Suspense` (`nextjs-app-router-routing`, `nextjs-server-data-fetching`, `nextjs-loading-and-streaming`, `nextjs-metadata`).
   - Aceitar e trocar de conta chamam as actions do backend (`nextjs-server-actions-in-client-components`, `nextjs-server-action-results`, `nextjs-redirects`).
   - O aviso lê o cookie `pending_invite`; o cadastro recebe o e-mail travado; "Seguir sem o convite" apaga o cookie (`nextjs-auth-cookies`, `nextjs-jwt-session`, `react-hook-form-default-values`, `react-hook-form-zod`, `nextjs-server-actions`).
   - O e-mail do convite ganha o endereço em texto abaixo do botão, também na versão em texto puro (`mime-email-messages`).
2. Convidar e convites pendentes.
   - `InviteForm` substitui `AddMemberForm` (`nextjs-server-action-forms`, `react-hook-form-zod`).
   - `PendingInvites` reenvia e revoga, revogar de forma otimista (`react-query-optimistic-updates` como padrão, `react-concurrent-rendering`), só para OWNER e ADMIN (`tenant-role-authorization`, `role-based-access-control`).
   - O prazo da linha ("vence em N dias", "vence hoje", "venceu em 20/11") é uma função pura com teste (`designing-testable-code`, `writing-unit-tests`).
   - Sai o adicionar antigo: `addMemberAction`, a permissão `addMember` e o seu rate limit (`auditing-code-against-skills` para conferir que nada ficou usando).
3. Proteção e documentação.
   - Rate limit do Traefik para o `POST` de `/invite` no `compose.prod.yaml`.
   - Conferir, só leitura, se a conta SES saiu do sandbox, senão o convite só chega a endereços verificados (`ses-sandbox-and-production-access`).
   - Decisões no `DESIGN.md` e a fatia marcada aqui (`craft`).

Os três PRs entraram na `release/slices-15-18` (#61, #62 e o de proteção). A fatia é marcada como feita quando a release entrar na `main`.

- SES conferido em 2026-11-26: a conta em `sa-east-1` saiu do sandbox e o domínio está verificado, então o convite chega a qualquer endereço.
- Fica para depois: convites vencidos continuam na lista até alguém revogar ou reenviar, e nada apaga os vencidos antigos.

### Perfil da conta (fatia 16)

- Página `/account`, fora de qualquer workspace, aberta pelo item "Conta" do menu do usuário, com três blocos: nome, senha e e-mail. Excluir a conta fica de fora: esbarra em ser o único OWNER e pede uma fatia própria (fatia 24).
- Nome: troca simples.
- Senha: pede a atual. A troca atualiza `password_changed_at`, o que derruba as outras sessões; a sessão atual recebe um token novo.
- E-mail: começar a troca pede a senha atual. Um código `CHANGE_EMAIL` vai para o endereço novo, com as regras dos outros códigos (8 dígitos, 15 minutos, 5 tentativas, 60 s entre envios), e o e-mail só muda depois do código certo. O endereço antigo recebe um aviso. As sessões continuam.
- Um e-mail novo que já tem conta recebe a mesma resposta ("Enviamos um código"), mas nenhum código sai. A unicidade é conferida de novo na confirmação.
- Senha errada: 5 erros seguidos travam a conferência de senha da conta por 15 minutos, no login e nas ações da conta que pedem a senha atual. O contador é da conta, não do IP, então um terceiro consegue travar o login de alguém; ficou assim de propósito, e o dono destrava pelo "Esqueci a senha" (redefinir ou verificar o e-mail zera a trava).
- No login, um e-mail sem conta e uma senha errada respondem com 6 a 8 ms de diferença. Ficou assim.
- Skills: `password-hashing`, `nextjs-jwt-session`, `nextjs-auth-cookies`, `cognito-password-reset` (fluxo), `normalizing-relational-schemas`, `postgres-constraints-and-keys`, `prisma-schema-and-migrations`, `nextjs-server-action-forms`, `react-hook-form-zod`, `nextjs-app-router-routing`, `craft`.

```
EmailCodePurpose + CHANGE_EMAIL
EmailCode + newEmail?   CHECK ((purpose = 'CHANGE_EMAIL') = (newEmail IS NOT NULL)), CHECK (newEmail = lower(newEmail))
```

### Prazo no card (fatia 17)

- O prazo é só a data (`due_on date`), sem hora. "Atrasado" é uma data anterior a hoje no fuso de quem vê, calculado no cliente.
- O card ganha `completed_at`, marcado por uma caixa no diálogo, com ou sem prazo. Card concluído nunca conta como atrasado e mostra o selo verde.
- Qualquer membro define e remove o prazo e marca como concluído, salvando na hora, de forma otimista e idempotente, como as etiquetas.
- O selo no card mostra "12 nov" ("12 nov 2027" em outro ano), vermelho se atrasado e destacado se vence hoje.
- Filtro `?due=overdue|week|none`, combinado por "e" com etiquetas e responsável: `overdue` são os atrasados não concluídos, `week` os que vencem de hoje até 7 dias à frente, sem os concluídos, e `none` os sem prazo.
- Skills: `relational-keys-and-column-types` (date contra timestamptz), `defining-access-patterns`, `prisma-schema-and-migrations`, `react-query-optimistic-updates` (padrão otimista), `craft`.

```
Card + dueOn? @db.Date, completedAt? @db.Timestamptz(3)
```

### Comentários no card (fatia 18)

- Só comentários: autor, texto puro de até 5.000 caracteres e data, sem formatação nem menções. O histórico automático fica de fora, porque exigiria registrar eventos em todas as actions.
- O autor edita e exclui os próprios comentários; ADMIN e OWNER excluem qualquer um. Comentário editado mostra "(editado)". Excluir pede confirmação.
- Quem sai do workspace deixa os comentários, com o nome.
- Os comentários carregam quando o diálogo abre, fora da consulta do quadro: os 30 mais recentes, e "Ver anteriores" busca mais com cursor pelo id (uuid v7, já em ordem).
- O card no quadro mostra um ícone com o número de comentários, contado com `_count` na consulta do quadro, sem coluna de contador.
- Comentário novo vai pelo `useActionForm` e aparece quando a action termina, com o botão em "enviando", sem ser otimista, para o texto não sumir numa falha. Editar e excluir chamam `runAction`.
- Skills: `modeling-entity-relationships`, `postgres-constraints-and-keys`, `sql-cursor-pagination`, `prisma-read-queries`, `precomputed-counters` (por que não ter contador), `nextjs-server-action-forms`, `react-hook-form-zod`, `craft`.

```
Comment (id, cardId, authorId, body, createdAt, editedAt?)
  @@index([cardId, id]), card onDelete: Cascade
  CHECK (char_length(body) BETWEEN 1 AND 5000)
```

## Deploy sem queda (fatia 19)

- Hoje o Coolify publica o `compose.prod.yaml` inteiro e, a cada deploy, para todos os contêineres antes de subir os novos: o app fica fora enquanto o Postgres reinicia, o `migrate` roda e o app novo passa no healthcheck.
- O app sai do compose e vira um Application de Dockerfile no Coolify, com rolling update: o contêiner novo sobe, passa no healthcheck e só então o antigo sai. Postgres, `db-dump` e backup ficam no compose e deixam de reiniciar a cada deploy.
- O `migrate` roda antes do app novo, com o antigo ainda no ar. Isso já é a regra deste plano: migrations sempre compatíveis com a versão anterior do código.
- Pronto quando `scripts/watch-health.mts` (consulta `/api/health` a cada 0,5 s, URL por argumento) contar zero falhas em dois deploys seguidos, um deles com a migration `slow_migration_probe` (`SELECT pg_sleep(20);`), que segura o contêiner novo sem mudar o schema.
- O banco fica no recurso compose atual, para manter o volume `pgdata`; o app é um recurso novo. A imagem continua sendo construída na VPS.
- O comando de pré-deploy do Coolify roda com `sh` dentro do contêiner antigo, antes do build; no runner distroless não há `sh` nem o CLI do Prisma. Por isso o contêiner novo roda o `migrate` ao iniciar, num `docker/start.mts`, e só depois sobe o `server.js`. Se a migration falha, ele nunca fica saudável e o antigo continua no ar.
- O healthcheck é um `HEALTHCHECK` em forma exec no `Dockerfile.prod`, com o da interface do Coolify desligado: o do Coolify roda `curl` ou `wget` dentro do contêiner, que o distroless não tem, e sem healthcheck nenhum o Coolify dá o novo por saudável na hora.
- No desligamento, o Coolify espera 5 s com o tráfego já no contêiner novo e manda SIGTERM ao antigo. A medição acusou falhas na troca: o Traefik só tira o contêiner da rota quando o vê morrer, e o Next fechava a porta logo no SIGTERM, então as requisições desse intervalo recebiam 502 ou ficavam sem resposta. Por isso o app trata o sinal (`NEXT_MANUAL_SIG_HANDLE`): no SIGTERM, o `/api/ready` passa a responder 503 e o processo continua atendendo por 5 s; o health check do Traefik consulta o `/api/ready` a cada segundo e tira o contêiner da rota antes de ele sair. O `/api/health` não muda, para o healthcheck do Docker e o CI. Num teste local com a mesma sequência do Coolify e uma sonda de 50 requisições por segundo, a troca dava de 7 a 8 falhas e passou a dar nenhuma; só o lado do app ou só o do Traefik não bastam.
- O app alcança o banco pela rede `coolify`, pelo host `kanban-postgres`. Só o `kanban-postgres` entra nela, declarado no `compose.prod.yaml`: a opção "Connect to predefined network" não existe na API para um recurso Docker Compose de repositório, e poria todos os serviços na rede compartilhada. O serviço deixou de se chamar `postgres`: na rede `coolify` esse nome já é do banco do próprio Coolify, e o nome do contêiner leva o horário do deploy, então muda a cada republicação. Os passos no Coolify são feitos pela API, com um token de escrita guardado na VPS (`~/.coolify-token`, só o dono lê), que fica lá para mudanças futuras no Coolify. Os labels do Traefik ficam completos na Application, porque labels próprios substituem os gerados: os roteadores que o Coolify gera para os domínios e o `kanban-app-auth` do rate limit, com nome próprio para não colidir com o `kanban-auth` do compose durante a virada. A regeneração automática dos labels fica desligada, senão uma mudança de domínio apagaria o `kanban-app-auth`, e os labels não mudam entre deploys: com labels diferentes, os contêineres velho e novo declaram o mesmo roteador com duas configurações, e o Traefik o recusa durante a troca.
- O CLI do Prisma que roda o `migrate` na imagem vem de `docker/migrator/package.json` e do `bun.lock` dele, instalado com `--frozen-lockfile`, porque roda com a credencial do banco de produção. O build falha se a versão do Prisma ali for diferente da do app: atualizar o Prisma inclui atualizar `docker/migrator`.
- Riscos aceitos: um contêiner parado no meio da migration ignora o SIGTERM (o Node é o PID 1 e ainda não tem handler) e só sai pelo SIGKILL, 30 s depois; uma requisição que ainda roda 5 s depois do SIGTERM é cortada; e a drenagem de 5 s depende do health check do Traefik, que fica nos labels do Coolify, rodar em menos tempo que isso.
- O CI publica só a Application. O recurso do banco é republicado à mão, só quando o compose dele muda: o Coolify recria todos os contêineres do compose a cada deploy, Postgres incluído.
- A virada, com duas janelas curtas avisadas antes: o PR 1 leva a imagem nova, que funciona nos dois modelos; um PR pequeno põe o `kanban-postgres` na rede `coolify`, e o deploy do merge é a janela 1; a Application sobe num subdomínio temporário e é medida; o domínio e o `COOLIFY_APP_UUID` passam para ela; o PR 2 tira o `app` e o `migrate` do compose; o banco é republicado (janela 2).
- Skills: `ci-cd-pipeline-fundamentals`, `github-actions-ci-workflow`, `prisma-schema-and-migrations` (`migrate deploy`).

## Checklist no card (fatia 20)

- As fatias 20 e 21 formam um pacote, como as 15 a 18: os PRs entram na branch `release/slices-20-21`, com o `check` do CI verde e merge por merge commit, e ela vai para a `main` de uma vez no fim, com um único deploy. Antes desse merge, uma auditoria da release inteira contra as skills (`auditing-code-against-skills`), primeiro só leitura, com as correções em PRs pequenos para a release.
- A release entrou na `main` pelo PR #135, depois de cinco rodadas de auditoria e revisão, com as correções nos PRs #114 a #134. Ficaram abertos, para decidir depois, os itens listados no corpo do PR #135.
- Um checklist por card, sem nome: os itens ficam direto no card. Vários checklists nomeados ficam de fora até um card pedir.
- O item tem texto puro de até 200 caracteres, posição e `completedAt`. Concluir um item não conclui o card, e concluir o card não mexe nos itens.
- O `completedAt` do item e o do card nunca ficam antes do `createdAt`: o UPDATE grava `GREATEST(now(), "createdAt")`. O `createdAt` vem do relógio do app, que o Prisma usa ao criar a linha, e o `now()` vem do relógio do banco; sem isso, com os dois em máquinas diferentes, concluir logo depois de criar poderia violar o `CHECK`. A edição de comentário já fazia o mesmo com o `editedAt`.
- Até 50 itens por card, contados sob o lock do card: nenhuma constraint conta linhas, e sem o lock duas requisições juntas passariam do limite.
- O lock do card (`lockCard`) trava a linha só pelo id e confere quadro e workspace numa segunda leitura. Com `JOIN` no `SELECT ... FOR NO KEY UPDATE`, quando outra transação movia o card de coluna e commitava durante a espera, o PostgreSQL reexaminava a linha contra a coluna antiga e não devolvia nada, e a action respondia que o card não existia mais.
- As transações das actions de card, checklist, etiqueta, coluna, quadro e comentário passam por `transact` (`@/server/transaction`), que repete a transação inteira, até três vezes, quando o PostgreSQL a aborta por deadlock (`40P01`) ou conflito de escrita (`40001`). Numa consulta crua o Prisma entrega esses casos como `P2010`, não `P2034`, então o predicado lê o código pelo `cause` do adaptador. As outras features (membros, convites, conta, autenticação) chamam `db.$transaction` direto, por decisão do João: não travam as linhas do quadro, então quase não cruzam com as escritas do quadro.
- O evento de conclusão de item guarda o texto que o próprio `UPDATE` devolveu (`RETURNING text`): editar o texto não pega o lock do card, e o texto lido antes podia estar velho.
- O campo de texto do checklist recebe o foco ao abrir por `focus()` no ref, num `useLayoutEffect`, e não pelo `setFocus` num `useEffect`, como a skill `react-hook-form-state` pede. O `setFocus` foca num `setTimeout`. Quando o botão focado some, o diálogo do base-ui devolve o foco ao popup num `requestAnimationFrame` e o tira do campo, então o foco precisa chegar durante o commit. Decisão do João depois da release.
- Qualquer membro cria, edita, marca, reordena e exclui itens. Criar e editar o texto vão pelo `useActionForm` e aparecem quando a action termina, sem ser otimistas, para o texto não sumir numa falha, como nos comentários. Marcar, reordenar e excluir chamam `runAction` e salvam na hora, de forma otimista e idempotente, como as etiquetas. A posição usa a mesma chave de ordenação dos cards, com `COLLATE "C"` na migration.
- O card no quadro mostra "3/5" quando tem itens, sem coluna de contador: a tabela é pequena, e um contador cobraria em toda escrita. A consulta do quadro, que já é SQL, conta o total e os concluídos numa subconsulta `LATERAL` por card, com `count(*) FILTER (WHERE "completedAt" IS NOT NULL)`.
- Skills: `modeling-entity-relationships` (1:N com cascata, limite entre linhas sob lock), `precomputed-counters` (por que não ter contador), `prisma-schema-and-migrations`, `react-query-optimistic-updates`, `motion-reorder`, `craft`.

```
ChecklistItem (id, cardId, text, position, completedAt?, createdAt)
  @@unique([cardId, position]), card onDelete: Cascade
  CHECK do texto: com algo visível, sem espaço nas pontas, uma linha, até 200 caracteres
  CHECK (completedAt >= createdAt)
```

## Histórico do card (fatia 21)

- O histórico é gravado pelas actions, não por trigger: o banco não sabe quem fez a mudança sem passar o usuário por `set_config` em toda transação, e as escritas do card já passam pelas actions de `boards/server`. Um `recordActivity(tx, actorId, …)` grava o evento na mesma transação da escrita e lê o nome de quem fez a mudança pelo `tx`: o `cache()` do React não vale dentro de uma Server Action, então um `requireUser()` ali faria a consulta em outra conexão, com a transação segurando as travas.
- Entram: card criado, movido de coluna, título alterado, descrição editada (sem o texto), prazo definido ou removido, concluído ou reaberto, responsável trocado, etiqueta adicionada ou removida e item do checklist concluído ou reaberto.
- Remover um membro, ou ele sair do workspace, tira essa pessoa dos cards de que ela era responsável, e cada um desses cards ganha o evento de responsável trocado, na mesma transação, com quem fez a remoção como autor.
- Ficam de fora: reordenar dentro da mesma coluna e os comentários, que já têm a lista deles.
- Uma action idempotente que não muda nada, como reaplicar uma etiqueta que o card já tem, não grava evento.
- Tirar uma etiqueta do card trava o quadro, como pôr a etiqueta e excluí-la do quadro: sem essa trava, tirar e excluir ao mesmo tempo gravavam o evento de remoção duas vezes. O evento só é gravado quando a linha foi de fato apagada.
- O evento guarda um retrato do que mudou (nomes de colunas, etiquetas e pessoas na hora), para o histórico não mudar quando algo é renomeado ou excluído depois. O formato de `data` é uma união discriminada por `type`, validada com Zod em `lib/`.
- O retrato guarda também o nome de quem fez a mudança, então o evento continua com o nome mesmo se a conta deixar de existir e o `actorId` virar nulo. Quem sai do workspace deixa os eventos. Os eventos caem com o card.
- O histórico carrega na primeira vez que a aba "Histórico" abre, fora da consulta do quadro: os 30 mais recentes, e "Ver anteriores" busca mais com cursor pelo id (uuid v7), como os comentários. Ele fica numa aba ao lado dos comentários (decisão das telas, no `DESIGN.md`).
- A aba recarrega depois de cada escrita feita no diálogo que grava evento. As escritas do quadro avisam pelo fim da transição. As que não passam por ela avisam por contadores de escrita concluída: o toggle de item do checklist, salvar a descrição e excluir uma etiqueta do quadro. O contador do toggle sobe também quando a chamada falha, porque a resposta pode se perder depois de o servidor gravar o evento. Comparar valores não serve de sinal: dois toggles seguidos deixam a contagem de concluídos igual, e uma descrição ou etiqueta mudada por outra sessão deixa a cópia local igual depois de um evento gravado. O renomear é a exceção e avisa pelo título: o editor não envia um título igual ao da tela e o servidor não grava evento quando o título é igual ao guardado, então um renomear gravado sempre muda o título. Reordenar ou excluir item não grava evento; excluir um item concluído ainda recarrega uma vez, porque muda a contagem de concluídos do quadro.
- Limitação aceita: o cursor pelo id segue a ordem de inserção (o uuid v7 nasce no `INSERT`), não a de commit. Um evento de uma transação longa pode ganhar um id menor que o de outro evento já commitado e ficar atrás de quem já paginou além dele; ele aparece ao reabrir a aba. As transações do card são curtas, então o caso é raro (decisão do João depois da release).
- As páginas do histórico são mescladas na ordem que o servidor devolveu, e a lacuna entre a página nova e o que já estava carregado é testada por pertencimento, não comparando ids: o cliente não depende da chave do cursor.
- Um 404 das rotas do checklist, do histórico e dos comentários fecha o diálogo como card excluído; um 401 também atualiza a página, e o redirecionamento de login assume.
- Skills: `postgres-triggers` (por que não trigger), `modeling-entity-relationships`, `sql-cursor-pagination`, `prisma-schema-and-migrations`, `craft`.

```
CardActivity (id, cardId, actorId?, type, data Json, createdAt)
  @@index([cardId, id]), @@index([actorId]), card onDelete: Cascade, actor onDelete: SetNull
```

## Anexos no card (fatia 22)

- Os PRs da fatia entram na branch `release/slice-22`, com o `check` do CI verde e merge por merge commit, como nas fatias 20 e 21. Quando a fatia estiver pronta, a release vai para a `main` de uma vez, num PR só e com um único deploy, depois de uma auditoria da release contra as skills (`auditing-code-against-skills`).
- Até 20 anexos de até 10 MB por card: imagens (PNG, JPEG, WebP, GIF), PDF, texto, CSV, Office (docx, xlsx, pptx) e ZIP. Qualquer membro anexa; excluir fica com quem enviou, admin e dono, como os comentários. Telas e textos no `DESIGN.md`.
- O arquivo vai do navegador direto para o bucket por uma URL assinada (`PUT`), nunca pelo Next: as Server Actions aceitam 1 MB de corpo por padrão, e passar 10 MB pelo app ocuparia o servidor durante o envio inteiro.
- Produção usa S3, na pasta `attachments/` do bucket privado dos backups, com Block Public Access e `BucketOwnerEnforced` (decisão de 01/12: um bucket só, e as regras de expiração dos backups ficam presas aos prefixos deles). Quem assina é um usuário IAM só dos anexos, separado do usuário do e-mail e da chave do backup, para a chave que fica no app não alcançar os dumps do banco, com `s3:PutObject`, `s3:GetObject` e `s3:DeleteObject` em `attachments/*` e `s3:ListBucket` no bucket, sem condição de prefixo: a exclusão lista o prefixo de cada card, e só quem tem `s3:ListBucket` recebe 404 (e não 403) num `HeadObject` de chave ausente. A política, a regra de CORS e o que o bucket compartilhado precisa manter estão no [DEPLOY.md](DEPLOY.md#bucket-dos-anexos). O nome do bucket, a região e as credenciais ficam em variáveis de ambiente, fora do repositório.
- Em desenvolvimento, o SeaweedFS entra no `compose.yaml` com o gateway S3, como o Mailpit para o e-mail. Ele confere assinaturas e validade, mas não é o S3: o CORS e as permissões do IAM só se provam no bucket de verdade.
- Um nome com mais de 200 caracteres é encurtado no cliente antes de pedir a URL, cortando o meio e mantendo a extensão, em vez de ser recusado: o sistema de arquivos aceita até 255 bytes.
- O tipo vem da extensão do nome, por uma tabela única de extensão → tipo em `lib/`: o `File.type` do navegador varia (um CSV chega como `application/vnd.ms-excel` no Windows) e não prova nada. Nome, tamanho e tipo são conferidos no cliente, para avisar sem enviar, e de novo na action.
- A chave do objeto é montada pelo servidor: `attachments/<workspaceId>/<cardId>/<uuid>.<ext>`. O nome original fica só na linha do banco, para exibir e baixar, e nunca entra na chave.
- **Envio** (`s3-presigned-upload-url`, `s3-upload-database-consistency`):
  1. A action `requestAttachmentUpload` confere a membership, trava o card e conta os anexos `UPLOADED` mais os `PENDING` dentro do prazo. Abaixo de 20, grava a linha `PENDING` com `pendingUntil` e só depois assina a URL: não existe URL para um objeto que o banco não espera.
  2. A URL vale 60 s e assina `Content-Type`, `Content-Length` e `If-None-Match: *`. Ela cria aquele objeto, com aquele tamanho e tipo, uma vez só. O cliente S3 usa `requestChecksumCalculation: 'WHEN_REQUIRED'`: sem isso, a URL leva o CRC32 de um corpo vazio e o SeaweedFS recusa o envio com `BadDigest`.
  3. O navegador envia com `XMLHttpRequest`, pela barra de progresso, mandando os cabeçalhos que a action devolveu. Cada arquivo pede a URL na sua vez, para nenhuma URL envelhecer na fila. Até 3 arquivos andam ao mesmo tempo, mas só o `PUT` corre em paralelo: o Next despacha uma Server Action de cada vez por cliente, então o pedido e a confirmação entram na fila das outras ações do quadro. Decisão de 30/11: manter as Server Actions; Route Handlers seriam a troca se essa espera pesar. O `XMLHttpRequest` fica em `lib/put-attachment.ts`, como o `lib/card-url.ts`, mesmo fazendo I/O do navegador.
  4. A action `confirmAttachmentUpload` lê o objeto com `HeadObject` e só passa a linha para `UPLOADED` se o tamanho e o tipo forem os registrados e a linha ainda estiver `PENDING` e dentro do prazo, num `UPDATE ... WHERE status = 'PENDING' AND "pendingUntil" > statement_timestamp()`. Uma linha vencida já não conta no limite de 20, então confirmá-la poderia passar do limite. O prazo usa `statement_timestamp()`, não `now()`: a transação pode esperar a trava do card, e `now()` é o instante em que ela começou; o pedido conta e grava o prazo pelo mesmo relógio. Na mesma transação grava o evento "anexou X". A palavra do cliente não basta: quem decide é o objeto no bucket.
  5. Cancelar apaga a linha e o objeto, se ele chegou. Um envio que nunca termina (aba fechada, rede caída) deixa a linha `PENDING`.
- **Limpeza:** o PostgreSQL não tem TTL. A limpeza roda dentro do próprio app, de hora em hora, num timer iniciado pelo `register` de `src/instrumentation.ts`, e só no contêiner que pegar um `pg_try_advisory_xact_lock`, para não rodar em dobro durante o rolling update. A trava é de transação, não de sessão: com o pool do Prisma, o `unlock` de uma trava de sessão pode ir para outra conexão. A transação dura até 50 minutos; uma limpeza mais longa solta a trava antes de acabar e registra `attachment-cleanup-failed` mesmo tendo terminado, e a sobreposição com a próxima é inofensiva, porque o `DELETE ... RETURNING` entrega linhas diferentes a cada uma e apagar um objeto duas vezes não falha (decisão de 30/11: deixar assim). Não pode ser uma tarefa agendada do Coolify: ela roda com `sh` dentro do contêiner, e o runner distroless não tem `sh` (fatia 19). Primeiro um `DELETE ... WHERE status = 'PENDING' AND "pendingUntil" < now() RETURNING key` tira as linhas vencidas, e só então os objetos delas são apagados; como a confirmação exige o prazo, nenhuma linha apagada ainda pode virar `UPLOADED`. O prazo `pendingUntil` é de 1 hora, bem acima dos 60 s da URL e do tempo de enviar 10 MB numa rede lenta. A consulta das vencidas usa um índice parcial em `pendingUntil` `WHERE status = 'PENDING'`, escrito à mão na migration; o `schema.prisma` só declara `@@index([pendingUntil])`, sem o predicado, e o Prisma não recria o índice (decisão de 30/11: deixar assim). A lista e o contador do quadro mostram só `UPLOADED`.
- **Exclusão:** excluir um anexo apaga a linha e grava o evento "excluiu o anexo X" numa transação, e só depois do commit apaga o objeto. Excluir um card, quadro ou workspace apaga as linhas em cascata e, depois do commit, o prefixo do objeto (`attachments/<workspaceId>/<cardId>/` ou `attachments/<workspaceId>/`), por listagem e `DeleteObjects`. Uma falha ao apagar objetos é registrada no log, não desfaz a exclusão no banco e deixa sobras que a limpeza recolhe: a limpeza também lista o prefixo `attachments/` e, para cada objeto com mais de 1 hora, procura a linha pela chave naquele momento e apaga o objeto só se não houver linha. Nunca compara com uma lista de linhas lida antes, que pode já estar velha.
- **Download** (`s3-presigned-download-url`): a rota não confia em regra de chave. Ela lê a linha `UPLOADED`, confere a membership no workspace do card e assina um `GET` só para a chave da linha. A URL vale 60 s e é pedida no clique.
  - Os cabeçalhos da resposta são assinados na URL e substituem os do objeto: `response-content-disposition` com o nome limpo (sem caracteres de controle, a extensão vinda da chave, `filename` ASCII e `filename*` RFC 8187), `response-content-type` vindo da chave e `response-cache-control: private, no-store`.
  - "Baixar" usa `attachment`. Só as imagens abrem `inline`, na miniatura e na aba nova; PDF, texto e Office sempre baixam.
  - As miniaturas vêm com a lista, numa URL `inline` assinada por 15 minutos: com `no-store`, uma URL vencida deixaria a miniatura quebrada numa nova renderização. A lista é buscada de novo a cada vez que o diálogo abre e quando uma miniatura falha ao carregar (`onError`), porque o diálogo pode ficar aberto mais de 15 minutos; no máximo uma recarga a cada 60 s, e uma miniatura que falha de novo nesse intervalo dá lugar ao ícone do tipo.
- **CORS do bucket** (`s3-bucket-cors`): uma regra só, com as origens do ambiente (`localhost:3000` em desenvolvimento e o domínio de produção), o método `PUT` e exatamente os cabeçalhos que a action assina (`content-type`, `if-none-match`). Não precisa de `GET`: `<img>` e links não pedem CORS. Um teste compara os cabeçalhos que a action devolve com os da regra, porque quem assinar um cabeçalho a mais quebra todo envio pelo navegador, enquanto o `curl` continua funcionando.
- O card no quadro mostra o clipe com o número, contado na consulta do quadro numa subconsulta escalar no `SELECT`, como os comentários. Não há coluna de contador.
- Skills: `s3-upload-strategies`, `s3-presigned-upload-url`, `s3-upload-database-consistency` (registro `PENDING`, confirmação e limpeza; aqui uma action com `HeadObject` faz o papel do gatilho de evento do S3), `s3-presigned-download-url`, `s3-bucket-cors`, `prisma-schema-and-migrations`, `modeling-entity-relationships`, `craft`.

```
Attachment (id, cardId, uploaderId?, key, originalName, contentType, size, status, pendingUntil?, createdAt, uploadedAt?)
  @@map("attachments"), id dbgenerated("uuidv7()"), key @unique, @@index([cardId, id]), @@index([pendingUntil]) parcial (WHERE status = 'PENDING', escrito à mão na migration)
  card onDelete: Cascade, uploader onDelete: SetNull
  status: PENDING | UPLOADED; CHECK: PENDING tem pendingUntil e não tem uploadedAt, UPLOADED o contrário
  CHECK (size BETWEEN 1 AND 10485760), CHECK do nome: sem barra nem caractere de controle, até 200 caracteres
```

## Sidebar acima do workspace (fatia 23)

- Problema medido em 02/12: trocar de workspace desmontava a sidebar inteira, porque ela vivia em `w/[slug]/layout.tsx` e o Next cria uma instância nova desse layout quando o `[slug]` muda. Na primeira visita a um workspace, a sidebar toda virava skeleton por cerca de 0,6 s. Trocar de board não desmonta nada: em produção, a resposta da navegação traz só a página; em `next dev`, o layout é renderizado de novo a cada navegação, mas o navegador reaproveita a sidebar.
- A moldura da sidebar vai para `src/app/(app)/w/layout.tsx`: o painel, a barra recolhida, a barra do mobile, o logo, o botão de recolher, o seletor de workspaces, os links de Membros e Configurações e o menu da conta. Ela busca o usuário e o `getMyWorkspaces`, que já traz o papel em cada workspace.
- O workspace atual vem da URL (`useParams`), não de um store. As permissões (`canManageBoards`, `canConfigure`) saem do papel que veio na lista.
- Só a lista de boards é por workspace, na rota paralela `@boards/[slug]`: um layout que busca os boards, com o skeleton só das linhas da lista, e uma página que devolve `null` para cada página de `w/[slug]` (a raiz, `b/[boardId]`, `settings` e `settings/members`), para o layout do slot continuar o mesmo entre as páginas do workspace. A lista é renderizada uma vez e mostrada no lugar da vez: no painel, no popover da barra recolhida ou no drawer do mobile.
- Por que páginas espelhadas e não um catch-all: o `[[...rest]]` opcional conflita com `/w/[slug]` no casamento estrito do Next 16.4; o `[...rest]` com um `default.tsx` nas páginas fazia o `next dev` acusar `use()` chamado de forma condicional no `InnerLayoutRouter` ao trocar de board; e só um `default.tsx` no slot deixava a lista vazia ao carregar a página direto. O slot não tem `default.tsx` de propósito: uma página nova em `w/[slug]` sem o espelho em `@boards` quebra a compilação ("is missing a matching page or default.tsx in @boards"), em vez de esconder a lista em silêncio.
- A lista de boards não chama `notFound()`: quem não é membro não vê lista, e a página dá o 404, como hoje.
- A checagem de membership "no layout" passa a ser o filtro pelos workspaces do próprio usuário: o layout de `/w` e o do slot só leem o `getMyWorkspaces`, então não mostram nada de um workspace de que a pessoa não é membro. O layout de `/w` não é renderizado de novo quando o `[slug]` muda, então não chama `requireMembership`; cada página e cada Server Action continuam chamando (decisão de 02/12, achado S23-4).
- A lista de workspaces do seletor só é buscada de novo ao carregar a página ou depois das actions que já fazem `revalidatePath("/", "layout")` (criar, renomear, sair, excluir, aceitar convite). Se outra pessoa adicionar você a um workspace, ele aparece no seletor quando a página recarregar (decisão de 02/12).
- Efeitos aceitos na revisão de 02/12:
  - Com a lista de workspaces velha (entrou num workspace em outra aba), a sidebar não aparece nesse workspace até a página recarregar, consequência da decisão acima (achado S23-1).
  - O ícone de novo quadro aparece mesmo quando a lista de boards falhou ao carregar; a action reconfere tudo (S23-2).
  - Uma falha ao carregar a moldura da sidebar cai no `src/app/error.tsx`, porque o `w/error.tsx` fica dentro do layout de `/w`, como manda a regra de erros do CLAUDE.md (S23-3).
  - Na barra recolhida, o botão Quadros fica marcado em qualquer `/b/...`, inclusive num quadro que não existe (S23-5).
- Sem passar pelo `craft`: o visual não muda, só o que pisca na primeira visita a um workspace.
- Skills: `nextjs-layouts-and-templates`, `nextjs-rendering-model`, `react-state-tools`, `nextjs-app-router-routing`, `nextjs-component-composition`, `nextjs-loading-and-streaming`, `react-context`.

## Excluir a conta e transferir posse (fatia 24)

Decisões de 04/12. A exclusão da conta esbarrava em ser o único OWNER (fatia 16), então a fatia traz junto a transferência de posse, que ainda não existe.

### Transferir posse

- O OWNER passa a posse para qualquer membro atual, de qualquer papel. Numa transação só, sob a trava do workspace, o OWNER vira ADMIN e o outro vira OWNER, nessa ordem: o índice parcial `memberships_single_owner_key` não aceita dois OWNER nem por um instante.
- Regra nova `transferOwnership` em `permissions.ts`: só o OWNER, e nunca para si mesmo. A action relê o papel de quem transfere com `recheckActor` e relê o alvo dentro da transação. Se o alvo saiu no meio do caminho, nada muda e a action devolve o `MEMBER_CHANGED`, como o `removeMembership`.
- Entrada: "Transferir posse" no menu da linha do membro, visível só para o OWNER, com o nome do workspace digitado para confirmar, como em excluir o workspace.
- O nome digitado é comparado com o nome lido antes da trava, como em excluir o workspace: se alguém renomear o workspace nesse instante, o nome antigo ainda passa. Ficou assim (revisão de 04/12).
- Os convites que o antigo OWNER mandou continuam valendo, porque convite só leva ADMIN ou MEMBER, e um ADMIN pode mandar esses dois.
- Sem e-mail para o novo dono nesta fatia: ele vê o papel novo na página de membros.

### Excluir a conta

- A exclusão é imediata e definitiva. Fica num quarto bloco da página `/account` e abre um diálogo que lista o que vai acontecer em cada workspace e pede a senha atual. A senha passa pelo `checkAccountPassword`, com a trava que já existe: 5 erros seguidos travam por 15 minutos.
- O que acontece com cada workspace da pessoa:
  - **Único OWNER de um workspace com outros membros:** bloqueia a exclusão. O diálogo lista esses workspaces com o link de cada um, e a pessoa transfere a posse ou exclui o workspace antes.
  - **Único membro:** o workspace é excluído junto com a conta e aparece listado no diálogo. Os anexos saem do bucket depois do commit, pelo prefixo do workspace, como em excluir o workspace.
  - **Workspace de outra pessoa:** a pessoa sai pelo `removeMembership`. Os cards ficam sem responsável, com o evento no histórico, e os convites que ela mandou são apagados.
- O que a pessoa escreveu fica no workspace: comentários, anexos e eventos do histórico. As chaves para `users` já são `SET NULL` nesses casos. O autor de comentário sem conta passa de "Ex-membro" para "Conta removida", o mesmo texto dos anexos; o nome gravado no histórico (`actorName`) continua.
- As linhas que só existem para a conta saem em cascata com `users`: `EmailCode`, as memberships e os convites.
- **Transação**, em uma só, com as travas nesta ordem:
  1. Lê as memberships da pessoa, sem trava.
  2. Trava as linhas desses workspaces num único `SELECT ... ORDER BY id FOR NO KEY UPDATE`, a mesma trava do `recheckActor`, em ordem de id para duas transações nunca se cruzarem.
  3. Trava a linha da pessoa em `users` com `FOR UPDATE`. A partir daí, nenhuma membership nova e nenhuma atribuição de card consegue apontar para ela: a chave estrangeira espera essa trava.
  4. Relê as memberships com o papel e o número de membros de cada workspace e refaz a conta. O formulário manda, junto com a senha, os ids dos workspaces a excluir que o diálogo mostrou. Algo mudou se:
     - aparece uma membership fora dos workspaces travados no passo 2;
     - algum workspace bloqueia;
     - os workspaces a excluir não são os que vieram no formulário.

     Nesses casos a action não exclui nada e devolve "Algo mudou nos seus workspaces. Revise a lista e confirme de novo." com a lista nova.

  5. Chama `removeMembership` em cada workspace de outra pessoa, exclui os workspaces em que ela é o único membro e, por último, a linha em `users`.
- Os workspaces vêm antes da linha da pessoa porque as outras actions também travam primeiro o workspace e só tocam a pessoa pela chave estrangeira.
- Mesmo assim, uma atribuição concorrente fecha um ciclo:
  - o `setCardAssigneeAction` trava a membership do responsável com `FOR KEY SHARE` e, ao gravar o card, a chave estrangeira espera o `FOR UPDATE` da linha em `users`;
  - o `removeMembership` espera aquela membership para apagá-la.
- O PR da exclusão reproduz esse ciclo com duas sessões. A transação roda pelo `transact` (`src/server/transaction.ts`), que já refaz tudo em caso de deadlock (`40P01`) ou conflito (`P2034`), no máximo 3 vezes.
- Medido em 04/12: com a atribuição concorrente, o PostgreSQL acusou o deadlock nesse ciclo e abortou a outra sessão; a exclusão terminou certa. A transação usa o prazo padrão de 5 s do Prisma, e uma conta em centenas de workspaces pode passar dele e falhar sem apagar nada. Ficou assim (revisão de 04/12).
- **Depois do commit:**
  - Os anexos dos workspaces excluídos saem do bucket com `after`.
  - Um e-mail de confirmação vai para o endereço que a conta tinha, também com `after`.
  - O cookie da sessão é apagado, e o cliente sai com `window.location.replace` para `/sign-in?conta=excluida`, e a página lê o parâmetro e mostra o aviso "Sua conta foi excluída.", como no sign-out, para não deixar na aba nada renderizado para a conta.
  - As outras sessões caem no próximo pedido, porque o `getCurrentUser` não acha mais a linha.
  - O e-mail fica livre na hora para um cadastro novo.
- Efeitos aceitos na auditoria da release, em 04/12:
  - Trocar a senha ou o e-mail numa aba enquanto a conta é excluída em outra mostra "Senha atual incorreta.": a conta que sumiu cai no mesmo caminho da senha errada.
  - Outras escritas da própria pessoa, em outra aba e na janela da exclusão (histórico, card, anexo, aceitar convite), ainda podem falhar com erro inesperado. Nada se corrompe.
  - Depois de transferir a posse, o foco fica onde fica ao remover um membro.
  - Se a resposta da exclusão se perde na rede depois do commit, a aba fica com o diálogo, como em qualquer action que perde a resposta.
  - O formulário aceita no máximo 1000 workspaces a excluir. Quem é o único membro de mais de 1000 recebe o erro genérico e não exclui a conta, como a conta que estoura o prazo de 5 s.
- A lista de workspaces do diálogo é uma região nomeada que recebe foco só enquanto rola, pela regra `scrollable-region-focusable` do axe. Para isso o `.oxlintrc.json` desliga `jsx-a11y/no-noninteractive-tabindex` e `jsx-a11y/prefer-tag-over-role` só no `scroll-region.tsx`.
- **Ordem dos PRs na `release/slice-24`:**
  1. Este plano.
  2. Transferir posse: regra e action.
  3. Excluir a conta: consulta do que vai acontecer, action e transação, e e-mail.
  4. As telas, depois do `craft` e da aprovação do João.
  5. A auditoria da release contra as skills.
  6. A release vai para a `main`.
- Skills: `tenant-role-authorization` (nunca deixar o workspace sem OWNER, reler o papel sob a trava), `postgres-locking-and-isolation` (ordem das travas, deadlock e nova tentativa), `prisma-transactions` (tudo pelo `tx`, bucket e e-mail depois do commit), `postgres-constraints-and-keys` (as ações `on delete` das chaves para `users`), `nextjs-auth-cookies` (apagar o cookie e sair com um documento novo), `mattpocock-skills:grilling`, `craft`.

## Busca no quadro (fatia 25)

Decisões de 05/12. Os filtros da fatia 7 acham cards por etiqueta, responsável e prazo, mas não pelo que está escrito neles.

- Um campo "Buscar cards" na barra do quadro, ao lado do "Filtrar", que procura no título e na descrição dos cards do quadro aberto.
- A comparação ignora maiúsculas e acentos ("reuniao" acha "Reunião"). O texto é quebrado em palavras, e o card precisa ter todas, em qualquer ordem, no título ou na descrição. O campo aceita até 100 caracteres.
- O texto fica em `useState`, não na URL: a busca é passageira e não precisa sobreviver a um recarregamento nem ir num link. A regra do CLAUDE.md para buscas que só filtram o que já está na tela cobre os títulos; as descrições somam uma leitura ao servidor, que não muda onde o texto mora. Recarregar a página limpa a busca; `Esc` limpa o campo.
- **Títulos no cliente:** o quadro já carrega o título de cada card, então os cards cujo título tem todas as palavras aparecem a cada tecla, sem esperar o servidor. A regra fica em `board-filter.ts`, com testes. O cliente tira só os acentos que se separam da letra; o `unaccent` do banco também troca letras como ł, ø, ß e æ ("Łódź" vira "lodz"). Fica essa diferença (decisão de 05/12): com 2 caracteres ou mais, a resposta do servidor traz esses cards; com 1 caractere, eles não aparecem pelo título.
- **Descrições no servidor:** o quadro não carrega as descrições, que têm até 5.000 caracteres cada, e toda action que revalida o quadro mandaria todas de novo. Um `GET /api/workspaces/[workspaceId]/boards/[boardId]/search?q=` devolve só os ids dos cards do quadro que têm todas as palavras no título ou na descrição.
  - Segue as rotas de descrição, comentários e histórico: `getCurrentUser`, `loadActorFor`, 401 sem sessão, 404 sem acesso ou quadro inexistente e `Cache-Control: private, no-store`. O texto passa por um schema Zod (de 2 a 100 caracteres depois do `trim`).
  - Route Handler, não Server Action: é uma leitura, e as actions chamadas do cliente vão uma de cada vez.
  - A consulta é um `$queryRaw` com cada palavra como parâmetro ligado, comparada por `LIKE` sobre `unaccent(lower(...))` do título e da descrição. Desde 09/12 a palavra vai como foi digitada: o Postgres a normaliza com o mesmo `unaccent(lower(...))` do texto e só então escapa `%`, `_` e `!` para o `ESCAPE '!'` (`textContainsWord`, em `features/boards/server/search-sql.ts`). Antes, o JS tirava os acentos e escapava: o `unaccent` ainda trocava `＿` e `％` por curingas, e palavras como "Мой" nunca casavam com o texto (achados S29-06 e S29-07). A migration cria a extensão `unaccent`, que vem na imagem `postgres:18`. Ela é "trusted", mas ainda exige o privilégio `CREATE` no banco: o PR da rota confere que o usuário das migrations em produção o tem, antes do deploy.
  - Sem índice novo (decisão de 05/12): a consulta separa primeiro os cards do quadro numa CTE `MATERIALIZED`, normaliza o texto de cada um uma vez e só então compara as palavras. Desde a fatia 29, a CTE lê o `searchText` já gravado. O tempo depende só do tamanho do quadro.
  - Medido em 05/12, num quadro com 2.000 cards de cerca de 2.500 caracteres e outros 18.000 cards fora dele, com as palavras como parâmetros: de 51 a 62 ms para palavras raras, comuns ou curtas.
  - A consulta sem a CTE levava 470 ms: o Postgres não estima o `unaccent(...) LIKE` e varria a tabela inteira antes de filtrar pelo quadro.
  - Um índice GIN trigram (`pg_trgm`, com função `IMMUTABLE` sobre o `unaccent`) dava de 3 a 23 ms para palavras raras. Com uma palavra comum, porém, devolvia cards de todos os quadros e passava de 500 ms, mesmo composto com a coluna (`btree_gin`). Uma coluna normalizada gravada varria a tabela toda (cerca de 40 ms) e ficaria fora do schema do Prisma. Ficou sem índice; se algum quadro pesar, o índice entra numa migration própria.
- **No cliente:**
  - A busca no servidor sai 300 ms depois da última tecla e só com 2 caracteres ou mais. Com 1 caractere a busca é só pelos títulos, e o campo não mostra que procura nas descrições.
  - O cleanup do efeito cancela a anterior com `AbortController`, e uma resposta de um texto que já mudou é descartada.
  - O quadro mostra a união dos títulos que batem no cliente com os ids que vieram do servidor.
  - Enquanto o servidor não responde, os títulos já aparecem e o campo mostra que ainda procura nas descrições.
  - Se a busca falhar, os títulos ficam e aparece "Não deu para buscar nas descrições." com "Tentar de novo".
  - Um 401 ou 404 da busca relê a página com `router.refresh()`, que leva ao login ou ao "não encontrado" do quadro.
- Busca e filtros se somam por "e", e valem as regras de filtro ativo da fatia 7:
  - o arraste fica desligado e o "Mover para" só troca de coluna;
  - a coluna mostra "3 de 12";
  - um card que deixa de bater segue visível até a busca ou os filtros mudarem.

  A chave do snapshot dos cards visíveis passa a incluir o texto buscado, mas não a resposta do servidor: os ids que chegam são somados ao snapshot atual. Assim a resposta, ou o "Tentar de novo", não esconde um card criado com a busca ativa (`reveal`) nem um que deixou de bater. Se os filtros mudam com a mesma busca, o snapshot novo já entra com os ids recebidos, para os cards achados pela descrição não sumirem.

- Um card criado ou renomeado depois da resposta entra ou sai pelo título na hora; uma descrição editada depois só conta na próxima busca.
- O `craft` desenha o campo no desktop e no celular e o quadro sem resultado, nos dois temas, antes de qualquer tela.
- **Ordem dos PRs na `release/slice-25`:**
  1. Este plano.
  2. A rota de busca e a migration do `unaccent`, com o `EXPLAIN` no PR.
  3. A busca nos títulos em `board-filter.ts`, com testes.
  4. As telas, depois do `craft` e da aprovação do João.
  5. A auditoria da release contra as skills.
  6. A release vai para a `main`.
- Skills: `nextjs-server-actions` (leitura do cliente vai por Route Handler), `nextjs-route-handlers` (rota em `app/api`, resposta sem cache), `prisma-raw-sql` (parâmetros ligados, sem texto colado na consulta), `postgres-indexes-and-explain` (medir antes de criar índice), `react-effects` (atraso, cancelamento e resposta fora de ordem no cleanup), `craft`.

## Notificações (fatia 26)

Decisões de 06/12. Hoje ninguém fica sabendo que virou responsável de um card ou que chegou comentário nele sem abrir o quadro.

- **Só no app:** um sino com o número de não lidas e a lista. Sem e-mail nesta fatia. O sino mostra as notificações de todos os workspaces da pessoa, com o workspace e o quadro em cada item. Clicar num item abre o card (`/w/<slug>/b/<boardId>?card=<cardId>`) e marca o item como lido. "Marcar todas como lidas" limpa o contador.
- **Quem recebe:** o responsável pelo card, nunca quem fez a mudança. Se o card não tem responsável, ninguém recebe.
- **O que gera notificação:**
  - virei responsável (quem me pôs, o card);
  - comentário de outra pessoa num card de que sou responsável;
  - outra pessoa moveu meu card de coluna (as mesmas mudanças que o histórico grava: reordenar na mesma coluna fica de fora), concluiu ou reabriu, ou mudou o prazo;
  - um card meu não concluído vence amanhã, e de novo no dia do prazo.
- **Ficam de fora:** título, descrição, etiquetas, checklist e anexos, para o sino não virar ruído. Também quem deixa de ser responsável: a pessoa que sai não recebe aviso. Tirar um membro do workspace tira essa pessoa dos cards sem gerar notificação.
- **Gravação:** um `notify(tx, …)` em `features/notifications/server` grava a notificação na mesma transação da escrita, como o `recordActivity`, e lê o nome de quem fez a mudança pelo `tx`. Entra em `setCardAssigneeAction`, `moveCardAction`, `setCardDueAction` e `setCardCompletionAction`; as três últimas passam a ler também o `assigneeId` do card na leitura que já fazem dentro da transação. O comentário e a notificação dele passam a ser gravados numa transação só. Uma action idempotente que não muda nada não notifica, como não grava evento.
- **Retrato:** a notificação guarda o nome de quem fez a mudança e o que mudou (colunas de e para, prazo de e para, concluído ou reaberto), numa união discriminada por `type` validada com Zod em `lib/`, como o histórico. O título do card, o quadro e o workspace vêm da consulta, para o link seguir certo depois de renomear. As notificações caem com o card e com a conta de quem recebe; a conta de quem fez a mudança vira `actorId` nulo e o nome fica.
- **Saiu do workspace:** o `removeMembership` (remover, sair e excluir a conta) apaga, na mesma transação, as notificações dessa pessoa sobre cards daquele workspace. A lista e o contador leem só cards de workspaces de que a pessoa é membro, como segunda barreira, para o número no sino bater com a lista.
- **Avisos de prazo, gerados na leitura (sem cron):** o app não tem agendador, e "hoje" depende do fuso de quem vê, que o servidor não guarda (fatia 17). A consulta do contador manda o `today` do navegador (o `localDay` do `useToday`), e o servidor cria, antes de contar, os avisos que faltam dos cards dessa pessoa:
  - "vence amanhã" quando `dueOn` é amanhã;
  - "vence hoje" quando `dueOn` é hoje ou já passou, até 7 dias atrás. Prazo vencido há mais tempo não gera aviso, para o primeiro sino depois do deploy não trazer de uma vez todos os atrasados antigos. Se o aviso nasce depois da data, o retrato marca e o item diz "venceu em 12 nov".
  - Um `createMany` com `skipDuplicates` sobre a chave única `(recipientId, cardId, type, dueOn)` faz cada aviso sair uma vez só por data de prazo, mesmo com duas abas consultando juntas. Mudar o prazo gera os avisos da data nova. As outras notificações têm `dueOn` nulo, e no Postgres um nulo nunca colide com outro numa chave única, então elas podem se repetir à vontade.
  - O `today` passa por um schema Zod: uma data válida a no máximo um dia da data UTC do servidor (os fusos vão de −12 a +14). Fora disso a rota devolve 400.
  - Limitação aceita: quem não abre o app não recebe aviso, mas o canal é só o app.
  - Concluir o card, trocar o responsável ou mudar o prazo marca como lidos os avisos de prazo não lidos daquele card, na mesma transação (decisão de 06/12). Eles continuam na lista.
- **Entrega por polling:** o contador é consultado a cada 60 s, só com a aba visível, e de novo ao voltar para a aba e ao abrir a lista. Um tempo real (SSE, WebSocket) traria reconexão e proxy no Coolify para ganhar menos de um minuto (skill `choosing-realtime-transport`). Um provider no layout de `(app)` faz o polling uma vez, mesmo com o sino em mais de um lugar da tela.
- **Rotas e actions:**
  - `GET /api/notifications/unread-count?today=` gera os avisos de prazo e devolve `{ unreadCount }`.
  - `GET /api/notifications?before=` devolve as 30 mais recentes e "Ver anteriores" busca mais com cursor pelo id (uuid v7), como os comentários.
  - Seguem as rotas do histórico: `getCurrentUser`, 401 sem sessão e `Cache-Control: private, no-store`. Um 401 para o polling e relê a página com `router.refresh()`.
  - Marcar uma como lida e marcar todas são Server Actions chamadas por `runAction`, idempotentes, que só tocam as notificações de quem chama.
- **Índices:** `(recipientId, id)` serve a lista pelo cursor. O contador de não lidas usa um índice parcial em `recipientId` com `WHERE "readAt" IS NULL`: medido com `EXPLAIN` sobre 60 mil notificações lidas e 12 não lidas, sem ele o contador lia 11.872 páginas (4,9 ms); com ele, 28 páginas (0,06 ms). O schema declara o índice como `@@index([recipientId])` e a migration acrescenta o `WHERE`, como o `attachments_pendingUntil_idx`.
- **Fica para depois:** e-mail, preferências para desligar tipos, agrupar várias mudanças seguidas no mesmo card e apagar notificações antigas.
- **Decisões das revisões e da auditoria (06/12), aceitas como estão:**
  - Ao abrir, a lista espera a contagem, para os avisos de prazo do dia já entrarem nela; uma contagem lenta segura o esqueleto um pouco mais.
  - A espera pelas marcações em andamento desiste depois de 5 s. Se uma marcação travar mais que isso, a lista pode abrir com o item ainda não lido e o sino já descontado, até o próximo poll corrigir.
  - Clicar num item que outra aba já marcou como lido tira mais um do sino, que fica abaixo do real até o próximo poll ou foco.
  - Depois de um 401 o polling para, e volta ao entrar de novo: o `router.refresh()` leva a `/sign-in`, e o login recarrega o documento e recria o provider. Não foi visto no navegador, porque um gerenciador de senhas travou a aba em `/sign-in`.
  - O `GET` da contagem cria os avisos de prazo de quem chama, mesmo a skill `nextjs-protecting-route-handlers` pedindo que um `GET` não mude nada. Um link de outro site só consegue criar os avisos do próprio usuário, até um dia antes.
  - As duas rotas repetem o 401 e o `no-store` da rota do histórico em vez de ganhar um wrapper de autenticação, pela regra de não criar camadas sem necessidade.
  - O `notify` lê o nome de quem fez a mudança pelo `tx`, mesmo que o `recordActivity` já tenha lido na mesma action.
  - O sino do `AppHeader` tem 36px no celular; os 44px valem para a faixa do celular.
- As telas passam pelo `craft`: o sino (no topo do mobile, no cabeçalho da sidebar e no `AppHeader` do início e da conta), a lista com e sem itens, lida e não lida, cada tipo de notificação, o carregamento e a falha, nos dois temas.
- **Ordem dos PRs na `release/slice-26`:**
  1. Este plano.
  2. O schema, a migration e o `notify` nas actions de responsável, mover, prazo, conclusão e comentário, com a limpeza no `removeMembership`.
  3. As rotas do contador (com os avisos de prazo) e da lista e as actions de marcar como lida. A regra de quais avisos de prazo faltam fica em `lib/`, com testes.
  4. As telas, depois do `craft` e da aprovação do João.
  5. A auditoria da release contra as skills.
  6. A release vai para a `main`.
- Skills: `choosing-realtime-transport` (polling basta para "até 1 minuto"), `modeling-entity-relationships` (notificação de um destinatário, ligada ao card), `postgres-constraints-and-keys` (chave única com `dueOn` nulo nas outras), `prisma-write-queries` (`createMany` com `skipDuplicates`), `defining-access-patterns` e `sql-cursor-pagination` (lista e contador), `nextjs-route-handlers` (leituras do cliente), `react-effects` (polling com cleanup e aba visível), `craft`.

```
Notification (id, recipientId, cardId, actorId?, type, data Json, dueOn? Date, readAt?, createdAt)
  @@unique([recipientId, cardId, type, dueOn]), @@index([recipientId, id]), @@index([cardId]), @@index([actorId])
  recipient onDelete: Cascade, card onDelete: Cascade, actor onDelete: SetNull
NotificationType: ASSIGNED, COMMENTED, CARD_MOVED, DUE_CHANGED, COMPLETION_CHANGED, DUE_TOMORROW, DUE_TODAY
```

## Limpeza de antigos (fatia 27)

Decisões de 07/12. As notificações não somem nunca, e um convite vencido fica na lista de pendentes até alguém convidar de novo naquele workspace (fatias 15 e 26, "fica para depois").

- **Na leitura, sem job (decisão do João):** o app já tem um timer de hora em hora, o da limpeza de anexos em `src/instrumentation.ts`, com trava consultiva. A limpeza desta fatia não usa ele: cada leitura apaga o que venceu de quem lê, como os avisos de prazo nascem na leitura. Limitação aceita: dados de quem nunca mais volta ficam na tabela.
- **Notificações:** a lida some 30 dias depois de criada, e a não lida, 90 dias depois, para o sino não ficar em "9+" por avisos velhos. As duas idades contam do `createdAt`.
  - O corte roda no `countUnreadNotifications`, antes da transação dos avisos de prazo e da contagem, só sobre as notificações de quem consulta. Assim o número do sino e a lista concordam.
  - O `DELETE` roda numa transação só dele, antes da dos avisos: junto com eles, travava um aviso de prazo velho e depois esperava o `FOR SHARE` do card, enquanto uma action de card segurava o card e marcava o mesmo aviso como lido. Era deadlock (reproduzido com `psql`). Ele passa pelo `transact` para ser refeito num deadlock com uma action que marca como lidos dois avisos velhos do mesmo card em outra ordem (também reproduzido).
  - Um aviso de prazo apagado não volta: o "vence amanhã" nasce um dia antes do prazo, e os outros no dia do prazo ou depois, então todo aviso com 30 dias tem o prazo vencido há pelo menos 29, fora da janela de 7 dias que cria avisos.
  - O contador roda a cada 60 s por pessoa, então o `DELETE` também. Medido com `EXPLAIN`, sem índice novo: com 2160 notificações por pessoa ele usa o índice que começa por `recipientId` e lê 5167 páginas em 2,2 ms; um `(recipientId, createdAt)` leria 1450 em 0,76 ms, ganho que não paga a escrita a mais em toda notificação, já que o próprio corte limita as linhas por pessoa.
- **Convites:** um convite vencido some 30 dias depois de vencer, a regra que já existe (`EXPIRED_INVITE_RETENTION_MS` e `expiredInviteCutoff`). Até lá a lista mostra "Venceu em 20/11" para reenviar.
  - O corte passa a rodar também no `getPendingInvites`, antes de ler a lista do workspace, além de no `inviteMember`. Ele passa pelo `transact`, para ser refeito num deadlock com o corte do `inviteMember`.
  - Exceção à regra do `recheckActor` (decisão do João): a lista só roda para quem pode convidar, mas o corte não relê o papel nem trava o workspace. Ele só apaga o que venceu há mais de 30 dias, e o resultado é o mesmo seja quem for que o dispare.
  - Conflito com a skill `nextjs-server-data-fetching`, que pede leitura sem efeito colateral num Server Component: com `cacheComponents` a parte sem cache pode renderizar duas vezes. Fica assim pela decisão de limpar na leitura: o `DELETE` é idempotente, e a segunda passada não apaga nada a mais.
  - Aceitar um convite apagado mostra o mesmo "Este convite não vale mais" de um vencido.
- **Deadlock raro aceito (decisão do João, auditoria da release):** os dois cortes apagam várias linhas que o "Marcar todas como lidas" e o `removeMembership` também travam, talvez em outra ordem. Só o lado do corte passa pelo `transact` e é refeito. Se o Postgres abortar a action, ela falha uma vez e mostra o erro no lugar. Não foi confirmado com `psql`: as linhas velhas somem no primeiro corte, e os dois comandos levam milissegundos.
- **A tela não muda:** a fatia não passa pelo `craft`.
- **Fica para depois:** os registros do limite de 20 envios por dia (`invite_sends`) continuam sendo apagados só no próximo envio de quem convidou, no máximo 20 por pessoa; histórico e comentários de cards não têm prazo.
- **Ordem dos PRs na `release/slice-27`:**
  1. Este plano.
  2. O corte das notificações no `countUnreadNotifications`, com a medição do índice.
  3. O corte dos convites no `getPendingInvites`.
  4. A auditoria da release contra as skills.
  5. A release vai para a `main`.
- Skills: `postgres-indexes-and-explain` (medir o `DELETE` do contador antes de criar índice), `prisma-write-queries` (`deleteMany` com o corte sempre definido, porque um filtro `undefined` apaga tudo), `postgres-locking-and-isolation` (cada corte é um comando só, e marcar como lida uma notificação já apagada só altera zero linhas), `nextjs-server-data-fetching` (o conflito acima).

## Desligar tipos de notificação (fatia 28)

Decisões de 08/12. Hoje toda notificação da fatia 26 chega, sem como desligar (fatia 26, "fica para depois").

- **Por pessoa, não por workspace (decisão do João):** uma lista só, que vale para todos os workspaces, como o sino, que já junta todos.
- **Quatro grupos (decisão do João):**
  - "Virei responsável": `ASSIGNED`;
  - "Comentários": `COMMENTED`;
  - "Mudanças no card": `CARD_MOVED`, `DUE_CHANGED` e `COMPLETION_CHANGED`;
  - "Avisos de prazo": `DUE_TOMORROW` e `DUE_TODAY`.
  - O mapa de tipo para grupo fica em `lib/`, num `Record<NotificationType, NotificationTopic>`, para o TypeScript recusar um tipo novo sem grupo.
- **Tudo ligado por padrão:** a tabela guarda só os grupos desligados. Conta nova não precisa de linha, e um grupo criado no futuro nasce ligado para todo mundo.
- **Ao desligar, só as novas param (decisão do João):** as que já estão no sino continuam na lista e no contador, e somem pela limpeza da fatia 27.
  - O `notify` lê pelo `tx` se quem recebe desligou o grupo daquele tipo, e nesse caso não grava nada.
  - O `createDueReminders` não cria avisos de prazo para quem desligou "Avisos de prazo". Religar volta a criar, no poll seguinte, os avisos que faltam dentro da janela de 7 dias, como no primeiro sino depois do deploy da fatia 26.
  - Corrida aceita (decisão do João): o `notify` lê a preferência sem travar a linha. Se a pessoa desliga o grupo enquanto uma action de outra pessoa está entre essa leitura e o commit, essa uma notificação ainda chega. Travar a preferência em toda action de card não paga uma notificação a mais durante o clique.
- **Tela (decisão do João):** um bloco "Notificações" na página da conta, depois do e-mail, com um switch por grupo, e um link para ele no topo da lista do sino (`/account#notificacoes`).
  - As seções da conta chegam por streaming, dentro de um `<Suspense>`. O `id="notificacoes"` fica num elemento que já vem no primeiro HTML, fora de qualquer `Suspense`, para o navegador achar o alvo do hash ao abrir a página. O PR das telas confere no navegador que o link do sino rola até o bloco.
  - O subtítulo da página passa a citar as notificações.
  - Cada switch chama uma Server Action por `runAction` (ação de um clique). Ela lê a sessão com `requireUser` (sem sessão, vai para `/sign-in`, como as outras actions de notificação), valida o grupo com um `z.enum` dos quatro, é idempotente e só toca as linhas de quem chama: desligar grava a linha com `createMany` e `skipDuplicates`, ligar apaga com `deleteMany`. Uma falha mostra o erro no lugar e o switch volta ao estado salvo.
  - Caso aceito (decisão do João): se a conta for excluída em outra aba entre o `requireUser` e a gravação, desligar um grupo cai no `error.tsx` por chave estrangeira em vez de ir para `/sign-in`. Nenhuma outra action trata a conta excluída no meio do clique, e a sessão já terminou.
  - Duas abas mudando o mesmo grupo ficam com a última escrita.
- As telas passam pelo `craft`: o bloco com tudo ligado e com grupos desligados, salvando, a falha, o carregamento e o link no sino, nos dois temas.
- **Ordem dos PRs na `release/slice-28`:**
  1. Este plano.
  2. O schema, a migration, o mapa de grupos, o filtro no `notify` e no `createDueReminders` e a action de ligar e desligar.
  3. As telas, depois do `craft` e da aprovação do João.
  4. A auditoria da release contra as skills.
  5. A release vai para a `main`.
- Skills: `designing-data-models` (guardar só o que foi desligado, uma linha por grupo, em vez de uma lista numa coluna do usuário), `prisma-schema-and-migrations` (enum novo e chave composta), `postgres-constraints-and-keys` (chave primária `(userId, topic)` e cascade com a conta), `nextjs-server-actions-in-client-components` (switch de um clique que chama a action), `craft`.

```
NotificationTopic: ASSIGNED, COMMENTS, CARD_CHANGES, DUE_REMINDERS
NotificationMute (userId, topic)
  @@id([userId, topic]), user onDelete: Cascade
```

## Busca entre quadros (fatia 29)

Decisões de 09/12. A busca da fatia 25 acha cards só no quadro aberto; para achar um card sem saber onde ele está, é preciso abrir quadro por quadro.

- **Em todos os workspaces (decisão do João):** uma página `/search`, fora dos workspaces, como a `/account`, que acha cards em todo quadro de todo workspace em que a pessoa é membro, com qualquer papel.
- **Título e descrição (decisão do João):** a mesma regra da fatia 25. A comparação ignora maiúsculas e acentos (`unaccent(lower(...))`), o texto é quebrado em palavras e o card precisa ter todas, de 2 a 100 caracteres. O schema de `features/boards/lib/board-search.ts` e o `textContainsWord` de `features/boards/server/search-sql.ts` são reaproveitados, sem cópia. As palavras vão para o banco como foram digitadas (`serverSearchWords`), e o Postgres as normaliza como a coluna.
- **Texto na URL (decisão do João):** `/search?q=`. Recarregar, voltar e mandar o link mostram a mesma busca, ao contrário da fatia 25, em que a busca só filtrava a tela já aberta. A página lê o `searchParams` dentro de um `<Suspense>`. Sem `q` ela mostra só o campo; com um `q` fora da regra, o campo com o texto e o aviso de 2 a 100 caracteres, sem consultar o banco.
- **20 por vez, mais novos primeiro (decisão do João):** a ordem é o `id` do card, um uuidv7 que segue a criação, sem coluna nova (um `updatedAt` mudaria toda gravação de card).
  - A consulta pede 21 para saber se há mais. "Ver mais" pede os próximos 20 com o id do último card recebido como cursor (`card.id < cursor`, `ORDER BY card.id DESC`), validado com `z.uuid()`.
  - Um card criado durante a leitura não entra nas páginas seguintes, só numa busca nova; um card apagado não faz pular nenhum.
- **Quem vê o quê:** a consulta junta `memberships` com o id de quem busca na própria SQL, como o `visibleTo` das notificações. Sem repositório nem cliente por workspace (regra do CLAUDE.md, que vale sobre a `tenant-scoped-repositories`).
  - A página chama `requireUser`. A rota do "Ver mais" usa `getCurrentUser`, com 401 sem sessão e `router.refresh()` no cliente, como a busca do quadro.
  - Quem sai de um workspace deixa de ver os cards dele no "Ver mais" seguinte.
  - A checagem de sessão fica escrita na própria rota, como em todas as de `src/app/api`, sem um `withAuth` (decisão do João, 09/12): a `nextjs-protecting-route-handlers` sugere o wrapper, mas o CLAUDE.md só pede camada nova quando o código pedir.
- **Primeira página no servidor, "Ver mais" por Route Handler:** a página faz a consulta direto pelo Prisma. O "Ver mais" chama `GET /api/search?q=&cursor=`, com `Cache-Control: private, no-store`, porque leitura chamada do cliente vai por Route Handler (fatia 25). Os cards novos se somam aos da tela, como no "Ver anteriores" das notificações.
- **Cada resultado traz** o título, o workspace, o quadro e a coluna, e se o card está concluído. O link abre o card no quadro (`cardHref`). Sem trecho da descrição nem destaque, como na fatia 25: um card achado pela descrição aparece como os outros. Etiquetas, responsável e prazo ficam para o `craft` decidir.
- **Consulta e índice:** a regra abaixo fica fixada antes de medir (`postgres-indexes-and-explain`).
  - **Coluna gerada com índice trigram (decisão do João, 09/12):** o card guarda o título e a descrição já normalizados numa coluna `searchText`, `GENERATED ALWAYS AS (card_search_text(title, description)) STORED`. A função `card_search_text` é `IMMUTABLE` e chama o `unaccent` com o dicionário explícito. Um índice GIN `gin_trgm_ops` (`pg_trgm`) responde ao `LIKE '%palavra%'`. A consulta junta cards, colunas, quadros, workspaces e as memberships de quem busca, compara as palavras com o `searchText` e termina em `ORDER BY id DESC LIMIT 21`.
  - No Prisma, o campo é `@ignore` com `@default(dbgenerated(...))` e o índice é `@@index(..., type: Gin)`: o `migrate diff` não vê diferença e o código não grava na coluna. Se a expressão mudar, a migration é escrita à mão, porque o Prisma trata a coluna como um default comum.
  - A função não pode ser `STRICT`: com ela, todo card sem descrição ficava com `searchText` nulo.
  - Medida no PR da consulta com `EXPLAIN (ANALYZE, BUFFERS)`, numa pessoa com 5 workspaces e 10.000 cards de cerca de 2.500 caracteres neles, mais 20.000 cards em workspaces de que ela não é membro: palavras raras, comuns e curtas, na primeira página e numa página funda.
  - Limite: 150 ms na mediana de 5 execuções, em cada caso. Se passar, fica sem índice, como na fatia 25. Se não passar, o mesmo PR mede a consulta sem `MATERIALIZED` (que pode parar nos primeiros 21) e um índice GIN trigram (`pg_trgm`) sobre o texto normalizado, e entra só o que ficar abaixo do limite em todos os casos. Se nada ficar, volta para o João antes do PR das telas.
  - Medido em 09/12 (mediana de 5): a CTE `MATERIALIZED` levou de 180 a 188 ms; sem `MATERIALIZED`, de 161 a 165 ms; o trigram sobre a expressão, de 0,2 a 0,9 ms com palavras raras, mas 317 ms com uma palavra comum, porque reconfere 15.000 cards rodando o `unaccent` de novo. Nenhum passou, e o João escolheu a coluna gerada: 25 ms com palavra comum, menos de 1 ms com palavra rara ou sem resultado, e 52 ms com uma palavra presente em todos os cards. O índice ocupa 5,8 MB para 30.000 cards, e uma atualização de 1.000 cards levou 150 ms.
  - Uma palavra de 2 letras sem resultado leva 40 ms: o trigram não serve abaixo de 3 caracteres, e o Postgres percorre pelo id os cards de todos os workspaces. É o único caso que cresce com a tabela inteira; se passar do limite, a busca entre quadros passa a exigir 3 caracteres.
  - A migration reescreve a tabela `cards` e cria o índice sem `CONCURRENTLY`, então as escritas em cards esperam até ela terminar. Com a tabela pequena de hoje, a espera é curta.
  - A `card_search_text` é `IMMUTABLE`, mas depende das regras do `unaccent`. Se uma atualização do Postgres mudar essas regras, a coluna é regravada com `UPDATE cards SET title = title`. O mesmo vale para o `lower()`, que segue o locale do banco: trocar o locale ou a glibc também pede regravar a coluna.
  - O escape do `LIKE` vive no SQL do `textContainsWord` e não tem teste automático, porque o projeto não testa consultas (CLAUDE.md). Quem mudar essa função confere no app que `50%`, `plano_pro` e `pro!` acham o card e que `5_%` e `plano%pro` não acham.
- O `craft` decidiu as entradas da `/search`: o campo "Buscar cards" no cabeçalho (a lupa no celular) e "Buscar" na barra lateral e na recolhida; os detalhes estão no `DESIGN.md`. A busca do quadro (fatia 25) passou a ler o `searchText` e a normalizar as palavras no SQL, sem mudar o que a tela mostra.
- O código fica em `src/features/search/`: `server/` com a consulta e `components/` com a página.
- As telas passam pelo `craft`: a página vazia, com resultados, sem resultado, carregando, o "Ver mais" carregando e com falha, e o campo de entrada, no desktop e no celular, nos dois temas.
- **Ordem dos PRs na `release/slice-29`:**
  1. Este plano.
  2. A consulta com a medição no PR, a migration da coluna `searchText` com o índice trigram e a rota `GET /api/search`.
  3. As telas, depois do `craft` e da aprovação do João.
  4. A auditoria da release contra as skills.
  5. A release vai para a `main`.
- Skills: `postgres-indexes-and-explain` (limite fixado antes de medir, índice só se a medida pedir), `sql-cursor-pagination` (cursor no id, `limit + 1`, sem `where` na primeira página), `prisma-raw-sql` (palavras e cursor como parâmetros ligados), `nextjs-app-router-routing` (`/search` fora dos workspaces, `searchParams` como Promise), `nextjs-loading-and-streaming` (o `searchParams` lido dentro do `<Suspense>`), `nextjs-route-handlers` (o "Ver mais" sem cache), `tenant-scoped-repositories` (o filtro de membership na consulta; o formato de repositório não entra), `craft`.

## Prévia de link (fatia 30)

Decisões de 10/12. Hoje nenhum link tem tags `og:` nem imagem: colado num chat, mostra no máximo o título da página. O `DESIGN.md` de 24/11 deixou a prévia de link para uma rodada própria.

- **Uma prévia do app (decisão do João):** o layout raiz define `openGraph` (site "Kanbanary", tipo `website`, locale `pt_BR`) e `twitter` com `summary_large_image`. As páginas continuam definindo só o título; `og:title` e `og:description` saem do título e da descrição.
- **Links privados sem nomes (decisão do João):** quadro, card, workspace, configurações e membros mostram a prévia genérica do Kanbanary. O robô de prévia não tem sessão, e nada de um workspace sai para quem não é membro.
  - Hoje o `generateMetadata` dessas páginas chama `requireMembership`, que redireciona: o robô recebe só um `meta refresh` para `/sign-in`, sem título nem `og:`. Sem sessão ou sem acesso, o `generateMetadata` passa a devolver os metadados genéricos em vez de redirecionar; quem redireciona continua sendo a página.
  - Com sessão e acesso, o título continua com o nome do quadro ou do workspace, como hoje.
- **Convite (decisão do João):** `/invite` tem título e descrição próprios, sem o nome do workspace: o token fica depois do `#` e nunca chega ao servidor. A imagem é a mesma do app.
- **Imagem gerada em código (decisão do João):** `src/app/opengraph-image.tsx` com `ImageResponse` (`next/og`), 1200×630, com `alt`, gerada no build e usada por todas as rotas. A fonte vem de um arquivo do projeto, e as cores, do tema claro. Ela é desenhada antes no canvas do `craft` e espera a aprovação do João.
  - Feito assim: o desenho fica em `src/components/link-preview-image.tsx`, e a rota só lê o Geist 500 e 600 de `src/assets/fonts` (licença OFL, com o `OFL.txt`) numa função com `'use cache'`, para o build pré-gerar a imagem. O cache guarda `Uint8Array` puro: um `Buffer` passaria por `toJSON`. As cores `oklch` vão em hexadecimal, que o `ImageResponse` entende. Os detalhes do desenho estão no `DESIGN.md`.
- **Endereço público no build (decisão do João):** o `metadataBase` vem do `APP_URL`. O layout raiz é pré-renderizado no build, e no Coolify o `APP_URL` era só de runtime; ele passa a ser também variável de build da Application, e o `Dockerfile.prod` o recebe como `ARG`. Não é segredo. Sem `APP_URL` no build de produção, o build falha em vez de publicar endereços de `localhost`; o `APP_URL` do GitHub é do environment `production`, que os jobs `build` e `image` do CI não leem, então eles buildam com `http://localhost:3000`: as imagens do CI não vão para produção. O `docs/DEPLOY.md` registra a exceção.
- **Sem manifest (decisão do João):** o manifest de PWA continua adiado.
- **Conferência:** `curl` na imagem de produção com os user agents de Twitterbot, facebookexternalhit, Slackbot e WhatsApp: as tags no `<head>`, o `og:image` absoluto com o endereço do `APP_URL` e respondendo 200 como PNG, e nenhum nome de workspace, quadro ou card num link privado.
- **Ordem dos PRs na `release/slice-30`:**
  1. Este plano.
  2. A base: o `APP_URL` no build, o `metadataBase`, o `openGraph` e o `twitter` do layout raiz, os metadados genéricos sem acesso nas páginas privadas e o texto do convite.
  3. A imagem, depois do `craft` e da aprovação do João.
  4. A auditoria da release contra as skills.
  5. A release vai para a `main` depois de o João marcar o `APP_URL` como variável de build no Coolify.
- Skills: `nextjs-metadata` (valores do site no layout raiz, `metadataBase`, robôs que só leem o `<head>`), `nextjs-protecting-pages` (o redirecionamento fica na página), `craft`.

## Instalar como app (fatia 31)

Decisões de 11/12. A fatia 30 adiou o manifest de PWA. Hoje o Kanbanary só abre como aba do navegador: não dá para instalar no celular nem no desktop, e a barra do navegador não acompanha o tema.

- **Instalável, sem modo offline (decisão do João):** um `src/app/manifest.ts` (`MetadataRoute.Manifest`) com nome e `short_name` "Kanbanary", a descrição do site, `id`, `start_url` e `scope` em `/`, `display: "standalone"` e `lang: "pt-BR"`. O guia de PWA do Next pede só o manifest e HTTPS para o navegador oferecer a instalação: sem service worker, sem cache offline e sem push.
  - O `/` é "Seus workspaces"; sem sessão, a página leva ao login como hoje. O manifest e os ícones são públicos: o projeto não tem `proxy.ts`, e o `public/` não passa por checagem de sessão.
  - Links de e-mail (convite, código, redefinir senha) continuam abrindo no navegador. O app instalado não captura links.
  - Feito assim: o nome e a descrição do site ficam em `src/lib/site.ts`, lidos pelo `metadata` do layout raiz e pelo `manifest.ts`, para o app instalado e as abas dizerem a mesma coisa.
- **Sem botão de instalar (decisão do João):** a instalação fica com o convite do próprio navegador (barra de endereço ou menu no Chrome, Edge e Android; Compartilhar › Adicionar à Tela de Início no iPhone). O guia do Next desaconselha um botão próprio com `beforeinstallprompt`, que não funciona no Safari. Nada novo na interface.
- **Ícones em PNG desenhados no `craft` (decisão do João):** `public/icons/` com 192×192 e 512×512 (`purpose: "any"`) e 512×512 `maskable`, com a marca de barras do `icon.svg` e do `apple-icon.png`. O maskable enche o quadrado de indigo e mantém as barras dentro do círculo central de 80%, que o Android pode cortar em círculo ou em quadrado arredondado. Eles são desenhados no canvas da fatia, esperam a aprovação do João e só então viram arquivos.
- **iPhone:** `appleWebApp` no layout raiz (`capable`, título "Kanbanary", barra de status `default`). O `apple-icon.png` de 180×180 que já existe vira o ícone da tela de início.
  - Conferido pelo João depois do deploy: com a barra de status `default`, o app instalado no iPhone acompanha o tema escuro.
- **A cor da barra segue o tema (decisão do João):** a barra de título do app no desktop e a barra de status no celular usam a cor do cabeçalho (`--card`): `#ffffff` no claro e `#232328` no escuro.
  - `export const viewport` no layout raiz com dois `themeColor`, um para `(prefers-color-scheme: light)` e outro para `dark`: a primeira pintura já sai na cor do tema do sistema.
  - Quem escolhe claro ou escuro no menu do usuário foge do tema do sistema, e o `next-themes` não mexe no `theme-color`. Um componente cliente no layout raiz lê o `resolvedTheme` e grava a cor nas duas tags num `useEffect` (`react-effects`: a tag não é pintada pela página, então não precisa de `useLayoutEffect`). É um `'use client'` que não renderiza nada (`nextjs-server-and-client-components`: o efeito só roda no navegador, onde o `document` existe; o layout raiz continua Server Component).
  - A cada navegação por `Link` o Next troca as duas tags por elementos novos, com as cores do `viewport`, e o efeito não roda de novo, porque o tema não mudou (visto no navegador). Por isso o mesmo efeito observa o `<head>` com um `MutationObserver` e repinta as tags que entram; a limpeza desliga o observador. As tags do `viewport` ficam no `<head>` também nas páginas com `generateMetadata`, porque só a metadata é transmitida depois.
  - As duas cores ficam em `src/lib/theme-colors.ts`, lidas pelo `viewport` e pelo componente: o `viewport` não lê variável CSS, então elas espelham o `--card` e mudam junto com ele.
  - Limitação aceita: quem escolheu um tema diferente do sistema vê a barra na cor do sistema por um instante, até a hidratação rodar o efeito. O `next-themes` troca a classe antes da pintura, mas não a tag.
  - O manifest leva `theme_color` e `background_color` em `#ffffff`, as cores da tela de abertura no Android, que aceita um valor só: quem usa o tema escuro vê um instante de branco ao abrir o app.
- **Conferência:** o `/manifest.webmanifest` e os três PNG respondem 200 com o tipo certo na imagem de produção; o `<link rel="manifest">`, o `theme-color` e as tags do `appleWebApp` aparecem no `<head>`; no Chrome, o `beforeinstallprompt` dispara (o app é instalável) e a cor da barra troca ao mudar o tema no menu e continua a escolhida depois de navegar por um `Link` para outra página. Depois do deploy, o João instala no celular.
- **Ordem dos PRs na `release/slice-31`:**
  1. Este plano.
  2. A cor da barra: o `viewport` com os dois `themeColor` e o componente que acompanha o tema escolhido. Não tem tela nova e pode andar antes da aprovação dos ícones.
  3. Os ícones, depois do `craft` e da aprovação do João, com o `manifest.ts` e o `appleWebApp`.
  4. A auditoria da release contra as skills.
  5. A release vai para a `main`.
- Skills: `nextjs-metadata` (`manifest`, `viewport` e `themeColor` fora do `metadata`, `appleWebApp`), `react-effects` (o efeito que acompanha o tema), `nextjs-server-and-client-components` (o componente cliente no layout raiz), `craft` (os ícones).

## Agrupar notificações (fatia 32)

Decisões de 12/12. Hoje cada mudança vira um aviso: quem mexe três vezes seguidas num card manda três avisos para o responsável (fatia 26, "fica para depois").

- **Agrupa ao gravar (decisão do João):** o `notify` junta a mudança nova ao aviso não lido daquele card, em vez de gravar outro. A lista, o cursor pelo id, o contador de não lidas e o índice parcial continuam como estão: um grupo é uma linha (`designing-data-models`; `sql-cursor-pagination`: o cursor segue numa chave única, e um grupo montado na leitura poderia cair entre duas páginas).
  - O grupo sobe para o topo: o `notify` apaga a linha antiga e grava uma nova, com id novo (uuid v7) e `createdAt` da última mudança. A limpeza da fatia 27 passa a contar os 30 e os 90 dias a partir da última mudança.
  - Como o id muda, abrir um aviso marca como lidos todos os avisos não lidos daquele card para quem abriu, dos quatro tipos que se juntam, além do aviso clicado. Uma lista aberta antes da junção ainda guarda o id antigo: marcar só por ele não acharia linha nenhuma, o contador baixaria na tela e o grupo novo continuaria não lido.
- **Mudanças e comentários (decisão do João):** `CARD_MOVED`, `DUE_CHANGED`, `COMPLETION_CHANGED` e `COMMENTED` se juntam. `ASSIGNED` fica sempre sozinho, por ser o aviso mais importante, e os lembretes de prazo continuam à parte.
- **Enquanto não lido (decisão do João):** sem limite de tempo. Abrir o aviso ou marcar todos como lidos fecha o grupo, e a próxima mudança começa outro.
- **Pessoas diferentes no mesmo grupo (decisão do João):** um grupo por card e por quem recebe, com os nomes de quem mexeu.
- **Sem tipo novo:** a linha guarda no `type` e no `data` a última mudança, como hoje, e o `data` ganha um `group` opcional com o total de mudanças, os nomes de quem mexeu (na ordem da primeira mudança de cada um) e as últimas 20 mudanças, cada uma com o seu retrato e a sua hora.
  - Um aviso sozinho não leva `group`: as linhas que já existem continuam valendo.
  - Os nomes se juntam pelo texto, não pela pessoa (decisão do João, S32-04): duas pessoas com o mesmo nome no mesmo card contam como uma, porque na tela não dá para distinguir as duas de qualquer jeito.
  - O sino recebe o grupo só com o total e os nomes (decisão do João, S32-05): as 20 últimas mudanças ficam no banco para um histórico futuro e não vão para o navegador.
  - A junção é uma função pura em `lib/` (o aviso antigo e a mudança nova entram, o `data` do grupo sai), com teste: o total, os nomes sem repetir, o corte em 20 e um aviso antigo sem `group`.
  - Uma aba aberta antes do deploy recebe a linha com o tipo da última mudança e ignora o `group`: mostra só a última mudança até recarregar.
  - O grupo guarda tipos de dois grupos de preferência ("Comentários" e "Mudanças no card"). A preferência continua conferida pela mudança nova, no `notify`: quem desligou "Comentários" não recebe o comentário, mas o grupo que já existe fica como está, como na fatia 28.
- **Concorrência (`postgres-locking-and-isolation`, `prisma-transactions`):**
  - Toda action que chama o `notify` já trava a linha do card com `lockCard` (`FOR NO KEY UPDATE`) antes de gravar, na mesma transação. Duas mudanças no mesmo card esperam uma pela outra, e a segunda acha o grupo que a primeira gravou: não nascem dois grupos e nenhuma mudança se perde. Não precisa de trava nova.
  - O aviso não lido do card é lido com `SELECT ... FOR UPDATE`, filtrando `"readAt" IS NULL` e os quatro tipos que se juntam, do mais recente (`ORDER BY id DESC LIMIT 1`). Sem o filtro de tipo, uma mudança entraria num "pôs você como responsável" ou num lembrete não lido. Se o card já tem vários avisos não lidos de antes do deploy, a mudança se junta ao mais recente e os outros ficam como estão. Se a pessoa marca o aviso como lido ao mesmo tempo, quem chega depois espera: ou a marcação vem antes e a mudança abre um grupo novo, ou a junção vem antes e a marcação acha a linha já trocada e não marca nada (o grupo novo, com a mudança que acabou de chegar, fica não lido).
  - A junção roda na transação de quem chama e não lança erro próprio: se a gravação do card falhar, o aviso volta junto.
- **Tela:** a linha agrupada passa pelo `craft`: os nomes ("Ana", "Ana e Bruno", "Ana, Bruno e mais 2"), o total, a última mudança, lida e não lida, com nomes e títulos longos, nos dois temas. Abrir leva ao card, como hoje.
- **Conferência:** no navegador, três mudanças seguidas de duas pessoas no mesmo card viram um aviso só, no topo, com o contador em 1; abrir o aviso e mudar de novo começa outro; "pôs você como responsável" chega sozinho; duas abas mudando o mesmo card ao mesmo tempo deixam um grupo com as duas mudanças.
- **Ordem dos PRs na `release/slice-32`:**
  1. Este plano.
  2. A junção: a função pura com teste, o `group` no schema do Zod e o `notify` que junta. Sem migration.
  3. A linha agrupada, depois do `craft` e da aprovação do João.
  4. A auditoria da release contra as skills.
  5. A release vai para a `main`.
- Skills: `designing-data-models` (uma linha por grupo, gravada ao juntar), `sql-cursor-pagination` (a lista pelo id não muda), `postgres-locking-and-isolation` (a trava do card e o `FOR UPDATE` no aviso não lido), `prisma-transactions` (a junção na transação de quem chama), `prisma-raw-sql` (o `SELECT ... FOR UPDATE`), `craft` (a linha agrupada).

```
Notification.data (CARD_MOVED, DUE_CHANGED, COMPLETION_CHANGED, COMMENTED)
  ...a última mudança, como hoje
  group?: { count, actorNames[], events[] (as últimas 20, cada uma com type, retrato e at) }
```

## Histórico do grupo de avisos (fatia 33)

Decisões de 13/12. A fatia 32 guarda as 20 últimas mudanças de cada grupo de avisos no banco, sem mandá-las para o navegador (S32-05, "para um histórico futuro").

- **Expandir no sino (decisão do João):** um "Ver as N mudanças" abaixo da linha "Última:" abre no próprio painel a lista das mudanças guardadas, da mais nova para a mais antiga, como o sino, cada uma com quem fez, o que fez e a hora, comentários incluídos. O N é o número de mudanças que a lista mostra, no máximo 20, e não o total do grupo (S33-02, S33-04). Fecha do mesmo jeito. O título continua levando ao card. Só um aviso agrupado tem o que expandir.
  - O histórico do card (fatia 21) deixa os comentários de fora, e o grupo junta os dois: por isso a lista fica no sino, e não na aba "Histórico".
  - Acima de 20 mudanças, o fim da lista diz quantas mudanças mais antigas não foram guardadas (o total do grupo menos as 20).
- **Só ao expandir (decisão do João):** a lista do sino continua sem as mudanças (S32-05). Expandir chama `GET /api/notifications/<id>/changes`, que devolve as mudanças daquele aviso.
  - A rota começa conferindo a sessão (401 sem ela, como `/api/notifications`) e busca o aviso pelo id junto com `visibleTo(user.id)`: o aviso de outra pessoa e o que não existe respondem o mesmo 404 (`nextjs-protecting-route-handlers`). Um id que não passa em `z.uuid()` responde esse 404 antes de chegar ao banco, porque a coluna é `uuid` e o Prisma recusaria o valor com um 500 (S33-01). A rota não muda nada e responde `Cache-Control: private, no-store`.
  - Um aviso agrupado não muda depois de gravado: a próxima mudança apaga a linha e grava outra, com outro id (fatia 32). Por isso o hook guarda as mudanças já buscadas pelo id, e fechar e abrir de novo não busca outra vez.
  - O 404 vem de uma lista aberta antes da junção, que guarda o id antigo, mas também do card excluído, de quem saiu do workspace e da limpeza dos avisos antigos (fatia 27). A linha diz no próprio lugar que o aviso não está mais disponível, sem afirmar que ele mudou, e o hook atualiza só o contador: a linha fica com a mensagem até o sino abrir de novo, quando a lista vem do servidor com o grupo novo ou sem a linha (S33-03, S33-07, S33-08).
  - Falha de rede ou 500 aparecem no lugar da lista, com "Tentar de novo" (`nextjs-calling-route-handlers`: `response.ok` antes de ler, `fetch` por caminho relativo). Um 401 segue o caminho de sessão encerrada que o sino já tem.
- **Expandir não marca como lido (decisão do João):** ler continua sendo abrir o card ou "Marcar todas como lidas". Expandir é só uma olhada, e a próxima mudança continua entrando no mesmo grupo.
- **Tela:** passa pelo `craft`: o botão de expandir, a lista aberta (frases do histórico, hora, acima de 20), carregando, falha e aviso que não está mais disponível, lido e não lido, nos dois temas e no celular. Hoje a linha inteira é um link, e um botão não pode ficar dentro de um link: o desenho decide onde o botão fica sem tirar o título do link.
- **Sem migration:** as mudanças já estão no `data` do grupo, validadas pelo schema da fatia 32.
- **Conferência:** no navegador, expandir um grupo mostra as mudanças da mais nova para a mais antiga e não baixa o contador; fechar e abrir não faz outra requisição; um grupo que mudou depois de a lista carregar mostra o aviso, e o grupo novo aparece quando o sino abre de novo; outra pessoa pedindo o id e um id que não é uuid recebem 404.
- **Ordem dos PRs na `release/slice-33`:**
  1. Este plano.
  2. A rota e a consulta das mudanças, com o tipo da resposta em `lib/`.
  3. A linha expansível, depois do `craft` e da aprovação do João.
  4. A auditoria da release contra as skills.
  5. A release vai para a `main`.
- Skills: `nextjs-route-handlers` e `nextjs-protecting-route-handlers` (a rota), `nextjs-calling-route-handlers` (a busca ao expandir), `craft` (a linha expansível).
- **Auditoria da release (decisões do João, 14/12):**
  - "Tentar de novo" leva o foco para "Ocultar as mudanças" antes de buscar de novo, porque o botão some enquanto carrega (S33-10).
  - A rota busca o aviso com `findUnique`, pelo id e pelo escopo de `visibleTo`, como as outras buscas por id (S33-12).
  - O foco pelo teclado também aparece no alto contraste do Windows, no sino e no resto do app; a regra está nas Restrições do `DESIGN.md` (S33-11, S33-13).

## Componentes do guia (fatia 34)

Decisões de 15/12. O `design-sync.json` marca como desenhados sete componentes que estavam só no guia antigo, que sumiu. O guia novo (`Kanbanary · Guia`, endereço em `design-sync.json` › `tool`) tem só o Switch, nos dois temas, e uma nota de índice; não tem a página de fundamentos (pergunta aberta do `DESIGN.md`).

- **O que entra no guia (decisão do João):** a página de fundamentos e o Button. TextField, ConfirmDialog, WorkspaceTile, RoleBadge, RoleMenu e Toaster passam a "só no código" no `design-sync.json`, ao lado de Dialog, DropdownMenu, Card, Skeleton, EmptyState e StatusView.
- **Fundamentos primeiro, com parada:** cores por papel, tipografia, espaço, raio, sombras e movimento, nos temas claro e escuro. Cores e raio vêm do `src/app/globals.css`; o `globals.css` não tem token de sombra, então as sombras são as da escala do Tailwind que os componentes usam (`shadow-xs`, `shadow-md`, `shadow-lg`, `shadow-xl`), marcadas assim na prancha (S34-04). Antes de desenhar, cada token é comparado com o `design-sync.json` de 24/11 (`craft-sync`): o que mudou só no código atualiza o registro, e o que divergir dos dois lados volta para o João decidir. A prancha é mostrada e aprovada antes do Button (`craft-system`).
- **Button:** as seis variantes de `src/components/ui/button.tsx` (shadcn, como veio) no tamanho default × repouso, hover, foco pelo teclado, pressionado, aberto (`aria-expanded`), inválido (`aria-invalid`) e desabilitado, nos dois temas; os oito tamanhos numa linha à parte (S34-02, S34-03).
  - O foco é o do código: `border-ring` com `ring-3`, sobre `outline-none`. O Button é do shadcn e fica fora da regra de foco das Restrições, então no alto contraste do Windows ele não mostra foco; a prancha diz isso, e a lacuna vai para as Perguntas abertas do `DESIGN.md` (S34-01).
  - "Carregando" vem do `PendingButton` (`src/components/pending-button.tsx`), que embrulha o Button: o texto fica invisível no lugar, um spinner aparece por cima sem mudar a largura, com `aria-busy`, cursor de espera e opacidade cheia. Entra na matriz como mais um estado, com o caminho do `PendingButton` na legenda.
  - Um estado que o código não define aparece marcado como "proposto", e nenhum estado proposto vira mudança no código nesta fatia.
  - **Receitas do app (decisão do João, depois da comparação com o app):** abaixo da matriz, `primaryButton`, `dangerButton`, `dangerOutlineButton` e `rowButton` de `src/components/button-styles.ts`, nos mesmos estados e nos dois temas, com "não usado" onde a receita não aparece. As telas não mostram o hover cru do default: todo Button default usa `primaryButton` ou `dangerButton`. A linha dos tamanhos diz que a altura nas telas vem de quem chama (`h-11` no celular; `sm:h-8`, `sm:h-9` ou `h-10 px-4` no desktop). No escuro, `dangerOutlineButton` e `rowButton` perdem a cor de perigo para o outline (S34-08), marcado na prancha.
- **Sem mudança no app:** a fatia muda o guia, o `design-sync.json` e o `DESIGN.md`. Nenhum arquivo em `src/` muda.
- **Registro, depois da aprovação das pranchas:** o `design-sync.json` ganha os status novos, os tokens conferidos e a data; a nota de índice do guia passa a listar Switch e Button como desenhados; o `DESIGN.md` ganha a linha no registro de decisões e perde a pergunta aberta.
- **Conferência:** as pranchas renderizadas nos dois temas e comparadas com o app no navegador, no início e na conta, na mesma largura; cada token do guia igual ao do `globals.css`.
- **Ordem dos PRs na `release/slice-34`:**
  1. Este plano.
  2. O registro no `design-sync.json` e no `DESIGN.md`, depois de o João aprovar as pranchas.
  3. A release vai para a `main`.
- Skills: `craft:craft-sync` (conferir os tokens, importar e registrar), `craft:craft-system` (fundamentos, matriz de estados e índice), `craft:craft-critique` (autoconferência das pranchas).

## Cores do Button no escuro (fatia 35)

Decisões de 16/12, sobre os achados abertos da fatia 34 (rastreador "Achados da fatia 34").

- **Descartados (decisão do João):** S34-05 (hover cru do default, 4,19:1) e S34-06 (destructive e link abaixo de 4,5:1). Só existem no `src/components/ui/button.tsx`, que fica como veio do shadcn, e nenhuma tela os usa: todo Button default leva `primaryButton` ou `dangerButton`, e nenhum Button usa destructive nem link. O `DESIGN.md` registra a regra.
- **S34-08, receitas de perigo no escuro:** `dangerOutlineButton` (Excluir conta, Excluir workspace, Sair do workspace) e `rowButton` (Revogar, Remover) perdem a borda e o fundo de perigo para o `dark:border-input` e o `dark:hover:bg-input/50` do outline, que o `cn()` não remove por terem variante. A correção fica nas receitas de `src/components/button-styles.ts`, com classes `dark:` que o `cn()` troca ou que vencem as do outline (`tailwind-state-variants`, `tailwind-dark-mode`). O shadcn não muda.
- **S34-07, gatilho de menu aberto no escuro:** só três Buttons abrem menu. O da coluna (`column-menu.tsx`) já marca o aberto com `data-popup-open:bg-muted-strong`; os dois outline, opções do quadro (`board-menu.tsx`) e "Mover para" (`card-move-menu.tsx`), ficam iguais ao repouso no escuro, porque o `dark:bg-input/30` vem depois do `aria-expanded:bg-muted` no CSS. Uma receita nova em `button-styles.ts` marca o aberto com `bg-muted-strong` nos dois temas, inclusive com a variante `dark:`, e os três gatilhos passam a usá-la.
- **S34-11, hover dos botões ghost sobre a coluna (decisão do João, 17/12):** achado na revisão do #229. O gatilho de opções da coluna e o botão de expandir a coluna recolhida usavam `hover:bg-muted-strong`, que perde para o `enabled:hover:bg-muted` do ghost no claro e para o `dark:hover:bg-muted/50` no escuro, os dois da cor da coluna. Os dois passam a `enabled:hover:bg-muted-strong` com o par `dark:enabled:hover:bg-muted-strong`.
- **Desenho primeiro (`craft-system`, modo de mudança):** as pranchas do Button no guia (`Kanbanary · Guia`) mostram as receitas corrigidas no escuro, sem as marcas S34-08, e a receita do gatilho aberto, com a lista de telas acima. O João aprova antes do código.
- **Conferência:** cada correção é vista falhando antes no harness das pranchas (valores computados sobre o CSS do app) e, depois, no navegador nos dois temas: Excluir conta em `/account`, Revogar e Remover nos membros, opções do quadro e "Mover para" com o menu aberto. Sem teste novo: não há lógica pura.
- **Registro:** o `design-sync.json` não muda de tokens; o `DESIGN.md` ganha as decisões e perde as perguntas abertas de S34-05 a S34-08.
- **Ordem dos PRs na `release/slice-35`:**
  1. Este plano.
  2. As receitas de perigo no escuro (S34-08).
  3. O gatilho de menu aberto (S34-07).
  4. O hover dos botões ghost sobre a coluna (S34-11).
  5. O registro no `DESIGN.md`.
  6. A release vai para a `main`.
- Skills: `craft:craft-system` (desenho e lista de usos), `craft:craft-sync` (export para o código), `tailwind-state-variants` e `tailwind-dark-mode` (ordem das variantes), `auditing-code-against-skills` (conferir cada achado e ver a falha antes da correção).

## Processo

- Commits pequenos, um assunto por commit.
- Toda mudança entra por branch e PR; merge só com o CI verde, por merge commit, para manter os commits pequenos no histórico. Até a fatia 18 o merge era por rebase; mudou porque o GitHub não faz rebase de PR com mais de 100 commits.
- Antes de criar qualquer página, o `craft` lista os estados e desenha as telas, e o João aprova; só então a página é implementada.

## Fatias

1. [x] Setup: Next, Tailwind/shadcn, Docker/Postgres, Prisma, lint, Husky, CI
2. [x] Auth: cadastro, login/logout, páginas protegidas
3. [x] Workspaces: criar, listar, slug, layout com membership, error/not-found
4. [x] Membros e papéis
5. [x] Boards e colunas: reorder optimistic, store Zustand de colunas recolhidas
6. [x] Cards: CRUD, drag optimistic, teste de posição
7. [x] Etiquetas e responsável, optimistic
8. [x] Polimento: visual de loading/erro, dark mode, sidebar, revisão com `craft-critique`. A densidade saiu do escopo: os quadros de times pequenos têm poucos cards por coluna, e um modo compacto pediria duas versões do card nos dois temas. Volta como fatia própria se um quadro cheio pedir.
9. [x] Deploy: imagem de produção, compose com Postgres e backup, deploy pelo CI no Coolify
10. [x] Auditoria da arquitetura contra as skills
11. [x] Módulos por funcionalidade
12. [x] Envio de e-mail: Mailpit, SES e templates
13. [x] Verificação de e-mail
14. [x] Esqueci a senha
15. [x] Convites com aceite
16. [x] Perfil da conta
17. [x] Prazo no card
18. [x] Comentários no card
19. [x] Deploy sem queda
20. [x] Checklist no card
21. [x] Histórico do card
22. [x] Anexos no card
23. [x] Sidebar acima do workspace
24. [x] Excluir a conta e transferir posse
25. [x] Busca no quadro
26. [x] Notificações
27. [x] Limpeza de antigos
28. [x] Desligar tipos de notificação
29. [x] Busca entre quadros
30. [x] Prévia de link
31. [x] Instalar como app
32. [x] Agrupar notificações
33. [x] Histórico do grupo de avisos
34. [x] Componentes do guia
35. [ ] Cores do Button no escuro

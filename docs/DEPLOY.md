# Deploy

Produção roda numa VPS ARM com Coolify, em dois recursos do mesmo projeto:

- a **Application** do app, que builda o `Dockerfile.prod` do repositório e troca o contêiner por rolling update, sem queda;
- o recurso **Docker Compose** `kanban`, que sobe o `compose.prod.yaml`: o banco, os dumps e o backup.

O Traefik do Coolify termina o HTTPS e encaminha o domínio para a Application.

## Como um deploy acontece

1. O PR entra na `main` por merge commit, com o `check` verde.
2. O CI roda de novo na `main`. Com o `check` verde, o job `deploy` chama `POST /api/v1/deploy` do Coolify para a Application e acompanha o deploy até `finished`.
3. O Coolify builda o estágio `runner` e sobe o contêiner novo ao lado do antigo. O contêiner novo roda `prisma migrate deploy` e só então inicia o servidor (`docker/start.mts`).
4. Quando o `HEALTHCHECK` da imagem passa, o Traefik passa a mandar requisições ao contêiner novo. O Coolify espera 5 s e para o antigo com `SIGTERM`.
5. O contêiner antigo continua atendendo por 5 s depois do `SIGTERM`, com o `/api/ready` respondendo 503. O health check do Traefik consulta essa rota a cada segundo e tira o antigo da rota antes de ele sair.
6. O job termina consultando `/api/health` na URL pública.

Enquanto os dois contêineres convivem, o código antigo atende com o banco já migrado. Por isso toda migration é compatível com a versão anterior do código (expand/contract): primeiro se adiciona, num deploy seguinte se remove.

O auto-deploy por webhook do GitHub App fica desligado: quem decide o deploy é o CI.

Mudanças no `compose.prod.yaml` não entram pelo CI. Depois do merge, faça o redeploy do recurso `kanban` à mão no Coolify. Ele recria o `kanban-postgres`, e o app fica alguns segundos sem banco.

## A Application

| Configuração           | Valor                                                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| Build pack             | Dockerfile, `/Dockerfile.prod`, estágio `runner`                                                                |
| Porta                  | 3000                                                                                                            |
| Health check da UI     | desligado: o Coolify usa o `HEALTHCHECK` do Dockerfile                                                          |
| Memória                | 1 GB                                                                                                            |
| Opções do `docker run` | `--read-only --tmpfs /app/.next/cache:uid=65532,gid=65532 --cap-drop ALL --security-opt no-new-privileges:true` |
| Rede                   | a do destino do servidor, `coolify`, onde o banco atende como `kanban-postgres`                                 |
| Labels                 | personalizados, com a regeneração automática desligada (ver [Rate limit](#rate-limit))                          |

## Serviços do `compose.prod.yaml`

| Serviço           | Papel                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `kanban-postgres` | Postgres 18, sem porta publicada, volume `pgdata`; também na rede `coolify`, onde qualquer contêiner dela o alcança e só a senha o protege |
| `db-dump`         | `pg_dump --format=custom` a cada hora para o volume `dumps`, com troca atômica do arquivo                                                  |
| `backup`          | `offen/docker-volume-backup`, envia o volume `dumps` para o S3 todo dia às 05:30 UTC e mantém 7 dias                                       |

## Variáveis

Na Application, todas só de runtime, para não virarem build args, menos o `APP_URL`, marcado também como variável de build: o layout raiz é pré-renderizado no build e tira dele o endereço das prévias de link. Ele não é segredo, e sem ele o build falha.

| Variável                                                     | Origem                                                                                                  |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                               | `postgresql://kanban:<SERVICE_PASSWORD_POSTGRES>@kanban-postgres:5432/kanban?schema=public`             |
| `SESSION_SECRET`                                             | `openssl rand -base64 32`; trocar derruba todas as sessões                                              |
| `EMAIL_CODE_SECRET`                                          | `openssl rand -base64 32`; chave do HMAC dos códigos por e-mail; trocar invalida os códigos já enviados |
| `APP_URL`                                                    | o endereço público, usado nos links dos e-mails e nas prévias de link; runtime e build                  |
| `MAIL_FROM`                                                  | remetente dos e-mails do app, num endereço do domínio verificado no SES                                 |
| `AWS_REGION`                                                 | `sa-east-1`                                                                                             |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`                 | chave do usuário IAM `kanban-mailer`, só com `ses:SendRawEmail` na identidade do domínio em `sa-east-1` |
| `ATTACHMENTS_BUCKET`                                         | o mesmo bucket do `BACKUP_S3_BUCKET` (ver [Bucket dos anexos](#bucket-dos-anexos))                      |
| `ATTACHMENTS_REGION`                                         | região do bucket, `sa-east-1`                                                                           |
| `ATTACHMENTS_ACCESS_KEY_ID`, `ATTACHMENTS_SECRET_ACCESS_KEY` | chave do usuário IAM só dos anexos, com a política de [Bucket dos anexos](#bucket-dos-anexos)           |
| `ATTACHMENTS_ENDPOINT`, `ATTACHMENTS_PUBLIC_ENDPOINT`        | vazias no S3; só o desenvolvimento local aponta para o SeaweedFS                                        |

No recurso `kanban`:

| Variável                                                   | Origem                                     |
| ---------------------------------------------------------- | ------------------------------------------ |
| `SERVICE_PASSWORD_POSTGRES`                                | gerada pelo Coolify                        |
| `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_PATH` | destino do backup                          |
| `BACKUP_AWS_ACCESS_KEY_ID`, `BACKUP_AWS_SECRET_ACCESS_KEY` | credencial com acesso ao prefixo do backup |
| `BACKUP_NOTIFICATION_URLS`                                 | URL SMTP para avisar quando o backup falha |

No GitHub, no environment `production`:

| Nome               | Tipo                                                  |
| ------------------ | ----------------------------------------------------- |
| `COOLIFY_TOKEN`    | secret, token do Coolify com permissão só de `deploy` |
| `COOLIFY_URL`      | variable                                              |
| `COOLIFY_APP_UUID` | variable, o uuid da Application                       |
| `APP_URL`          | variable                                              |

Os jobs `build` e `image` do CI não leem esse environment: buildam com `APP_URL=http://localhost:3000`, porque as imagens deles não vão para produção. A de produção é a que o Coolify builda com o `APP_URL` real.

## Bucket dos anexos

Os anexos ficam na pasta `attachments/` do mesmo bucket dos backups (`BACKUP_S3_BUCKET`), com um usuário IAM só deles, `kanban-attachments`, separado da chave do backup: a chave dos anexos fica no app, que está na internet, e não pode ler nem apagar os dumps do banco.

O bucket precisa continuar assim:

- Block Public Access todo ligado e Object Ownership em BucketOwnerEnforced.
- Criptografia padrão SSE-S3. Com SSE-KMS, o usuário dos anexos precisaria também de `kms:Decrypt` e `kms:GenerateDataKey` na chave.
- Toda regra de ciclo de vida com o prefixo do backup (hoje `backups/` e `data/coolify/backups/`, que expiram em 30 dias). Uma regra sem prefixo, ou com um prefixo que cubra `attachments/`, apagaria ou arquivaria anexos que o banco ainda lista.
- Sem versionamento e sem Object Lock. Com versionamento, excluir um anexo só deixaria um marcador, e o arquivo continuaria guardado e cobrado; seria preciso uma regra que expire as versões antigas de `attachments/`.
- O `BACKUP_S3_PATH` nunca pode ficar dentro de `attachments/`: a limpeza do app apaga todo objeto de `attachments/` com mais de 1 hora que não tenha linha no banco, e os dumps seriam apagados como sobras. O backup, por sua vez, só apaga o que tem o prefixo `kanban-` dentro do `BACKUP_S3_PATH`, e nenhuma chave de anexo começa assim.

O nome do bucket tem ponto. O SDK percebe e assina as URLs no endereço path-style (`https://s3.<região>.amazonaws.com/<bucket>/<chave>`), onde o certificado vale; o endereço `<bucket>.s3.<região>.amazonaws.com` falharia no TLS.

### CORS

Em Permissions > Cross-origin resource sharing (CORS), no formato do console:

```json
[
  {
    "ID": "browser-uploads",
    "AllowedOrigins": ["<APP_URL>"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["content-type", "if-none-match"],
    "MaxAgeSeconds": 600
  }
]
```

- A origem é o `APP_URL` exato: esquema e host, sem barra no fim. Copiada da barra de endereço com a barra final, ela não casa com nenhuma página.
- Os cabeçalhos são os que `uploadHeaders` (`src/server/storage.ts`) manda o navegador enviar, os mesmos de `docker/seaweedfs/cors.json`, e o `storage.test.ts` compara os dois. Quem assinar um cabeçalho a mais precisa mudar esta regra também: sem isso, todo envio pelo navegador falha com erro de CORS, enquanto o `curl` continua funcionando.
- Sem `GET`: a miniatura é um `<img>` e o download segue o redirecionamento numa navegação, não num `fetch`.

### Usuário IAM

`kanban-attachments`, sem acesso ao console, com só esta política gerenciada, também chamada `kanban-attachments` (`<bucket>` trocado pelo nome):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListTheBucket",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::<bucket>"
    },
    {
      "Sid": "ReadWriteAttachments",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::<bucket>/attachments/*"
    }
  ]
}
```

- `s3:ListBucket` fica sem condição de `s3:prefix`, mesmo com o bucket compartilhado: o usuário vê os nomes dos arquivos de backup, mas não os lê nem apaga. A limpeza lista `attachments/` e a exclusão de um card ou workspace lista o prefixo dele (`attachments/<workspaceId>/<cardId>/`); uma condição `StringEquals` em `attachments/` recusaria essas listagens e deixaria os objetos para trás.
- O `s3:ListBucket` também decide a resposta do `HeadObject` a uma chave ausente: 404 para quem o tem, 403 para quem não tem. A confirmação de um envio trata o 404 como "o arquivo não chegou"; um 403 viraria um erro inesperado.
- `HeadObject` usa `s3:GetObject`, e o `DeleteObjects` confere `s3:DeleteObject` chave por chave.

### Conferir

Com a chave do usuário dos anexos num perfil da AWS CLI:

```sh
aws s3api head-object --bucket <bucket> --key attachments/nao-existe.txt --profile <perfil>
aws s3api list-objects-v2 --bucket <bucket> --prefix attachments/x/y/ --profile <perfil>
```

O primeiro tem que falhar com `(404) ... Not Found`; um `(403) ... Forbidden` quer dizer que falta o `s3:ListBucket`. O segundo tem que responder sem `AccessDenied`.

O preflight do CORS não precisa de credencial:

```sh
curl -si -X OPTIONS "https://s3.<região>.amazonaws.com/<bucket>/attachments/x" \
  -H 'Origin: <APP_URL>' \
  -H 'Access-Control-Request-Method: PUT' \
  -H 'Access-Control-Request-Headers: content-type,if-none-match'
```

Tem que responder 200 com `Access-Control-Allow-Origin: <APP_URL>`. Com outra origem, ou com um cabeçalho a mais, o S3 responde 403 sem nenhum `Access-Control-*`.

Por fim, com a chave dos anexos, gravar, ler e apagar um arquivo em `attachments/` tem que funcionar, e em `backups/` ler tem que dar `(403) Forbidden` e gravar, `AccessDenied`. Tudo isso foi conferido em 01/12/2026, quando o usuário foi criado.

## Rate limit

O middleware fica em `/data/coolify/proxy/dynamic/kanban-ratelimit.yaml`, fora dos labels. Declarado nos labels, o Coolify o anexaria ao roteador principal e limitaria o site inteiro.

```yaml
http:
  middlewares:
    kanban-auth-ratelimit:
      rateLimit:
        average: 10
        period: 1m
        burst: 10
```

Os labels da Application são os que o Coolify gera para o domínio, mais o health check do serviço `https-0-<uuid da Application>` (`loadbalancer.healthcheck.path=/api/ready`, `interval=1s`, `timeout=1s`) e um roteador `kanban-app-auth`. Esse roteador tem prioridade 1000, o middleware `kanban-auth-ratelimit@file` e o serviço `https-0-<uuid da Application>`. Ele vale só para `POST` no domínio de produção em `/sign-in`, `/sign-up`, `/verify-email`, `/forgot-password`, `/reset-password`, `/invite` e `/account`. As Server Actions dessas telas fazem `POST` no caminho da própria página, então o limite cobre login, cadastro, confirmação de e-mail, redefinição de senha, os reenvios de código, o aceite de convite e as trocas da conta.

- **Regeneração dos labels desligada** (`is_container_label_readonly_enabled = false`). Ligada, qualquer mudança de domínio regera os labels e apaga o `kanban-app-auth`. Desligada, mudar o domínio exige editar os labels à mão.
- **Health check do Traefik.** Sem ele, o Traefik só tira o contêiner antigo da rota quando o vê morrer, e as requisições desse intervalo recebem 502 ou ficam sem resposta. O app sozinho não resolve: ele só pode esperar, e quem decide a rota é o Traefik.
- **Labels iguais entre deploys.** Se mudarem, o contêiner antigo e o novo declaram o mesmo roteador com configurações diferentes durante a troca, e o Traefik recusa o roteador (`HTTP router defined multiple times with different configurations`): o domínio fica sem rota até o antigo sair.

## Medir a queda de um deploy

`scripts/watch-health.mts` consulta `/api/health` a cada 0,5 s e imprime cada falha. Rode-o em outro terminal antes de disparar o deploy e pare com Ctrl+C quando ele terminar:

```sh
node scripts/watch-health.mts https://<domínio>
```

Ao parar, ele imprime o total de requisições e de falhas, e sai com 1 se houve alguma falha.

## Migrations longas

O contêiner do app roda `prisma migrate deploy` ao iniciar, antes do servidor. O `HEALTHCHECK` da imagem (início em 5 s, 30 tentativas a cada 10 s) dá a ele cerca de 5 minutos para ficar saudável; o Coolify lê esses valores do Dockerfile e espera o mesmo tempo. O `start-period` fica curto de propósito: o Coolify espera o `start-period` inteiro antes da primeira checagem, então um valor longo atrasaria todo deploy. Uma migration que passe de 5 minutos faz o contêiner ser dado como doente no meio dela; o Coolify o para, a migration fica pela metade, marcada como falha, e os deploys seguintes param com `P3018` até alguém resolvê-la com `prisma migrate resolve`.

Uma migration que possa passar de alguns minutos (um índice numa tabela grande, um backfill) roda à mão antes do merge, na VPS, a partir do commit do PR:

```sh
docker build -f Dockerfile.prod --target migrator -t kanban-migrate "<url do repositório>.git#<branch do PR>"
docker run --rm --network coolify -w /migrator \
  -e DATABASE_URL="postgresql://kanban:<senha>@kanban-postgres:5432/kanban" \
  kanban-migrate node node_modules/prisma/build/index.js migrate deploy
docker image rm kanban-migrate
```

A senha é a `SERVICE_PASSWORD_POSTGRES` do recurso do banco, e o host e a rede são os mesmos do `DATABASE_URL` da Application. Depois do merge, o deploy só encontra "No pending migrations".

## Rollback

Reverter o commit com `git revert` num PR. O merge dispara um deploy novo. As migrations são sempre compatíveis com a versão anterior do código (expand/contract), então voltar o código nunca exige desfazer o banco.

## Restaurar o backup

1. Baixe o arquivo mais recente de `s3://$BACKUP_S3_BUCKET/$BACKUP_S3_PATH/` e extraia: `tar -xzf kanban-*.tar.gz` gera `backup/dumps/kanban.dump`.
2. Suba um Postgres temporário e restaure:

   ```sh
   docker run -d --name kanban-restore -e POSTGRES_PASSWORD=restore postgres:18
   docker cp backup/dumps/kanban.dump kanban-restore:/tmp/kanban.dump
   docker exec kanban-restore createdb -U postgres kanban
   docker exec kanban-restore pg_restore -U postgres -d kanban --no-owner /tmp/kanban.dump
   docker exec kanban-restore psql -U postgres -d kanban -c 'select count(*) from users'
   docker rm -f kanban-restore
   ```

3. Para restaurar em produção, pare a Application, rode o `pg_restore` com `--clean --if-exists` contra o serviço `kanban-postgres` do recurso e inicie a Application de novo.

Para forçar um backup fora do horário: `docker exec <container backup> backup`.

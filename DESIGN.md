# DESIGN.md · Kanbanary

> Se este arquivo e o código discordarem, vale o código até o João decidir. Anote o conflito em Perguntas abertas.

## Produto

Kanban por workspaces para times pequenos (2 a 10 pessoas). O time entra num workspace, abre um quadro e move cards entre colunas ao longo do dia. Uso principal no navegador de desktop, com o quadro aberto o dia todo; o celular precisa funcionar, mas não é o cenário principal. Tarefa principal: ver quem está fazendo o quê e mover o trabalho sem atrito.

- Hierarquia: Workspace → Quadro → Coluna → Card (título, descrição, responsável, etiquetas). Papéis fixos: Dono, Admin, Membro.
- Entrada com e-mail e senha, sem login social. Quem administra convida pelo e-mail, e a pessoa entra depois de aceitar, com ou sem conta.
- Sem tempo real: o que outras pessoas mudam aparece ao recarregar ou navegar. Mover uma coluna aparece na hora, antes de o servidor confirmar, e um erro desfaz o movimento com uma mensagem clara. Criar, renomear e excluir aparecem quando o servidor confirma.
- Busca no título e na descrição dos cards: dentro de um quadro, filtrando as colunas (fatia 25), e entre todos os workspaces da pessoa, na página `/search` (fatia 29).
- Princípios: o quadro é o produto, e tudo o mais serve para chegar a ele rápido; simplicidade antes de recurso.
- Não há logo além da marca de barras, ilustrações, depoimentos nem dados reais: nenhuma tela inventa clientes, números ou depoimentos.

## Público e voz

Pessoas de times de produto e serviços, à vontade com ferramentas web. Português do Brasil, tratando por "você", frases curtas e diretas ("Entre na sua conta", "Crie seu workspace"). Erros dizem o que fazer a seguir. Datas 20/11, horas 18h30.

## Mood

Palavras: animada, moderna, amigável.
Nunca parecer: painel SaaS genérico, corporativo pesado (Jira/ERP), infantil (neon, emojis por toda parte), gradientes e brilho (glassmorphism, sombras coloridas).

## Marca

- Fonte do design system: `src/app/globals.css` (tokens), `src/components/ui/` (11 componentes shadcn base-nova sobre Base UI) e `src/components/` (22 componentes do app). O guia no canvas https://claude.ai/artifact/A6TYM6WYKng2cUs8xQVBqZ espelha o código (registro em `design-sync.json`).
- Nome: Kanbanary. Logo: marca de barras indigo em `src/components/logo.tsx`.
- Cor principal: indigo `#4f46e5` (`--brand`), com `--brand-strong` `#4338ca` no hover e `--brand-deep` `#3730a3`. Neutros zinc. Destrutivo `#dc2626`.
- Cores só por papel: superfícies (`canvas`, `card`, `muted`, `muted-strong`), texto (`foreground`, `fg-secondary`, `fg-muted`, `muted-foreground`, `fg-faint`), bordas (`border`, `border-strong`, `border-control`), marca (`brand-fg` para texto e ícones, `accent*`), perigo (`destructive*`, `danger-*`), texto sobre cor cheia (`on-color`), etiquetas (`label-<cor>-bg/-fg`) e identidade (`identity-<cor>`). Classes de paleta (`zinc-600`, `red-700`) não entram nos componentes.
- Fonte: Geist Sans; Geist Mono só para endereços (`/w/slug`).
- Raio base 8px (`--radius: 0.5rem`); cards e caixas 12px.
- Cada workspace tem uma cor de identidade, escolhida pelo slug (`workspace-tile.tsx`).

## Referências

- Linear: pegar animações curtas, densidade e alinhamento, tipografia contida, atalhos de teclado. Evitar: escuro demais, frio e sério, texto pequeno.
- Trello: pegar cards amigáveis, cor por quadro, arrastar fácil, "+ Adicionar card" direto na coluna. Evitar: fundos de foto, botões demais, cores saturadas.
- Notion: pegar calma e respiro, estados vazios acolhedores, hover discreto, ícone por espaço. Evitar: ações escondidas, cinza demais, menus longos.
- Height / Plane: pegar etiquetas vivas, leveza (bordas finas, sombras quase invisíveis), avatares coloridos, microinterações. Evitar: excesso de recursos, ícones demais, cores sem padrão.

## Restrições

- Desktop primeiro (1440 e 1280px); celular funcionando a partir de 390px, sem rolagem lateral.
- WCAG AA; axe sem violações. Todo controle com os estados: repouso, hover, foco pelo teclado, pressionado, desabilitado, carregando, erro.
- Nada muda de tamanho ao carregar, trocar texto ou mostrar erro.
- Cursor de mãozinha em botões e itens clicáveis (convenção do projeto).
- Tema claro e escuro, com a escolha Claro, Escuro ou Sistema no menu da conta.
- Ícones Lucide, contorno, um só conjunto.
- Movimento curto e frequente: microinterações em quase tudo, entre 100 e 200ms, fechando mais rápido que abrindo, e desligadas com "reduzir movimento".

## Registro de decisões

- 2026-11-20 — Fluxo de design passa a ser o do plugin craft — o João quer revisar telas desenhadas antes de qualquer página.
- 2026-11-20 — Mood: animada, moderna, amigável — escolha do João na configuração do brief.
- 2026-11-20 — Movimento curto e frequente (100–200ms) e desligado com "reduzir movimento" — equilibra "animada" com a referência do Linear.
- 2026-11-20 — Ações de linha ficam sempre visíveis; o hover só as destaca — junta o "hover discreto" do Notion com o "evitar ações escondidas" pedido para o celular.
- 2026-11-20 — Importados para o canvas de Design: tokens, botão, campo, controle de papel, badge, tile, toast e movimento — são as peças que as correções da revisão usam.
- 2026-11-20 — Botão carregando mantém a largura (texto invisível sob o spinner) — nada pode mudar de tamanho ao carregar.
- 2026-11-20 — Vermelho cheio só no botão de confirmar dos diálogos; áreas de risco usam o destrutivo de contorno — a ação perigosa não pode ser o que mais chama atenção na página.
- 2026-11-20 — Ações repetidas em linhas usam o botão "de linha": neutro, vermelho só no hover — vermelho repetido em cada linha competia pela atenção.
- 2026-11-20 — Um só controle de papel (menu com descrições) no formulário e nas linhas — a mesma peça precisa ter a mesma cara.
- 2026-11-20 — Erros de campo e de credencial usam a linha reservada abaixo do campo, com ponto e o próximo passo — sem alertas que empurram o botão.
- 2026-11-20 — Conteúdo das páginas logadas com largura máxima de 1024px — a borda esquerda não pode pular entre páginas.
- 2026-11-20 — Endereços (`/w/slug`) sempre em Geist Mono, cortados com reticências — mesma peça em todo lugar.
- 2026-11-20 — Movimento: abrir 140–160ms com ease-out, fechar 90–100ms só com fade, nada com "reduzir movimento" — referência do Linear e regra do brief.
- 2026-11-21 — A página do quadro usa a largura total, com rolagem horizontal só na área das colunas — exceção aos 1024px, porque as colunas precisam do espaço e o cabeçalho não pode se mover.
- 2026-11-21 — A lista de quadros é uma grade de tiles com nome e data de criação — repete o padrão da tela inicial.
- 2026-11-21 — Mover coluna para a esquerda e a direita fica no mesmo menu no desktop e no celular — dá uma alternativa ao arraste para toque e teclado.
- 2026-11-21 — Sem cor por quadro por enquanto — a cor continua sendo do workspace.
- 2026-11-22 — Telas de cards desenhadas em https://claude.ai/artifact/TTG9TsGjnmSzBWKA8CqrCH — canvas próprio da fatia 6, aprovado.
- 2026-11-22 — "Mover para" no celular e em telas de toque maiores fica dentro do diálogo do card — o card continua limpo, o toque sempre abre e tablets também conseguem mover.
- 2026-11-22 — Indicador de descrição é só um ícone discreto, sem prévia — mantém a coluna densa e fácil de ler.
- 2026-11-22 — Título do card aparece em até 3 linhas e a rolagem fica só na lista da coluna — cabeçalho e "Adicionar card" não saem do lugar.
- 2026-11-23 — Telas de etiquetas e responsável desenhadas em https://claude.ai/artifact/JkNNHZ4uxdCtgEFqKXEpHS — canvas próprio da fatia 7, aprovado.
- 2026-11-23 — Etiquetas usam 8 cores em tons claros com texto escuro — identificam o card sem competir com o título e mantêm o contraste.
- 2026-11-23 — Avatares continuam indigo claro — a cor do card fica reservada às etiquetas.
- 2026-11-23 — O card mostra até 3 etiquetas e "+N" — a altura continua previsível em colunas cheias.
- 2026-11-23 — Responsável e etiquetas ficam numa faixa abaixo do título do diálogo — ficam perto do que identifica o card e a descrição mantém o espaço.
- 2026-11-23 — Popover entra no sistema para o seletor de etiquetas — busca, lista e edição precisam de um painel que não feche ao marcar.
- 2026-11-23 — Excluir etiqueta, remover membro e sair do workspace informam quantos cards serão afetados — a pessoa decide sabendo o impacto.
- 2026-11-24 — Filtros desenhados no canvas da fatia 7 (pranchas 7.11 a 7.14), aprovados — mesma fatia, mesmo canvas.
- 2026-11-24 — Um só botão "Filtrar" com popover de Responsável e Etiquetas, igual no desktop e no celular — cabe no cabeçalho de 390px e segue o padrão de Linear e Trello.
- 2026-11-24 — Responsável no filtro é escolha única, com "Qualquer responsável" como padrão e "Sem responsável" — espelha `assignee=id|none` da URL.
- 2026-11-24 — O botão mostra quantos filtros estão ativos, somando cada etiqueta e o responsável — a pessoa vê de longe que o quadro está filtrado.
- 2026-11-24 — Card que deixa de bater com o filtro não ganha marca e só some quando o filtro muda — simplicidade antes de recurso.
- 2026-11-24 — Com filtro, a coluna mostra "3 de 12", a recolhida mostra só o número filtrado e o desktop avisa "Limpe os filtros para arrastar cards" — o arraste desligado não fica sem explicação.
- 2026-11-24 — Tokens semânticos de cor substituem as classes de paleta em 52 arquivos, com os mesmos valores no tema claro — o tema escuro troca os valores dos papéis sem mexer nos componentes.
- 2026-11-24 — Fusões aprovadas: `zinc-800` vira `foreground`, `zinc-500` de borda vira `border-control`, `indigo-200` de borda vira `accent-border`; o vermelho cheio dos botões destrutivos passa a usar o `--destructive` (`#dc2626`) — um valor por papel.
- 2026-11-24 — Tema escuro desenhado no canvas da fatia 8 (pranchas 8.1 a 8.14) — os componentes não mudam, só os valores dos papéis dentro de `.dark`.
- 2026-11-24 — Escolha Claro, Escuro ou Sistema no menu da conta, padrão Sistema, guardada no navegador; sem login segue o navegador ou o sistema operacional — sem coluna nova no banco e sem piscar na entrada.
- 2026-11-24 — Fundo escuro em zinco (`#121214` a `#27272c`), nunca preto puro; a superfície sobe um degrau por camada (página, coluna, card, popover) — profundidade sem sombra pesada.
- 2026-11-24 — Etiquetas no escuro com fundo tingido escuro e texto claro da mesma cor; cores de identidade dos workspaces não mudam — a etiqueta continua reconhecível nos dois temas.
- 2026-11-24 — Novo papel `brand-fg` (claro `#4f46e5`, escuro `#a5b4fc`) para links, ícones e checks; texto em `brand-strong` e `brand-deep` passa a `accent-foreground` — o indigo cheio não lê como texto sobre fundo escuro.
- 2026-11-24 — A prévia do quadro na entrada usa os tokens de etiqueta (UX roxo, API verde, Front azul) e o número das colunas em branco 70% — sem classes de paleta, legível nos dois temas.
- 2026-11-24 — Hover de item em menu e popover afunda para `muted` também no escuro, e as variantes `dark:` geradas pelo shadcn ficam como vieram — mesma regra nos dois temas, arquivos gerados intocados.
- 2026-11-24 — Barra lateral desenhada no canvas da fatia 8 (pranchas 8.15 a 8.24), opção C da rodada de opções — escolha do João entre três direções.
- 2026-11-24 — Dentro do workspace não há cabeçalho: a barra ocupa a altura toda com logo, seletor de workspace, quadros, Membros, Configurações e a conta no rodapé; o início mantém o cabeçalho — o quadro ganha 56px de altura e tudo do workspace fica num lugar só.
- 2026-11-24 — Recolhida (botão de painel ou tecla `[`), a barra vira um trilho de 56px; o ícone Quadros abre a lista num popover — trocar de quadro continua a um clique sem reabrir a barra.
- 2026-11-24 — Abaixo de 1024px, uma faixa de 56px com botão de menu e workspace abre a barra como gaveta; o nome do quadro fica só no título logo abaixo — uma barra fixa roubaria espaço das colunas, e o nome repetido gastaria a largura do celular.
- 2026-11-24 — Recolhida, o popover de quadros mostra a lista, o erro e o vazio, mas não cria quadro; criar fica na barra aberta e na página do workspace — o diálogo de criar não pode viver dentro de um popover que fecha ao clicar fora.
- 2026-11-24 — Membro não vê "+ Novo quadro" nem Configurações na barra; Membros leva à aba Membros — a barra só mostra o que o papel pode usar.
- 2026-11-24 — Ícone do app desenhado em https://claude.ai/artifact/FXRbLd6CJcp1tRU7tUGZ4Q, aprovado — `icon.svg`, `favicon.ico` (16, 32, 48) e `apple-icon.png` (180) saem da marca de barras, sem logo novo.
- 2026-11-24 — Ícone numa grade de 32 com barras de 4, espaço de 2, alturas 16/10/6 e margem de 8 — toda borda cai em pixel inteiro em 16, 32 e 48px; a marca fica um pouco menor que no logo de 28px (50% contra 57%).
- 2026-11-24 — Barras sem arredondamento no favicon; o `apple-icon` mantém o raio do logo — meio pixel de raio borrava o topo das barras em 16px.
- 2026-11-24 — Uma versão do ícone para navegador claro e escuro; `apple-icon` com cantos retos e fundo cheio — o quadrado indigo separa o ícone dos dois cromos, e o iOS aplica a própria máscara.
- 2026-11-24 — Sem manifest de PWA e sem imagem Open Graph por enquanto — o uso é no navegador de desktop; a prévia de link fica para uma rodada própria.
- 2026-11-25 — Erros de carregamento desenhados em https://claude.ai/artifact/Gm9kyW7aUhwRfRsHiurtcY (pranchas 11.1 a 11.3), aprovados — canvas próprio da fatia 11.
- 2026-11-25 — Falha numa página do workspace mostra o erro ao lado da barra lateral, só com "Tentar de novo" — a barra já leva aos quadros e às configurações, e um "Voltar aos quadros" apontaria para a própria página quando é ela que falha.
- 2026-11-25 — Falha fora do workspace (o layout da entrada, por exemplo) vira "Algo deu errado" em tela cheia, com fontes e tema, sem o logo nem o painel da entrada — o `error.tsx` não cobre o layout do próprio segmento, e mover a checagem de sessão para cada página custaria mais que o caso raro.
- 2026-11-25 — "Tentar de novo" das telas de erro novas tem 44px no celular e 40px a partir de `sm` — alvo de toque mínimo; as telas de erro antigas seguem com 40px.
- 2026-11-25 — E-mails desenhados em https://claude.ai/artifact/ECdeYrVh5Wd6Bb5FftPmoL (pranchas 12.1 a 12.4), aprovados — canvas próprio da fatia 12.
- 2026-11-25 — Marca dos e-mails: as três barras em células com cor de fundo, ao lado de "Kanbanary" em texto — aparece mesmo com imagens bloqueadas e não depende de uma URL pública do app.
- 2026-11-25 — E-mails só no tema claro, com `color-scheme: light` — Gmail e Outlook invertem as cores por conta própria; a variante invertida foi conferida no canvas.
- 2026-11-25 — E-mails sem links nem botões, e o código fora do assunto e da prévia — a tela de código depende de um cookie do navegador do cadastro, link em e-mail tem cara de phishing, e o código não aparece na tela de bloqueio.
- 2026-11-25 — Cores dos e-mails são os tokens zinc e indigo em hex, e a fonte é a do sistema — clientes de e-mail não leem `oklch` nem variáveis CSS, e a Geist não carrega no Gmail nem no Outlook.
- 2026-11-25 — O e-mail de verificação termina em "Se você não criou uma conta, ignore este e-mail.", sem o prazo de 3 dias — a conta pendente deixou de expirar; um novo cadastro com o mesmo e-mail a substitui.
- 2026-11-25 — O código do e-mail tem 8 dígitos, mostrados em dois grupos de 4 separados por espaço visual (`4829 1375`); o texto puro e a cópia trazem os 8 dígitos juntos — 8 dígitos substituíram a janela de tentativas por conta, e os grupos facilitam ler e digitar.
- 2026-11-25 — A caixa do código ocupa a largura do cartão, com os dígitos centralizados, no computador e no celular — o código é o centro do e-mail, e a mesma caixa nas duas larguras dispensa a regra de celular.
- 2026-11-25 — Tela `/verify-email` desenhada no canvas da fatia 13 (https://claude.ai/artifact/XtSnssDmDRLW5exph1onZW, pranchas 13.1 a 13.4, claro e escuro): mesmo layout do login, campo único com teclado numérico, código enviado só pelo botão, reenvio com contagem na mesma largura e "Usar outro e-mail" levando a `/sign-in` — segue as telas de entrada e evita as caixinhas, que atrapalham colar e o leitor de tela.
- 2026-11-25 — Telas de "Esqueci a senha" desenhadas no canvas da fatia 14 (https://claude.ai/artifact/LJf4wocJmG26Rdq9r8f1mm, pranchas 14.1 a 14.6, claro e escuro) — mesmo layout das telas de entrada; o código reaproveita o formulário do `/verify-email`.
- 2026-11-25 — "Esqueci a senha" fica na linha do rótulo Senha e leva o e-mail digitado — o `TextField` ganhou um espaço opcional à direita do rótulo, só usado no login por enquanto.
- 2026-11-25 — `/reset-password` mostra o código ou a senha nova conforme o cookie, e o texto do código diz "Se houver uma conta" — uma rota a menos, e a tela não revela se a conta existe.
- 2026-11-25 — A senha nova avisa que as outras sessões serão encerradas — explica por que outro aparelho pede login de novo.
- 2026-11-25 — Texto tem no mínimo 13px; só etiquetas e contadores podem ter 12px — a referência pede evitar texto pequeno, e etiquetas e contadores precisam caber no card e na coluna.
- 2026-11-25 — Sem preferência de densidade por enquanto — quadros de times pequenos têm poucos cards, e um modo compacto dobraria as versões do card nos dois temas.
- 2026-11-26 — Telas de convite desenhadas no canvas da fatia 15 (https://claude.ai/artifact/E894WS7A1kDnbWz6WUePhz, pranchas 15.1 a 15.8, claro e escuro), aprovadas — `/invite` usa a casca das telas de entrada, fora do grupo `(auth)`, porque abre com ou sem sessão.
- 2026-11-26 — Sem sessão, "Criar conta" é a ação principal do convite e "Entrar" a secundária — o caso comum é quem ainda não tem conta, e a tela não pode revelar se o e-mail já tem.
- 2026-11-26 — Aviso do convite: faixa na cor de destaque acima do título de entrar, criar conta e confirmar o e-mail, com "Seguir sem o convite" — lembra por que a pessoa está ali e dá uma saída. No cadastro, o e-mail vem travado, em cinza com cadeado.
- 2026-11-26 — O e-mail do convite tem um botão "Ver convite" e o endereço em texto embaixo, exceção à regra dos e-mails sem links — o convite precisa abrir em outro navegador ou aparelho, e não traz código.
- 2026-11-26 — "Convites pendentes" fica entre "Convidar" e a lista de membros, que ganha o título "Membros"; some quando vazio; revogar não pede confirmação — convidar de novo desfaz o engano. A linha começa pelo prazo ("Vence em 6 dias · enviado por…"), que é o que importa quando o texto é cortado.
- 2026-11-26 — Página `/account` desenhada no canvas da fatia 16 (https://claude.ai/artifact/3ZwoX5NK5dGgN6JXViQttf, pranchas 16.1 a 16.5), aprovada — três cartões (Nome, Senha, E-mail) numa coluna de 672px, com o cabeçalho do início; entra pelo item "Conta" do menu da conta, marcado quando a página está aberta.
- 2026-11-26 — A troca de e-mail acontece dentro do próprio cartão, em dois passos (e-mail novo e senha, depois o código), e volta ao passo do código ao recarregar — sem rota nova, e quem saiu no meio continua de onde parou.
- 2026-11-26 — Dentro de um cartão, o passo do código põe "Reenviar" e "Usar outro e-mail" à esquerda e "Confirmar" à direita; as telas de entrada mantêm o botão na largura toda e os links embaixo — o mesmo formulário com duas disposições, para os erros e o reenvio ficarem num lugar só.
- 2026-11-26 — O código errado mostra uma só mensagem, "Código inválido ou vencido. Peça um novo.", e não as tentativas restantes do canvas — igual às outras telas de código.
- 2026-11-26 — Prazo no card desenhado no canvas da fatia 17 (https://claude.ai/artifact/69GUz4Hss9diKNZjCCktZY, peças 17.0 e telas 17.1 a 17.5, claro e escuro), aprovado — o prazo é um dia, sem hora, comparado com o dia de quem vê; "Concluído" é uma marca do card, separada da coluna.
- 2026-11-26 — No card do quadro, o selo de prazo vem primeiro na linha de baixo, com a forma da etiqueta: neutro, "Hoje" em destaque, atrasado em vermelho e "✓ Concluído" em verde no lugar da data. Os tokens `success-fg` e `success-bg` entram para o verde.
- 2026-11-26 — No diálogo, Prazo e Concluído ficam entre Responsável e Etiquetas. O campo de prazo é o botão de propriedade do responsável; a data atrasada lê "24 nov 2026 · atrasado" e a de hoje "Hoje, 26 nov". A caixa "Concluído" é o checkbox de 16px do filtro, sem rótulo de linha.
- 2026-11-26 — O calendário abre em popover sob o campo no desktop e dentro do diálogo, em largura total e com dias de 40px, no celular. Escolher um dia salva e fecha; não há atalhos; a semana começa no domingo; um "×" ao lado do campo remove o prazo.
- 2026-11-26 — O filtro ganha o grupo "Prazo", de escolha única, entre Responsável e Etiquetas: Qualquer prazo, Atrasados, Vencem em 7 dias e Sem prazo. Todo membro edita prazo e conclusão, então não há estado só leitura.
- 2026-11-26 — Comentários no card desenhados no canvas da fatia 18 (https://claude.ai/artifact/TBdShY7xnJkdRDnmtwMWcU, telas 18.1 a 18.4, claro e escuro), aprovados — texto puro, sem formatação nem menções.
- 2026-11-26 — A seção "Comentários" fica entre a descrição e a linha "Excluir card / Mover para": o campo no topo, o mais novo primeiro e "Ver anteriores" no fim. Sem rolagem própria: o diálogo inteiro rola — quem abre o card vê o último comentário sem rolar, e duas áreas de rolagem uma dentro da outra prendem a roda e o dedo.
- 2026-11-26 — Comentar não é otimista: o texto fica no campo, só leitura, com o spinner no botão até a action terminar. Ctrl/⌘+Enter envia e Enter quebra a linha; um rascunho ou uma edição não enviados usam o aviso "Descartar as alterações?" da descrição.
- 2026-11-26 — A data do comentário é "hoje, 18h30", "ontem, 9h12" ou "20/11, 18h30", com o ano só fora do ano atual — sem "há 5 min", para o texto não mudar sozinho com a tela aberta.
- 2026-11-26 — "Editar" e "Excluir" ficam no cabeçalho do comentário, sempre visíveis; no celular descem para baixo do texto. O autor edita e exclui; ADMIN e OWNER só excluem os dos outros. Excluir pede confirmação.
- 2026-11-26 — No card do quadro, o número de comentários vem com o ícone `MessageSquare` em 12px ao lado do avatar e some quando é zero.
- 2026-11-26 — Só um comentário fica em edição por vez (tela 18.5 do canvas da fatia 18, aprovada). "Editar" em outro comentário fecha a edição atual quando ela não mudou; com alteração pendente, pede "Descartar as alterações?" — "Continuar editando" volta ao campo e "Descartar" abre a outra edição. Enquanto uma edição salva, os outros "Editar" ficam desabilitados. O rascunho do campo novo não é afetado.
- 2026-11-26 — O link do convite é `/invite#<token>`: o token fica fora do log de acesso, e o navegador busca a prévia. Enquanto carrega, um esqueleto do tamanho da tela de convidado; depois de 2 s, a linha de baixo vira "Ainda carregando o convite…".
- 2026-11-26 — Se a prévia do convite não carrega, a tela diz "Não foi possível carregar o convite" com "Tentar de novo", no layout de "Este convite não vale mais", e não chama de inválido um link que pode estar certo. Sem token ou com token mal formado, vale a tela "Este convite não vale mais"; o token só viaja no fragmento (`/invite#<token>`), e `/invite/<token>` responde 404 para o token não ir ao log de acesso.
- 2026-11-27 — Checklist no card desenhado no canvas da fatia 20 (https://claude.ai/artifact/L3Xao52jTjXB43e3xr7xf1, telas 20.1 a 20.4, claro e escuro), aprovado — um checklist sem nome por card, até 50 itens de uma linha.
- 2026-11-27 — O diálogo do card passa a ter 960px e duas colunas no desktop: à esquerda propriedades, descrição, checklist e "Excluir card / Mover para"; à direita, em 360px, "Comentários" (e o histórico da fatia 21). Cada coluna rola sozinha, lado a lado, e o título fica fixo; abaixo de 1024px volta a ser uma coluna que rola inteira. Substitui a rolagem única da fatia 18 — com o checklist no meio, os comentários iam para baixo da dobra em 1440×900.
- 2026-11-27 — Na coluna de comentários, "Editar" e "Excluir" ficam abaixo do texto, como no celular — no cabeçalho, eles cortavam o nome do autor em 360px.
- 2026-11-27 — A seção "Checklist" vem logo após a descrição, com "3/7" e uma barra fina; tudo concluído deixa número e barra nas cores de sucesso. Cada item tem alça, checkbox de 16px, texto (riscado em `fg-muted` quando concluído) e um "×" sempre visível. Excluir item não pede confirmação; concluídos continuam na lista.
- 2026-11-27 — A alça do item é um botão: o mouse arrasta, e Enter ou um toque abrem "Mover para cima / Mover para baixo" — teclado e toque reordenam sem arrastar.
- 2026-11-27 — Adicionar e editar item esperam o servidor, com o campo só leitura e o spinner no botão; marcar, mover e excluir são otimistas e, se falharem, voltam e mostram "Não foi possível salvar. Tente de novo." na linha ao lado de "Adicionar item". O campo de adicionar continua aberto depois de salvar; Enter envia, Esc fecha.
- 2026-11-27 — Com 50 itens, "Adicionar item" fica desabilitado com "Limite de 50 itens" ao lado. Enquanto o checklist carrega, o esqueleto tem tantas linhas quanto o total já conhecido pelo quadro.
- 2026-11-28 — Quando marcar, mover ou excluir falha, a linha ao lado de "Adicionar item" mostra a mensagem que o servidor devolveu (sem permissão, o checklist mudou, o item não existe mais); "Não foi possível salvar. Tente de novo." fica para quando a action nem responde. Substitui a mensagem única de 2026-11-27.
- 2026-11-28 — Ao chegar em 50 itens, o campo de adicionar vazio fecha e dá lugar ao botão desabilitado com o limite; um campo com texto digitado continua aberto.
- 2026-11-28 — Depois de adicionar um item, o foco volta ao campo, também quando o envio foi pelo botão. Quando o item adicionado é o 50º e o campo fecha, o foco vai para o texto do item novo. O campo abre sempre limpo, sem erro de uma tentativa anterior.
- 2026-11-28 — Quando adicionar ou editar um item termina, o foco só volta ao checklist se ainda está no formulário enviado ou se ficou sem lugar (na página ou no próprio diálogo). Se a pessoa já foi para outro campo enquanto o item salvava, o foco fica onde ela pôs. Completa a decisão acima.
- 2026-11-28 — Se marcar, mover ou excluir um item falha depois de o card fechar ou de outro card abrir, a falha aparece num toast: a linha ao lado de "Adicionar item" já não está na tela.
- 2026-11-28 — Quando o servidor recusa um item novo por um motivo que não é de validação (o limite de 50 atingido por outra sessão, por exemplo), a lista recarrega junto com a mensagem, e o campo continua aberto com o texto digitado.
- 2026-11-27 — No card do quadro, o progresso do checklist vem com o ícone `ListChecks` em 12px e "3/5" antes do número de comentários; "5/5" usa `success-bg` e `success-fg`; some quando o card não tem itens.
- 2026-11-27 — Histórico do card desenhado no canvas da fatia 21 (https://claude.ai/artifact/1W6twkK5RGZRXrQ2Xoy82T, telas 21.1 a 21.3, claro e escuro), aprovado.
- 2026-11-27 — A coluna direita do diálogo ganha as abas "Comentários" (com o número) e "Histórico", no visual das abas das configurações; o diálogo abre em Comentários. No celular, as abas ficam no lugar da seção de comentários — juntar comentários e eventos num feed só pediria duas listas paginadas numa, e esconderia os comentários.
- 2026-11-27 — O histórico carrega na primeira vez que a aba abre e recarrega sem esqueleto depois de uma mudança feita no próprio diálogo. Falha ao carregar mostra "Não foi possível carregar o histórico." com "Tentar de novo" dentro da aba; falha em "Ver anteriores" mostra a mensagem ao lado do botão.
- 2026-11-27 — Cada evento é um ícone de 28px numa linha do tempo, a frase com os nomes em destaque e a data no formato dos comentários; concluir usa `success-bg`/`success-fg`. Sem avatar: o ícone diz o que mudou e o nome já está na frase. Quem fez a mudança aparece como "Você" quando é a própria pessoa.
- 2026-11-27 — Renomear mostra o título antigo riscado e o novo, até 2 linhas cada; editar a descrição não mostra o texto. Card sem eventos (de antes da fatia 21) mostra "Nenhuma alteração registrada ainda." As frases usam `text-wrap: pretty`.
- 2026-11-27 — "assumiu o card" aparece quando o nome do responsável é igual ao de quem atribuiu: os eventos guardam só nomes, então dois membros com o mesmo nome podem fazer uma atribuição parecer que a pessoa assumiu o card. Aceito como limitação conhecida.
- 2026-11-30 — Anexos no card desenhados no canvas da fatia 22 (https://claude.ai/artifact/CTej68hNWcRqnbZezhjttJ, telas 22.1 a 22.3, desktop e celular, claro e escuro), aprovados — até 20 arquivos de até 10 MB por card: imagens (PNG, JPEG, WebP, GIF), PDF, texto, CSV, Office (docx, xlsx, pptx) e ZIP.
- 2026-11-30 — No card do quadro, o ícone `Paperclip` em 12px e o número de anexos vêm depois do checklist e dos comentários; somem sem anexos, e envios ainda pendentes não contam.
- 2026-11-30 — A seção "Anexos" vem logo depois do checklist, na coluna esquerda do diálogo (no celular, entre o checklist e as abas). Cada linha tem miniatura de 44px para imagens ou o ícone do tipo, o nome cortado no meio com a extensão sempre visível, "tamanho · quem · quando" e os botões Baixar e ×. Clicar na miniatura abre a imagem numa aba nova; Baixar baixa o arquivo. No celular, os alvos têm 44px e a linha de tamanho, autor e data quebra em duas em vez de cortar a data.
- 2026-11-30 — "Anexar arquivo" aceita vários arquivos de uma vez; cada um ganha uma linha no fim da lista com barra de progresso e Cancelar, depois "Finalizando…" enquanto o servidor confere o arquivo. A dica "Imagens, PDF, Office, texto e ZIP, até 10 MB" fica ao lado do botão e, com 20 anexos, dá lugar a "Limite de 20 anexos" com o botão desabilitado. Sem arrastar e soltar nesta fatia.
- 2026-11-30 — Tamanho e tipo são conferidos na escolha, sem enviar nada: a mensagem fica ao lado do botão. Um envio que falha fica na linha com "Tentar de novo" e ×; card que ficou cheio por outra pessoa não oferece nova tentativa, a não ser na linha cuja confirmação ficou sem resposta, porque é ela que descobre se o arquivo já entrou.
- 2026-11-30 — Se a confirmação de um envio fica sem resposta, "Tentar de novo" relê a lista do card antes de reenviar: se o arquivo está lá, a linha vira o anexo; se não, o envio recomeça. Uma linha cujo arquivo a lista já mostra some sozinha — reenviar às cegas anexaria o mesmo arquivo duas vezes.
- 2026-11-30 — Exceção ao "Descartar as alterações?": fechar o card durante "Finalizando…" não pergunta nada, porque o arquivo já está no bucket e só falta a confirmação; se a confirmação falhar depois, um toast diz que o arquivo não foi anexado (ou que não deu para saber) — a linha já não está na tela.
- 2026-11-30 — Quando o foco fica sem lugar depois de excluir um anexo, cancelar um envio ou tirar uma linha com falha, ele vai para o primeiro botão da linha vizinha, senão para "Anexar arquivo", senão para o título "Anexos". Com o card cheio, o aviso de falha aparece ao lado de "Limite de 20 anexos.", sem esconder o limite.
- 2026-11-30 — Excluir um anexo pede confirmação ("Excluir anexo?"). O × aparece para quem enviou e para admin e dono, como nos comentários. Fechar o card enquanto um arquivo ainda está sendo enviado usa o "Descartar as alterações?" que já existe, dizendo qual envio será cancelado.
- 2026-11-30 — O histórico ganha "anexou X" e "excluiu o anexo X".
- 2026-12-04 — Excluir a conta e transferir posse desenhados no canvas da fatia 24 (https://claude.ai/artifact/W1M5QvCAj4pznoNKMV84bx, telas 24.1 a 24.5, claro e escuro, diálogo também no celular), aprovados.
- 2026-12-04 — `/account` ganha um quarto bloco, "Excluir a conta", no molde do "Excluir workspace"; o subtítulo da página vira "Nome, senha, e-mail e exclusão da conta.". O diálogo lista "Você é o único dono" (bloqueia, com link para Membros), "Excluídos com a conta" e "Você sai de"; grupo vazio some e a lista rola dentro do diálogo. Confirmar pede a senha atual; com bloqueio não há campo de senha e só resta "Fechar".
- 2026-12-04 — "Algo mudou nos seus workspaces" aparece no topo do diálogo, com as listas já atualizadas e a senha mantida. Depois de excluir, a página carrega `/sign-in?conta=excluida` como documento novo, com uma faixa neutra "Sua conta foi excluída."; com convite lembrado, só essa faixa aparece, porque o convite era da conta excluída.
- 2026-12-04 — "Tornar dono…" é o último item do seletor de papel, depois de um separador, e só a pessoa dona o vê. O diálogo pede o nome do workspace, tem título neutro em gênero ("Passar a posse de X para Y?") e o botão "Transferir posse" é da cor da marca, porque nada é apagado.
- 2026-12-05 — Busca no quadro desenhada no canvas da fatia 25 (https://claude.ai/artifact/JfuumQYQp8TW2kErU16WGp, telas 25.1 a 25.4, desktop e celular, claro e escuro), aprovada.
- 2026-12-05 — No desktop, o campo "Buscar cards" fica logo antes do "Filtrar", com lupa à esquerda e × para limpar; Esc também limpa. No celular, uma lupa de 44px antes do "Filtrar" abre o campo (44px, texto de 16px, × de 44px) no lugar do nome do quadro, que continua como h1 para leitor de tela; enquanto há texto o campo fica aberto, e o × limpa e devolve o nome.
- 2026-12-05 — Larguras: abaixo de 768px vale o padrão do celular com a lupa; de 768px a 1280px o campo tem 192px, a frase do arraste some e a falha vai para uma linha abaixo do cabeçalho; a partir de 1280px o campo tem 240px, com a frase do arraste e a falha no lugar dela. Com 240px, frase, "Limpar filtros" e "Filtrar" juntos não cabem ao lado do nome do quadro abaixo de 1280px.
- 2026-12-05 — Os títulos filtram a cada tecla; a partir de 2 caracteres, a busca nas descrições sai 300 ms depois, e um spinner ocupa o lugar do × enquanto ela não responde, sem mudar o tamanho do campo. Card achado pela descrição aparece como os outros, sem destaque.
- 2026-12-05 — Falha na busca nas descrições: "Não deu para buscar nas descrições." com "Tentar de novo", e os títulos continuam filtrando.
- 2026-12-05 — Com busca, o arraste fica desligado: "Limpe a busca para arrastar cards." ou "Limpe a busca e os filtros para arrastar cards.". "Limpar filtros" não mexe na busca, e não há atalho de teclado para abrir o campo.
- 2026-12-05 — Sem resultado, as colunas ficam com "0 de N" e o vazio do sistema aparece abaixo delas, com "Nenhum card com “…”", a explicação de onde a busca olha e "Limpar busca" (mais "Limpar filtros" quando há filtro); ele só aparece depois da resposta do servidor, para não piscar enquanto as descrições não chegaram.
- 2026-12-06 — Notificações desenhadas no canvas da fatia 26 (https://claude.ai/artifact/9KfN3mA3GkU9h6q9wKcfcW, peças 26.0 e telas 26.1 a 26.4, desktop e celular, claro e escuro), aprovadas.
- 2026-12-06 — O sino fica no `AppHeader` (início e conta), à esquerda do avatar; no cabeçalho da barra lateral aberta, antes do botão de recolher; na barra recolhida, logo abaixo do botão de abrir, com a lista à direita; e no canto direito da faixa do celular, com 44px. A gaveta do celular não repete o sino.
- 2026-12-06 — O número das não lidas fica sobre o canto do ícone, com um anel da cor do fundo, de 1 a 9 e depois "9+", sem mudar o tamanho do botão; some sem não lidas e não aparece antes da primeira contagem. O nome para leitor de tela é "Notificações" ou "Notificações, 4 não lidas".
- 2026-12-06 — A lista é um popover de 400px com o topo fixo ("Notificações" e "Marcar todas como lidas") e a lista rolando até 560px; no celular ocupa a largura da tela menos 16px de cada lado, até 70% da altura. Carregando, vazia ou com falha, a lista tem no mínimo 360px, para a troca de estado não fazer o popover pular.
- 2026-12-06 — Cada item tem o ícone de 28px do histórico do card, a frase do histórico com os nomes em destaque, o título do card em até 2 linhas e "Workspace · Quadro · data", em que só workspace e quadro são cortados e a data fica sempre inteira. Os avisos de prazo usam `CalendarClock`: neutro para "Vence amanhã", destaque para "Vence hoje" e vermelho para "Venceu em 3 dez".
- 2026-12-06 — Não lida tem um ponto indigo e o título em `foreground`; lida perde o ponto e desce um tom. O lugar do ponto fica reservado, para a linha não mexer ao ser marcada.
- 2026-12-06 — A lista aberta não muda sozinha: o número do sino atualiza e os itens novos aparecem ao reabrir. "Marcar todas como lidas" é otimista, fica desabilitado sem não lidas e, se falhar, os pontos voltam com "Não foi possível marcar. Tente de novo." sob o topo. Clicar num item fecha a lista e abre o card na hora, marcando como lido em paralelo e sem mensagem se falhar.
- 2026-12-06 — Falha ao carregar a lista mostra "Não foi possível carregar as notificações." com "Tentar de novo"; falha em "Ver anteriores" mostra a mensagem ao lado do botão; falha na contagem mantém o último número e tenta no minuto seguinte, sem mensagem.
- 2026-12-08 — Desligar notificações desenhado no canvas da fatia 28 (https://claude.ai/artifact/Q38zz4vYFhPEYoFDmkww5L, peça 28.0 e telas 28.1 a 28.6, desktop e celular, claro e escuro), aprovado.
- 2026-12-08 — Peça nova: o Switch do shadcn (Base UI), trilho de 36×20 e bolinha de 16px que desliza em 150ms (sem movimento com movimento reduzido). Desligado: trilho `muted-foreground`; ligado: trilho da marca. O hover só escurece o trilho, apertar alarga a bolinha para 20px, o anel de foco só vem do teclado, e salvando fica a 60% com `aria-busy`, sem aceitar clique. Espaço e Enter alternam.
- 2026-12-08 — Cada grupo é uma linha inteira clicável: nome em 14px/500, descrição em 13px apagada e o switch no alto, à direita; no celular a linha tem no mínimo 44px. O nome é o nome acessível do switch e a descrição entra por `aria-describedby`.
- 2026-12-08 — O bloco "Notificações" fica entre "E-mail" e "Excluir a conta", com "Escolha o que chega no sino. Vale para todos os seus workspaces." e a nota "Desligar não apaga o que já está no sino." O título e a âncora `#notificacoes` ficam fora do Suspense; só as linhas carregam, com um esqueleto de 4 linhas da mesma altura. O subtítulo da conta passa a "Nome, senha, e-mail, notificações e exclusão da conta."
- 2026-12-08 — Salvar é otimista e só trava o switch clicado, sem aviso de sucesso. Se falhar, o switch volta ao estado salvo e a nota dá lugar a "Não deu para salvar “<grupo>”. Tente de novo." em vermelho, que some no próximo clique; o lugar da nota reserva duas linhas no celular, para nada pular. Com duas abas, vale a última gravação.
- 2026-12-08 — O topo da lista do sino ganha uma engrenagem depois de "Marcar todas como lidas", com "Configurar notificações" no nome e na dica, 32px no desktop e 44px no celular, em todos os estados da lista. O clique fecha a lista e abre `/account#notificacoes`, rolada com 24px de folga e o foco no título do bloco; já na conta, rola e põe o foco no título do mesmo jeito.
- 2026-12-08 — O Switch chegou ao código pelo `craft-sync` (exportação): o `src/components/ui/switch.tsx` do shadcn fica como veio, e o tamanho, as cores por papel e os estados aprovados ficam em regras `[data-slot="switch"]` sem camada no `globals.css`, como já acontece com dialog e skeleton. O `design-sync.json` marca o Switch como desenhado.
- 2026-12-08 — O guia antigo (canvas QQ4ykQ…) não existe mais. Decisão do João: um guia novo, https://claude.ai/artifact/A6TYM6WYKng2cUs8xQVBqZ, por enquanto só com o Switch (claro e escuro, valores do código), e o `design-sync.json` aponta para ele.
- 2026-12-09 — Busca entre quadros desenhada no canvas da fatia 29 (https://claude.ai/artifact/VdrwD3Tpt8tXrhpHqcAzCE, telas 29.1 a 29.5, desktop e celular, claro e escuro), aprovada.
- 2026-12-09 — A `/search` fica fora dos workspaces, como a conta: `AppHeader`, coluna de 672px, "Buscar" e "Cards de todos os seus workspaces, dos mais novos para os mais antigos.". O campo tem lupa à esquerda, × "Limpar busca" e nenhum botão: Enter busca e põe o texto em `?q=`. Sem `q`, o campo já vem em foco.
- 2026-12-09 — A linha sob o campo tem altura fixa (duas linhas reservadas no celular): "Busca no título e na descrição dos cards. Aperte Enter para buscar." ("Toque em Buscar no teclado." no celular). Com 1 caractere ou mais de 100, ela fica vermelha com um ponto, "Digite de 2 a 100 caracteres para buscar.", o campo ganha borda de erro e o banco não é consultado.
- 2026-12-09 — Estados: sem busca, o vazio "Busque em todos os seus workspaces"; carregando, 6 linhas de esqueleto; sem resultado (também para quem não tem workspace), "Nenhum card com “…”" com "Limpar busca", que volta à `/search` com o campo em foco; falha, "Não foi possível buscar os cards." com "Tentar de novo". Vazio, sem resultado e falha têm no mínimo 382px, a altura do esqueleto.
- 2026-12-09 — Cada resultado é um link para o card no quadro: título em até 2 linhas, sem riscar quando concluído, e a linha "✓ Concluído · quadradinho de 16px do workspace · Workspace · Quadro · Coluna", em que só workspace e quadro são cortados. No celular a linha quebra em até 2. Card achado pela descrição não mostra trecho.
- 2026-12-09 — 20 resultados por vez; "Ver mais" fica centrado abaixo da lista, com a mesma largura em "Carregando…", e leva o foco ao primeiro card novo. Falha mostra "Não foi possível carregar." ao lado do botão, que continua clicável; sessão expirada recarrega a página e vai para o login. Voltar de um card mostra a mesma busca com tudo o que já estava carregado; buscar de novo, mesmo a mesma palavra, recomeça pelos 20 mais novos, e o foco continua no campo.
- 2026-12-09 — Entradas: no `AppHeader` do desktop, um campo "Buscar cards" de 240px antes do sino, que não busca enquanto digita e some na própria `/search`; no celular, uma lupa de 44px abre o campo no lugar do logo, com × "Fechar a busca" e Esc. Na barra lateral (e na gaveta do celular), "Buscar" logo abaixo do seletor de workspace; na barra recolhida, a lupa com dica. Sem atalho de teclado.
- 2026-12-10 — Prévia de link desenhada no canvas da fatia 30 (https://claude.ai/artifact/XmwydMAa6apyFP4M5LCZx4, 30.1 a imagem e 30.2 como ela aparece), aprovada. Uma imagem só, de 1200×630, para todos os links, sem nome de workspace nem de quadro.
- 2026-12-10 — A imagem é o painel indigo do login: fundo da marca, a marca de barras invertida (quadrado branco, barras indigo) e "Kanbanary" em Geist 84px/600, a frase "Quadros, colunas e cards / para times pequenos" em 36px/500 em duas linhas, e as três colunas do quadro de exemplo do login cortadas pela borda de baixo. Marca, nome e frase ficam no centro, para caber no corte quadrado de 630×630 do WhatsApp e do iMessage; na miniatura de 120px, marca e nome ainda se leem e a frase vira textura.
- 2026-12-10 — No código (`src/app/opengraph-image.tsx`), as cores `oklch` das etiquetas e dos avatares vão em hexadecimal, porque o `ImageResponse` não entende `oklch`, e o Geist 500 e 600 vem de `src/assets/fonts`, porque o `next/og` traz só o 400. Os cards concluídos saem em 500, e não em 400, já que só esses dois pesos estão carregados. Texto alternativo: "Kanbanary: quadros, colunas e cards para times pequenos."
- 2026-12-11 — A barra do navegador e do app instalado segue o tema: `#ffffff` no claro e `#232328` no escuro, as cores do cabeçalho (`--card`). O `viewport` do Next não lê variável CSS, então `src/lib/theme-colors.ts` espelha o `--card`; quem mudar o `--card` muda os dois.
- 2026-12-11 — Ícones do app instalado em `public/icons/` (canvas https://claude.ai/artifact/NxFzYxA1VBRu2Lzi41fPLh): `icon-192.png` e `icon-512.png` (purpose any) são o quadrado indigo `#4f46e5` inteiro, com cantos transparentes de raio 22% como o favicon; `icon-512-maskable.png` leva o indigo até a borda. As barras são as do `apple-icon.png`: caixa central de 50%, barras de 12,2% com vãos de 6,7%, alturas de 50%, 31% e 19% e cantos de 2,5%. Elas cabem no círculo seguro de 80% do maskable, então nenhuma máscara do Android corta uma barra. Escolha do João: quadrado inteiro, sem a margem dos ícones do macOS.
- 2026-12-12 — Avisos agrupados desenhados no canvas da fatia 32 (https://claude.ai/artifact/2oArSRjxbSeLiAWKi4mWkd, telas 32.1 a 32.3, desktop e celular, claro e escuro), aprovados.
- 2026-12-12 — A frase do aviso agrupado traz os nomes e o total: "Ana fez 4 mudanças", "Ana e Bruno fizeram 3 mudanças", "Ana, Bruno e Carla fizeram 5 mudanças" e, a partir de quatro pessoas, "Ana, Bruno e mais 2 fizeram 9 mudanças", na ordem da primeira mudança de cada um. O total conta todas as mudanças, mesmo acima das 20 guardadas.
- 2026-12-12 — Depois do título do card, a linha "Última:" repete a frase do histórico da última mudança, em 13px e até 2 linhas, com o nome de quem fez; com uma pessoa só no grupo, sem repetir o nome. Ícone, cor e data são os da última mudança; lido, não lido, hover e foco ficam como no aviso sozinho, para o grupo não parecer outro tipo de item.

## Perguntas abertas

- Button, TextField, RoleMenu, RoleBadge, WorkspaceTile, Toaster e ConfirmDialog continuam marcados como desenhados no `design-sync.json`, mas estavam só no guia antigo, que sumiu. Redesenhá-los no guia novo ou marcá-los como só no código?

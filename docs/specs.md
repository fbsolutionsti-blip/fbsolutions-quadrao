# FB Solutions — specs e todos

Sistema de quadros no estilo Trello para duas pessoas (dev + chefe). Diferencial: o chefe fala no microfone e a IA transforma a fala em cartões bem redigidos.

## Stack

- **Next.js** (App Router) + TypeScript, deploy na **Vercel** do chefe.
- **Supabase** (Postgres) com **Drizzle ORM**. O Supabase será um projeto próprio da FB Solutions.
- **Sessão própria**: cookie JWT (`jose`, httpOnly) + senha com `bcryptjs`. Escolhido no lugar do Auth.js por ser pouco código para 2 usuários e sem dependência beta.
- **dnd-kit** para arrastar cartões e colunas.
- **Claude API** (`@anthropic-ai/sdk`) para organizar o texto falado.
- Voz para texto: **Web Speech API do navegador** (pt-BR). A Claude não transcreve áudio; ela só recebe o texto.

## Escopo da v1

### Login

- Só 2 usuários, criados por script de seed (`pnpm seed:user`). Não há cadastro público.
- Papéis: `chefe` e `dev`. Os dois veem e editam as tarefas. Só o **chefe** mexe nas Configurações (empresas, colunas, etiquetas); a API recusa (403) para o dev.
- Todas as rotas e APIs exigem sessão.

### Quadro

- **Um quadro só** ("Tarefas"), criado sozinho na primeira visita. Telas: login e, logo depois, o quadro. Sem lista de quadros.
- **Uma coluna por cliente:** as colunas são os próprios clientes cadastrados nas Configurações, na ordem que o chefe definir (subir/descer). A coluna "Sem cliente" só aparece quando há tarefa sem cliente. Não existe mais cadastro de colunas.
- **Status dentro da coluna:** cada coluna tem 3 seções, **A fazer**, **Fazendo** e **Feito**, com a contagem de cada uma. Status é um campo próprio da tarefa (não é etiqueta).
- **Arrastar:** para cima e para baixo muda a ordem e, ao passar para outra seção, o status; para outra coluna muda o cliente. A ordem é manual (a que a pessoa deixou). Criar, editar e excluir (arquivar, com Desfazer) cartões.
- **Nova tarefa:** o botão no pé da coluna cria a tarefa em A fazer daquele cliente e já abre a janela dela, com o título selecionado para digitar.
- Campos do cartão: título, cliente (escolhido da lista de empresas; trocar move de coluna), status (A fazer, Fazendo, Feito), descrição, responsável (um dos 2), prazo, etiquetas (escolhidas da lista, com cor), checklist.
- Ordem guardada por posição (campo numérico fracionário) dentro de cliente + status, para mover sem reescrever a coluna toda.
- Estados vazios e de erro com mensagem clara em português.

### Links e arquivos nos cartões

- Cada cartão aceita vários **links** (URL + título opcional) e vários **arquivos**.
- Arquivos ficam no **Vercel Blob em modo privado** (conta da Vercel do chefe); o banco guarda nome, tipo, tamanho e a URL interna. O download passa por `/api/files/[id]/download`, que exige login e força `attachment`. Limite de 10 MB por arquivo na v1.
- Só usuários logados enviam ou baixam; extensões executáveis são recusadas (lista curta, não checa o conteúdo).

### Laboratório de testes e MCP

- O projeto serve para testar integrações com a Claude. Previsto: expor o quadro como **servidor MCP** (`/api/mcp`, com token) com ferramentas como listar quadros, criar cartão e mover cartão, para a Claude operar o quadro. Entra depois da API base.
- Toda lógica de negócio fica em `src/server/` (sem depender do HTTP), para a API, a voz e o MCP usarem o mesmo código.

### Voz na descrição do cartão (principal)

1. Dentro do cartão, no campo Descrição, o botão **Ditar descrição** liga o microfone; a fala aparece ao vivo no campo.
2. Ao tocar em **Parar**, o texto falado vai para `POST /api/voice/polish`, que chama a Claude para redigir: mantém fatos, nomes, valores e prazos; corrige gramática, pontuação e vícios de fala; usa lista quando a pessoa citou passos. Não inventa nada.
3. O texto redigido entra na descrição (depois do que já havia) e é salvo. O botão **Usar o que foi falado** troca pela versão sem redação.
4. Se a IA falhar, o texto falado é salvo como está e aparece um aviso.
5. A criação do cartão continua por título digitado. Sem tela separada de voz.

#### Gestão (front)

- Layout em largura total: barra de filtros no topo, um espaço claro e o kanban abaixo; colunas estreitas (mín. 272px) para caber o máximo de clientes.
- **Cartão:** faixa à esquerda e nome da empresa na cor dela. Tarefa atrasada ganha contorno **vermelho-sangue** forte (2px); as outras ficam normais.
- Filtros numa barra só: busca + 3 listas do mesmo tamanho (Responsável, Cliente, Prazo) + "Limpar" quando há filtro ligado, e a contagem "x de y tarefas". Tarefa em **Feito** não entra em atraso. O filtro Cliente mostra só a coluna daquele cliente.
  - Responsável: Todos, Minhas tarefas, o outro usuário, Sem responsável.
  - Cliente: Todos, cada empresa, Sem cliente.
  - Prazo: Qualquer prazo, Atrasadas (n), Próximos 7 dias (n), Sem prazo.

#### Concluir, fechar semana e histórico (os dois usuários)

- **Concluir uma tarefa:** na seção Feito, cada tarefa tem "Concluir" (no pé do cartão e na janela), com Desfazer. Ela sai do quadro e fica **aguardando fechamento**. A API só conclui tarefa com status Feito.
- **Fechar semana:** botão no topo. Abre a lista de todas as tarefas em Feito, agrupadas por cliente e **já marcadas**; dá para desmarcar antes de confirmar. Ao fechar, as marcadas são concluídas e, junto com as concluídas avulsas que aguardavam, entram num **registro de semana** (data, quem fechou, tarefas). Sem nada para fechar, o botão avisa e não cria registro.
- **Histórico:** botão no topo (antes "Concluídas"). Busca + filtros **Semana** (Todas, Aguardando fechamento, cada semana fechada com a data), Responsável e Cliente. Primeiro o grupo "Aguardando fechamento", depois uma seção por semana, a mais recente primeiro: "Fechada em 12 dez · por Rômulo · 9 tarefas", com o resumo por empresa (bolinha da cor + quantidade). Cada semana **abre e fecha com um clique**; aberta, mostra as tarefas **separadas por empresa**. "Aguardando fechamento" e a semana mais recente da lista já vêm abertas. Cada item mostra criada / concluída / some em. Abrir mostra a tarefa; "Reabrir" devolve para Feito do cliente dela (e tira da semana).
- **Guardado por 2 meses** a partir da conclusão; depois a tarefa é **apagada de vez**, com os arquivos do Blob (limpeza ao abrir o quadro ou o histórico; sem cron). Semana sem nenhuma tarefa restante também é apagada.

#### Configurações (só chefe)

- Botão "Configurações" no topo, visível só para o chefe; abre um painel lateral por cima do quadro (continua com 2 telas).
- **Empresas:** cadastrar, renomear, excluir. Cada empresa nasce com uma **cor sorteada entre as 8 de cliente ainda livres**; o chefe pode trocar depois, mas nunca para a cor de outro cliente (fica bloqueada na tela; a API recusa). Passou de 8 clientes (não esperado): gera uma cor aleatória que não é de cliente nem de etiqueta. Excluir tira a empresa das tarefas (ficam "Sem cliente"); pede confirmação.
- **Ordem das colunas:** subir/descer cada empresa na aba Empresas (é a ordem das colunas do quadro). Não há mais aba Colunas.
- **Etiquetas:** criar com cor (paleta de 10, sugere a próxima não usada), renomear, trocar cor, excluir (sai das tarefas; pede confirmação).
- **Cores:** duas paletas separadas, sem nenhuma cor em comum: **8 de cliente** e **10 de etiqueta** (`src/lib/colors.ts`). Cada lista só mostra as suas. Empresa nunca é vermelha (vermelho é da atrasada). Migração 0006 coloca as cores já existentes nas paletas novas.
- Na tarefa, cliente e etiquetas só escolhem do que foi cadastrado; sem cadastro, aparece o aviso de onde cadastrar.
- Tema claro e escuro automático.

## Fora da v1

- Comentários, notificações, tempo real entre os dois, app mobile, convite de novos usuários.

## LGPD

- **Dado pessoal tratado:** nome e e-mail dos 2 usuários (login); o texto falado pode citar pessoas. Finalidade: operar o quadro. Acesso: só os 2 usuários.
- **Fechamento de semana** guarda quem fechou (id do usuário, um dos 2), só para mostrar no histórico; some junto com a semana.
- **Áudio não é gravado nem enviado ao nosso servidor.** Só o texto vai à Claude API.
- Aviso na tela: no Chrome, a Web Speech API envia o áudio ao serviço de voz do Google. Se isso for um problema, trocar por Whisper/Deepgram (item futuro).
- Sem dado pessoal em logs, mensagens de erro e fixtures (usar dados fictícios).
- Segredos só em variáveis de ambiente.

## Variáveis de ambiente

`DATABASE_URL` (Supabase Transaction Pooler), `DIRECT_URL` (Supabase direto), `AUTH_SECRET`, `ANTHROPIC_API_KEY`. Nunca commitar `.env`; manter `.env.example`.

## Riscos e pontos em aberto

- **Vercel do chefe:** repositório pessoal privado + projeto no time do chefe. Pode exigir que ele conecte o GitHub ou que o repositório seja transferido/espelhado. A confirmar antes do primeiro deploy.
- A chave da Claude precisa ser confirmada (`console.anthropic.com`); assinatura do Claude.ai não vale para a API.
- Páginas sem login redirecionam pelo cliente (após a API responder 401); os dados continuam protegidos pela API.
- Web Speech API funciona bem no Chrome/Edge; no Firefox não existe.

## Todos

- [x] Criar app Next.js + TS, ESLint, Prettier (`format`, `format:check`), `typecheck`
- [x] Schema Drizzle: users, boards, columns, cards, labels, card_labels, checklist_items
- [x] Login por sessão própria (jose + bcrypt) + proteção de rotas + `pnpm seed:user`
- [x] API de quadros, colunas, cartões, checklist, links e arquivos
- [x] **(FRONT)** Arrastar e soltar cartões e colunas
- [x] **(FRONT)** Modal do cartão (campos completos, links e upload de arquivos)
- [x] **(FRONT)** Ditado na descrição do cartão + redação pela IA
- [x] `/api/voice/polish` (Claude redige a descrição)
- [x] **(FRONT)** Estados vazios, de erro e carregamento
- [x] Testes: validação do JSON da IA e cálculo de posição (rotas protegidas conferidas à mão com curl; teste automático pendente, precisa de banco de teste)
- [x] Tabela `companies` + `cards.company_id` (migra o texto de cliente já salvo para empresas)
- [x] API de empresas, etiquetas e colunas só para chefe (`requireChefe`)
- [x] **(FRONT)** Painel de Configurações (empresas, colunas, etiquetas)
- [x] **(FRONT)** Barra de filtros com 3 listas, layout centralizado e espaço antes do kanban
- [x] **(FRONT)** Nova tarefa cria e abre a janela
- [x] Cor por empresa (`companies.color`, migração 0004 dá cor às já existentes) e ordem automática por empresa/prazo (`src/lib/order.ts`, testada)
- [x] Cores sem repetir entre empresa e etiqueta; link da tarefa abre a aba certa das Configurações
- [x] Paletas separadas: 8 cores de cliente (uma por cliente, trocável) e 10 de etiqueta; migração 0006
- [x] Concluídas: `cards.completed_at` (migração 0005), concluir/reabrir, painel com filtros, limpeza após 2 meses
- [x] Quadro por cliente: `companies.position`, `cards.status` (todo/doing/done), tabela `weeks` + `cards.week_id` (migração 0007, compatível com o código antigo)
- [x] Migração dos dados: colunas atuais viram ordem das empresas (pelo nome), etiqueta "Fazendo" vira status Fazendo, concluídas viram Feito, etiquetas "A fazer"/"Fazendo" apagadas
- [x] API: `GET /api/board` com tarefas e empresas; `POST /api/cards`; PATCH com status/cliente/posição; concluir só em Feito; `POST /api/weeks` (fechar semana); `GET /api/done` com semanas; ordem das empresas
- [x] **(FRONT)** Colunas = clientes com 3 seções, arrastar entre seções/colunas com ordem manual, Concluir em Feito
- [x] **(FRONT)** Fechar semana (lista marcada, desmarcar) e Histórico por semana
- [x] **(FRONT)** Configurações: ordem das empresas, sem aba Colunas; janela da tarefa com Status
- [x] Demo espelhando as regras novas; remover ordem automática (`order.ts`)
- [x] **(FRONT)** Histórico: filtro por semana, semanas que abrem e tarefas separadas por empresa
- [ ] Migração 0008: apagar `columns` e `cards.column_id` (depois do deploy)
- [ ] Servidor MCP em `/api/mcp` (token próprio) reaproveitando `src/server/service.ts`
- [x] `.env.example`, README com passo a passo (Neon, Vercel, chave Claude)
- [ ] Deploy na Vercel e teste real com o chefe

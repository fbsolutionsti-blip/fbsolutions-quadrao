# FB Solutions — Quadrão

Quadro estilo Trello com cartões por voz. Specs e todos: [docs/specs.md](docs/specs.md).

## Ver só o front (sem banco nem chaves)

`pnpm dev:demo` abre em http://localhost:3000 com dados de exemplo na memória do navegador (recarregar volta ao início). A redação da fala é simulada (só ajusta maiúscula e ponto); download de arquivo não funciona neste modo.

## Rodar local

1. `pnpm install`
2. Copie `.env.example` para `.env.local` e preencha:
   - `DATABASE_URL`: conexão **Transaction Pooler** do novo projeto no Supabase (porta 6543)
   - `DIRECT_URL`: conexão direta do Supabase, usada somente nas migrações
   - `AUTH_SECRET`: 32+ caracteres aleatórios
   - `ANTHROPIC_API_KEY`: chave da API em console.anthropic.com
   - `SUPABASE_URL` e `SUPABASE_SECRET_KEY`: Supabase Storage privado para os arquivos dos cartões
3. `pnpm db:migrate` cria as tabelas no Supabase.
4. `pnpm seed:user` (uma vez para cada pessoa: chefe e dev).
5. `pnpm dev`

## Guardrails

`pnpm format:check` · `pnpm lint` · `pnpm typecheck` · `pnpm test`

## API (todas exigem login, exceto `POST /api/auth/login`)

Quadro único em `/api/board`; colunas, cartões, checklist, links e arquivos em `/api/columns/...` e `/api/cards/[id]/...`; redação da descrição falada em `/api/voice/polish`. A lógica fica em `src/server/`.

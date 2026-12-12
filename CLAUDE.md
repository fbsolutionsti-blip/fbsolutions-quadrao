# FB Solutions

Quadro de tarefas (estilo Trello) para duas pessoas, com ditado na descrição do cartão. Specs: `docs/specs.md`.

## GitHub e deploy

Este projeto deve usar um repositório e uma conta Vercel próprios da FB Solutions.
Não reutilize o repositório, as credenciais ou as variáveis de ambiente do projeto de origem.

## Comandos

- `pnpm dev:demo`: front com dados de exemplo, sem banco nem chaves.
- `pnpm dev`: app real (precisa de `.env.local`, ver `.env.example`).
- Guardrails: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`.
- `pnpm db:migrate` cria as tabelas no Neon; `pnpm seed:user` cria um usuário.

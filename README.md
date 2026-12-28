# Gestão de Condomínio

Aplicativo web para gestão de um condomínio residencial, com três papéis de acesso: **ADMIN** (síndico/administrador), **FUNCIONARIO** (operação diária de avisos e ocorrências) e **MORADOR**. O ADMIN mantém unidades, moradores, usuários e papéis, publica avisos, acompanha ocorrências e controla taxas condominiais; o FUNCIONARIO acessa painel, avisos e ocorrências; o MORADOR consulta suas unidades, avisos, ocorrências e taxas e pode abrir ocorrências.

Especificação completa: [`docs/prd/condominio.md`](docs/prd/condominio.md).

## Stack

- **Next.js 16.5.3** (App Router, código em `src/`, `cacheComponents`, `partialPrefetching` e `reactCompiler` habilitados)
- **React 19.3.1** + **TypeScript 5**
- **Tailwind CSS 4** com loader `@tailwindcss/turbopack`
- **Shadcn UI** + **Radix UI** para componentes acessíveis
- **React Hook Form** + **Zod 4** para formulários e validação
- **Drizzle ORM** + **Postgres** para persistência
- **Supabase Auth** (`@supabase/ssr`) para autenticação; `src/proxy.ts` renova a sessão e protege rotas
- **ESLint 9** (flat config `eslint-config-next`) e **Jest 30** + **React Testing Library** para testes

## Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha os valores:

| Variável | Descrição |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase (Project Settings > API). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave anônima do Supabase, usada no cliente e no servidor. |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave service role, **somente no servidor** (convites/Admin API). Nunca expor no cliente. |
| `DATABASE_URL` | Connection string do Postgres (Project Settings > Database). Usada pelo Drizzle ORM e pelo Drizzle Kit. |

Os arquivos `.env*` estão no `.gitignore`; nunca versione segredos.

> **Convites de moradores:** o envio do convite por e-mail usa o `inviteUserByEmail` do Supabase Auth. Informe um e-mail real (domínio existente e que aceite receber mensagens) e mantenha o envio de e-mails configurado no Supabase Auth, respeitando os limites de envio do provedor; domínios fictícios, limites atingidos ou falhas de envio impedem a entrega do convite.

## Comandos

```bash
# Desenvolvimento
npm run dev

# Verificações de qualidade
npm run lint        # ESLint (flat config)
npm run typecheck   # tsc --noEmit

# Testes (Jest + React Testing Library)
npm test            # execução única
npm run test:watch  # modo watch

# Build e execução de produção
npm run build
npm start
```

Os testes ficam em `src/__tests__/` e cobrem sessão/autorização, helpers de data/formatação/labels/erros Zod, regras de negócio dos schemas (taxas, ocorrências, avisos, moradores e unidades), `signInAction` e o formulário de login.

## Estrutura

- `src/app/(auth)/login` — login e ações de autenticação (`sign-in`, `sign-out`)
- `src/app/(painel)/` — módulos `painel`, `unidades`, `moradores`, `usuarios`, `avisos`, `ocorrencias` e `taxas`, cada um com `page.tsx`, `_components/`, `_actions/` e `_data-access/`
- `src/lib/` — sessão/autorização (`session.ts`), Supabase server client, formatação, datas, labels, validação de erros e env
- `src/db/` — schema Drizzle e conexão preguiçosa com o banco
- `src/components/` — componentes compartilhados (UI Shadcn e diálogos)
- `src/proxy.ts` — renovação de sessão e proteção de rotas

## Banco de dados

O schema fica em `src/db/schema.ts` e a configuração do Drizzle Kit em `drizzle.config.ts` (que exige `DATABASE_URL`). O projeto não possui migrações versionadas em `drizzle/`; o primeiro ADMIN deve ser provisionado fora do aplicativo, conforme o PRD.

## Observação sobre versionamento

Este diretório **não está em um repositório Git no momento**. O template de pull request em `.github/pull_request_template.md` já está preparado para ser usado quando o projeto for versionado.

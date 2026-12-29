# Gestão de Condomínio

Aplicativo web para gestão de um condomínio residencial, com três papéis de acesso: **ADMIN** (síndico/administrador), **FUNCIONARIO** (operação diária de avisos e ocorrências) e **MORADOR**. O ADMIN mantém unidades, moradores, usuários e papéis, publica avisos, acompanha ocorrências e controla taxas condominiais; o FUNCIONARIO acessa painel, avisos e ocorrências; o MORADOR consulta suas unidades, avisos, ocorrências e taxas e pode abrir ocorrências.

Especificação completa: [`docs/prd/condominio.md`](docs/prd/condominio.md).

## Stack

- **Next.js 16.5.3** (App Router, código em `src/`, `cacheComponents`, `partialPrefetching` e `reactCompiler` habilitados)
- **React 19.3.1** + **TypeScript 5**
- **Tailwind CSS 4** com loader `@tailwindcss/turbopack`
- **Shadcn UI** + **Radix UI** para componentes acessíveis
- **React Hook Form** + **Zod 4** para formulários e validação
- **Drizzle ORM** + **Postgres local** para persistência e autenticação própria (`scrypt` + tabela `sessions`)
- **ESLint 9** (flat config `eslint-config-next`) e **Jest 30** + **React Testing Library** para testes

## Rodando 100% local

1. **Suba o Postgres** com Docker Compose (porta padrão `5433`, configurável via `POSTGRES_PORT`):

   ```bash
   docker compose up -d
   ```

2. **Configure o ambiente** (ajuste a porta se necessário):

   ```bash
   cp .env.example .env.local
   # DATABASE_URL=postgresql://condominio:condominio@localhost:5433/condominio
   ```

3. **Aplique o schema** no Postgres local:

   ```bash
   npx drizzle-kit push
   ```

4. **Crie o ADMIN inicial** (idempotente; opcionalmente defina `ADMIN_SEED_EMAIL` e `ADMIN_SEED_PASSWORD` no ambiente):

   ```bash
   npm run db:seed
   # padrão: admin@condominio.local / Admin@123456
   ```

   Em seguida, crie moradores/usuários em `/usuarios` ou `/moradores` informando uma senha inicial (acesso já `ATIVO`, sem envio de e-mail). O envio de convites por e-mail não está configurado no modo local.

5. **Inicie a aplicação**:

   ```bash
   npm run dev
   ```

Acesse `http://localhost:3000` e entre com as credenciais do seed.

## Variáveis de ambiente

| Variável | Descrição |
| --- | --- |
| `DATABASE_URL` | Connection string do Postgres local. Usada pelo Drizzle ORM, Drizzle Kit e seed. |
| `ADMIN_SEED_EMAIL` | E-mail do ADMIN criado por `npm run db:seed` (padrão: `admin@condominio.local`). |
| `ADMIN_SEED_PASSWORD` | Senha inicial do ADMIN criado pelo seed (padrão: `Admin@123456`, mínimo de 8 caracteres). |

Os arquivos `.env*` estão no `.gitignore`; nunca versione segredos.

## Comandos

```bash
# Desenvolvimento
npm run dev

# Banco
npx drizzle-kit push   # aplica src/db/schema.ts
npm run db:seed        # cria o ADMIN inicial se não existir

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

Os testes ficam em `src/__tests__/` e cobrem sessão/autorização, hash de senha, criação/validação/revogação de sessões, helpers de data/formatação/labels/erros Zod, regras de negócio dos schemas, `signInAction`, ações de gestão de moradores/usuários, o formulário de login e a alternância de tema claro/escuro (incluindo persistência e preferência do sistema).

## Estrutura

- `src/app/(auth)/login` — login e ações de autenticação (`sign-in`, `sign-out`)
- `src/app/(painel)/` — módulos `painel`, `unidades`, `moradores`, `usuarios`, `avisos`, `ocorrencias` e `taxas`, cada um com `page.tsx`, `_components/`, `_actions/` e `_data-access/`
- `src/lib/` — sessão/autorização (`session.ts`), hash de senha (`password.ts`), formatação, datas, labels, validação de erros e env
- `src/db/` — schema Drizzle, conexão preguiçosa e seed do ADMIN
- `src/components/` — componentes compartilhados (UI Shadcn, diálogos e alternador de tema claro/escuro)
- `src/lib/theme.ts` — script de aplicação inicial do tema (evita flash) e chave de persistência
- `src/proxy.ts` — proteção de rotas pela presença do cookie de sessão

## Banco de dados

O schema fica em `src/db/schema.ts` (inclui `profiles.password_hash` e `sessions`, com `user_id` em cascata) e a configuração do Drizzle Kit em `drizzle.config.ts` (que exige `DATABASE_URL`). O projeto não possui migrações versionadas em `drizzle/`; a aplicação do schema é feita com `drizzle-kit push` e o primeiro ADMIN com `npm run db:seed`.

## Observação sobre versionamento

Este diretório está versionado em Git; o template de pull request em `.github/pull_request_template.md` está preparado para ser usado.

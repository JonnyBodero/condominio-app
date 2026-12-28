# PRD — Gestão de Condomínio

> Tipo: PRD inicial · Data: 2026-12-28
> **Status:** Aguardando implementação
>
> <!-- Valores possíveis: "Aguardando implementação" | "Implementada". Atualize para "Implementada" quando todas as specs estiverem concluídas. -->

> **Decisões confirmadas (não são suposições):**
> - Next.js 16.5.3 com App Router, código em `src/`, preservando `cacheComponents`, `partialPrefetching` e `reactCompiler`.
> - Drizzle ORM + Postgres para persistência; Supabase Auth para autenticação; `proxy.ts` para renovação de sessão e proteção de rotas.
> - Padrão de rota do `page-rules.mdc`: `page.tsx` como Server Component, `_components/content.tsx`, `_actions/` e `_data-access/`.
> - Sem Sentry e sem SWR/React Query nesta fase inicial.
>
> **Suposições (não especificadas; a validar):** um condomínio por implantação; somente os papéis ADMIN e MORADOR; primeiro ADMIN provisionado fora do aplicativo; cadastro público desativado; morador pode ter mais de uma unidade; uma taxa não cancelada por unidade/competência; pagamento integral com baixa manual; ocorrências e avisos sem anexos; notificações automáticas fora do escopo; interface em pt-BR. Cada suposição está marcada ao longo do documento.

## 1. Visão geral

Aplicativo web para gestão de um condomínio residencial, usado por síndico/administrador e moradores. O administrador mantém unidades e moradores, publica avisos, acompanha ocorrências e controla as taxas condominiais. O morador acessa com login próprio para consultar suas unidades, ler avisos, abrir e acompanhar ocorrências e consultar suas taxas.

O produto substitui planilhas e grupos de mensagens por um canal único, com regras de acesso por papel e histórico preservado. Nesta primeira entrega o foco é o fluxo operacional dos cinco módulos (unidades, moradores, avisos, ocorrências e taxas), sem integrações financeiras ou notificações externas.

## 2. Problema que resolve

- Cadastros de unidades e moradores ficam espalhados em planilhas desatualizadas, sem garantia de unicidade ou vínculo correto.
- Avisos se perdem em grupos de mensagens e moradores não têm um local confiável para consultá-los.
- Ocorrências (manutenção, barulho, limpeza etc.) são relatadas informalmente, sem status, responsável ou histórico.
- O controle de taxas é manual, dificultando saber o que está pendente, vencido ou pago por unidade e competência.
- Falta controle de acesso: informações financeiras e cadastrais não deveriam ficar visíveis a qualquer pessoa.

## 3. Público-alvo

- **ADMIN (síndico ou administrador condominial):** profissional responsável pela operação do condomínio; usa o sistema para cadastrar, publicar, triar e controlar.
- **MORADOR:** pessoa vinculada a uma ou mais unidades; usa o sistema para consultar informações da(s) sua(s) unidade(s) e registrar solicitações.

Não é público-alvo nesta fase: visitantes, prestadores, porteiros, administradoras com carteira de vários condomínios ou órgãos externos. **(Suposição)** Um único condomínio por implantação (single-tenant).

## 4. Objetivo do recorte atual

Entregar um MVP operacional em que o ADMIN consegue cadastrar unidades e moradores, publicar avisos, gerenciar ocorrências e gerar/controlar taxas; e o MORADOR consegue entrar com convite, consultar suas unidades, avisos, ocorrências e taxas, além de abrir ocorrências. Todas as ações devem respeitar autenticação e autorização no servidor.

## 5. Funcionalidades

**Essenciais:**

- Login, logout e recuperação de senha; sessão persistente e proteção de rotas por papel (ADMIN/MORADOR).
- Gestão de unidades: criar, listar, buscar/filtrar, editar, ativar/inativar e excluir sem histórico.
- Gestão de moradores: cadastrar com convite, listar, buscar/filtrar, editar dados, inativar/reativar, reenviar convite e vincular/desvincular unidades.
- Avisos: ADMIN cria, edita, publica, despublica e exclui; MORADOR lista e lê avisos publicados e vigentes.
- Ocorrências: MORADOR abre, lista, detalha, comenta e cancela (quando ainda aberta); ADMIN lista, filtra, tria prioridade, altera status, comenta e encerra.
- Taxas: ADMIN cria individualmente ou em lote por competência, edita, cancela, registra e desfaz pagamento; MORADOR consulta as taxas das suas unidades.
- Painel inicial com indicadores e atalhos adequados ao papel do usuário.
- Estados de carregamento, vazio, erro e confirmação para ações destrutivas.

**Desejáveis (não bloqueiam esta entrega; fora das specs numeradas):**

- Anexos/fotos em ocorrências e avisos.
- Exportação CSV/PDF de taxas e ocorrências.
- Notificações por e-mail/WhatsApp além dos e-mails de autenticação.
- Confirmação de leitura de avisos e busca textual em avisos.
- Relatórios financeiros por período.

## 6. Fora do escopo

- Múltiplos condomínios na mesma implantação e troca de condomínio pelo usuário.
- Cadastro público/auto-atendimento e criação de novos ADMIN pelo app.
- Pagamento online (PIX, boleto, cartão), conciliação bancária, multas, juros, correção monetária, parcelamento ou pagamento parcial.
- Portaria, visitantes, encomendas, reserva de áreas comuns, assembleias e votação.
- Chat entre usuários, moderação de conteúdo e anexos em ocorrências.
- Notificações push, SMS, WhatsApp ou e-mails transacionais além dos e-mails de autenticação do Supabase.
- Relatórios exportáveis e dashboards analíticos avançados.
- Sentry, SWR/React Query e observabilidade externa nesta fase (decisão confirmada).
- Exclusão física de ocorrências, taxas ou moradores com histórico; trilha de auditoria detalhada.
- Alteração do e-mail de login de um morador pelo app; internacionalização (somente pt-BR).

## 7. Regras de negócio

1. **Acesso:** somente usuários autenticados com perfil ativo acessam o sistema. Papéis: `ADMIN` e `MORADOR`. Cadastro público desabilitado. **(Suposição)** O primeiro ADMIN é provisionado fora do app (seed/configuração manual).
2. **Autorização no servidor:** toda leitura e escrita revalida sessão, papel e vínculo com o recurso no servidor; esconder botões na interface não é proteção.
3. **Escopo do MORADOR:** vê apenas o próprio perfil, as unidades às quais está vinculado, as taxas dessas unidades, os avisos publicados e vigentes e as ocorrências que ele mesmo abriu. Não acessa dados de outras unidades, moradores ou taxas.
4. **Unidade:** a combinação bloco (opcional) + identificação é única, sem diferenciar maiúsculas/minúsculas ou espaços nas pontas. Unidade inativa não recebe novos vínculos nem entra em geração em lote de taxas; histórico permanece visível. Exclusão definitiva só é permitida se nunca houver vínculo, taxa ou ocorrência.
5. **Morador:** e-mail é único e é a identidade de login; não pode ser alterado pelo app nesta fase. Status: `Convite pendente`, `Ativo`, `Inativo`. Inativar bloqueia o acesso e revoga sessões; reativar devolve acesso ativo. Morador nunca é excluído fisicamente. Vínculos têm tipo `Proprietário`, `Locatário` ou `Responsável`; um morador pode ter várias unidades e uma unidade vários moradores. **(Suposição)** Não é obrigatório haver um responsável por unidade.
6. **Avisos:** ADMIN cria em rascunho ou já publicado; morador só vê avisos `Publicado` cujo prazo de validade (se houver) não expirou. Editar um aviso publicado reflete imediatamente para os moradores. Exclusão é definitiva com confirmação.
7. **Ocorrências:** abertas por MORADOR (unidade obrigatória entre as suas unidades ativas) ou por ADMIN (unidade opcional). Prioridade (`Baixa`, `Média`, `Alta`) é definida pelo ADMIN; ocorrência aberta por morador nasce com prioridade `Média`. Status: `Aberta` → `Em andamento` → `Resolvida`; `Cancelada` é terminal. ADMIN pode cancelar enquanto não estiver cancelada e reabrir `Resolvida` → `Em andamento`. MORADOR criador pode cancelar apenas enquanto `Aberta`. Comentários são permitidos enquanto não estiver `Cancelada`; não podem ser editados nem excluídos. **(Suposição)** Ocorrências não têm anexos.
8. **Taxas:** competência no formato mês/ano; valor positivo em reais; vencimento em data válida. Só pode existir uma taxa **não cancelada** por unidade e competência. Status: `Pendente`, `Paga`, `Cancelada`; `Vencida` é situação derivada de `Pendente` com vencimento anterior à data atual. Valor e vencimento só são editáveis enquanto `Pendente`; unidade e competência são imutáveis após criação. Pagamento é integral, registrado manualmente pelo ADMIN com data (não futura) e valor igual ao da taxa; ADMIN pode desfazer o pagamento voltando a `Pendente`. Taxa `Paga` precisa ter o pagamento desfeito antes de ser cancelada. Taxa `Cancelada` não é reativada e não bloqueia nova taxa para a mesma unidade/competência. Taxas nunca são excluídas fisicamente. **(Suposição)** Sem gateway de pagamento e sem pagamento parcial.
9. **Dados pessoais:** e-mail e telefone de moradores são visíveis apenas ao próprio morador e ao ADMIN. Senhas e tokens nunca são retornados pela aplicação nem exibidos em mensagens de erro.
10. **Sessão:** sessão expirada ou usuário inativado redireciona para login com mensagem clara, sem executar a ação solicitada.

## 8. Fluxos principais

### Fluxo 1 — Login e acesso ao painel

1. Usuário acessa o sistema e é redirecionado para o login.
2. Informa e-mail e senha (ou solicita recuperação de senha por e-mail).
3. Sistema valida credenciais e carrega perfil/papel ativo.
4. Usuário é levado ao painel inicial com indicadores e atalhos do seu papel.
5. Ao sair, a sessão é encerrada e o usuário volta ao login.

### Fluxo 2 — Cadastro de unidade e vínculo de morador

1. ADMIN cadastra uma unidade com bloco (opcional), identificação e andar (opcional).
2. ADMIN cadastra um morador com nome, e-mail e telefone (opcional) e escolhe uma ou mais unidades com tipo de vínculo.
3. Sistema cria a identidade de autenticação e envia convite por e-mail; morador fica como `Convite pendente`.
4. Morador aceita o convite, define a senha e faz o primeiro acesso; status passa a `Ativo`.
5. ADMIN pode depois adicionar/remover vínculos, editar dados, inativar/reativar ou reenviar convite.

### Fluxo 3 — Publicação e leitura de aviso

1. ADMIN cria um aviso com título, conteúdo e validade opcional; salva como rascunho ou publica.
2. Aviso publicado e vigente aparece para os moradores na lista, ordenado do mais recente para o mais antigo.
3. Morador abre o aviso e lê o conteúdo completo.
4. ADMIN pode editar, despublicar ou excluir; aviso despublicado ou expirado deixa de aparecer ao morador.

### Fluxo 4 — Abertura e resolução de ocorrência

1. MORADOR abre ocorrência informando unidade, categoria, título e descrição.
2. ADMIN vê a ocorrência na lista, define prioridade e inicia o atendimento (`Em andamento`).
3. ADMIN e MORADOR podem trocar comentários; toda mudança de status entra no histórico.
4. ADMIN marca como `Resolvida` (ou cancela, com justificativa opcional). Se necessário, reabre para `Em andamento`.
5. MORADOR acompanha o status e o histórico até o encerramento.

### Fluxo 5 — Geração de taxas e registro de pagamento

1. ADMIN escolhe competência, valor e vencimento e gera taxas em lote para as unidades ativas sem taxa não cancelada na competência, ou cria uma taxa individual.
2. Sistema mostra prévia com unidades que serão criadas e as ignoradas; ADMIN confirma.
3. ADMIN acompanha a lista por competência/status e registra pagamento de uma taxa pendente informando data e valor.
4. ADMIN pode desfazer pagamento ou cancelar taxa pendente.

### Fluxo 6 — Consulta de taxas pelo morador

1. MORADOR acessa a área de taxas e vê as taxas das suas unidades, da competência mais recente para a mais antiga.
2. Pode filtrar por unidade e situação e abrir o detalhe de uma taxa.
3. Se não houver vínculo ou taxa, vê estado vazio explicativo; não há ação de pagamento no app.

## 9. Critérios de aceite

- O sistema só permite acesso autenticado e bloqueia rotas/ações de MORADOR em funcionalidades de ADMIN (e vice-versa).
- ADMIN consegue criar e vincular unidade/morador, e o morador consegue aceitar o convite e acessar apenas os próprios dados.
- Avisos publicados e vigentes aparecem para o morador; rascunhos, despublicados e expirados não aparecem.
- Ocorrências percorrem apenas as transições permitidas, registram histórico e comentários, e cada papel só executa as ações permitidas.
- O sistema impede taxas duplicadas não canceladas para a mesma unidade/competência, calcula a situação `Vencida` corretamente e registra/desfaz pagamento somente pelo ADMIN.
- O painel inicial mostra indicadores coerentes com o papel do usuário e não expõe dados de outras unidades.
- Toda ação inválida retorna mensagem clara em pt-BR, sem vazar dados sensíveis, e preserva o histórico financeiro e de ocorrências.

## 10. Stack

- **Base (confirmada):** Next.js 16.5.3 com App Router, TypeScript estrito, código em `src/`, preservando `cacheComponents: true`, `partialPrefetching: true` e `reactCompiler: true`.
- **Interface:** Tailwind CSS 4 (loader `@tailwindcss/turbopack` já configurado), Shadcn UI + Radix UI, React Hook Form + Zod para formulários e validação.
- **Dados e acesso (confirmados):** Drizzle ORM + Postgres como banco; Supabase Auth para autenticação e convites; `proxy.ts` para renovação de sessão e proteção de rotas.
- **Organização (confirmada):** padrão de rota por página com Server Component de entrada, camada de acesso a dados (`_data-access`), Server Actions (`_actions`) e componentes da página (`_components/content.tsx`); lógica de negócio fora da UI; leitura de sessão/dados dinâmicos compatível com Cache Components (limites de suspensão/streaming e cache privado quando aplicável).
- **Fora desta fase (confirmado):** sem Sentry e sem SWR/React Query.

## 11. Justificativa da stack

Next.js 16.5.3 com App Router já é a base do projeto e atende renderização no servidor, Server Actions e proteção de dados sensíveis. Supabase Auth reduz o esforço de autenticação, convites e recuperação de senha, enquanto Drizzle + Postgres oferecem modelagem relacional tipada e adequada a vínculos (unidade–morador), histórico de ocorrências e controle de taxas. A separação em `_data-access`, `_actions` e `_components` mantém autorização e regras no servidor e a UI focada em interação. Manter `cacheComponents` e `partialPrefetching` aproveita o modelo de renderização do projeto, e adiar Sentry/SWR/React Query evita complexidade desnecessária no MVP.

## 12. Fases de construção

### Fase 1 — Acesso e fundação

Objetivo: garantir autenticação, sessão e autorização por papel para todo o restante do sistema.

Specs:

- Spec 01 — Autenticação, sessão e controle de acesso por papel

### Fase 2 — Cadastros base

Objetivo: estruturar as entidades centrais (unidades e moradores) que os demais módulos referenciam.

Specs:

- Spec 02 — Gestão de unidades
- Spec 03 — Gestão de moradores e vínculos com unidades

### Fase 3 — Comunicação e ocorrências

Objetivo: entregar o canal de avisos e o fluxo completo de ocorrências entre morador e administrador.

Specs:

- Spec 04 — Avisos: publicação e leitura
- Spec 05 — Ocorrências: abertura e acompanhamento pelo morador
- Spec 06 — Ocorrências: triagem, andamento e encerramento pelo administrador

### Fase 4 — Financeiro

Objetivo: permitir o controle manual das taxas condominiais por competência e a consulta pelo morador.

Specs:

- Spec 07 — Taxas: geração, edição, cancelamento e registro de pagamento
- Spec 08 — Taxas: consulta pelo morador

### Fase 5 — Consolidação e validação

Objetivo: consolidar a visão inicial por papel e validar segurança, integridade e experiência entre módulos.

Specs:

- Spec 09 — Painel inicial por papel
- Spec 10 — Validação integrada de permissões, integridade e experiência

## 13. Specs funcionais detalhadas

> Cada spec é autossuficiente: um agente de codificação deve ler apenas esta spec e as dependências citadas para montar o plano técnico e implementar. Suposições estão marcadas com **(Suposição)**.

### Spec 01 — Autenticação, sessão e controle de acesso por papel

- **Fase:** Fase 1 — Acesso e fundação
- **Objetivo (o quê):** permitir login, logout, recuperação de senha e sessão persistente, garantindo que apenas usuários ativos acessem o sistema e que cada um veja apenas o que seu papel permite.
- **Intenção (por quê):** é a porta de entrada e a base de segurança de todos os módulos; sem ela, dados cadastrais e financeiros ficariam expostos.
- **Contexto:** projeto novo com layout raiz e configuração Next.js 16.5.3 já existentes; Supabase Auth e `proxy.ts` são decisões confirmadas. Ainda não há perfis, unidades ou qualquer módulo funcional.
- **Atores:** ADMIN, MORADOR e visitante não autenticado.
- **Descrição do comportamento:**
  - Visitante que acessa qualquer rota interna é redirecionado para o login; após autenticar-se, retorna à rota originalmente solicitada (ou ao painel inicial).
  - Login por e-mail e senha via Supabase Auth. Credenciais inválidas exibem mensagem genérica, sem revelar se o e-mail existe.
  - Usuário autenticado sem perfil de aplicativo ou com perfil inativo é desconectado e recebe mensagem de acesso não autorizado.
  - Usuário já autenticado que acessa a tela de login é levado ao painel inicial.
  - Recuperação de senha: usuário informa e-mail, recebe link do Supabase, define nova senha; link inválido/expirado mostra erro e permite solicitar novo e-mail.
  - Logout encerra a sessão no servidor e no navegador e redireciona ao login.
  - Cabeçalho do sistema exibe nome e papel do usuário e ação de sair. Sessão expirada durante navegação ou ação redireciona ao login com aviso.
  - Rotas e ações administrativas rejeitam MORADOR; rotas/ações do morador nunca aceitam identificador de outro usuário como fonte de verdade.
- **Entradas e saídas:**
  - Entradas: e-mail, senha, nova senha, token/link de recuperação; cookies de sessão.
  - Saídas: sessão autenticada, redirecionamentos, mensagens de erro/sucesso; perfil resumido (nome, e-mail, papel) para a interface.
- **Dados/entidades envolvidos (conceitual):** identidade de autenticação (e-mail, credencial gerenciada pelo provedor); perfil de aplicação (nome, e-mail, papel ADMIN/MORADOR, status Ativo/Inativo, vínculo com identidade de auth).
- **Estados e transições:** sessão anônima ↔ autenticada; perfil Ativo ↔ Inativo (inativação feita na Spec 03); recuperação de senha solicitada → concluída ou expirada.
- **Regras de negócio:** acesso somente autenticado e ativo; papéis ADMIN e MORADOR; sem cadastro público; sessão gerenciada com cookies seguros; autorização sempre no servidor; **(Suposição)** primeiro ADMIN criado fora do app por seed/configuração manual.
- **Validações:** e-mail em formato válido; senha obrigatória; nova senha conforme política mínima do provedor (mínimo 8 caracteres, com confirmação); token de recuperação válido e não expirado.
- **Fluxo do usuário (passo a passo):**
  1. Usuário acessa rota interna e é levado ao login.
  2. Informa e-mail e senha e confirma.
  3. Sistema valida, carrega perfil ativo e redireciona à rota pretendida ou ao painel.
  4. Usuário navega; ao sair, clica em "Sair" e volta ao login.
- **Casos de borda e erros:** credenciais inválidas; e-mail não cadastrado (mesma mensagem genérica); perfil inexistente/inativo; sessão expirada ou cookie inválido; link de recuperação expirado; tentativa de MORADOR acessar rota administrativa (página de acesso negado ou redirecionamento ao painel, sem dados); falha de rede exibe erro com possibilidade de tentar novamente.
- **Impacto no existente:** nenhum dado prévio; substitui a página inicial padrão por uma entrada que redireciona conforme sessão (login ou painel).
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado visitante não autenticado, quando acessa rota interna, então é redirecionado ao login e, após login válido, retorna à rota solicitada.
  - Dado usuário com perfil inativo, quando tenta entrar, então o acesso é negado e nenhuma sessão válida permanece.
  - Dado MORADOR autenticado, quando tenta acessar endereço ou ação de ADMIN, então o sistema bloqueia no servidor sem expor dados.
  - Dado usuário autenticado, quando clica em sair, então a sessão é encerrada e ele volta ao login.
  - Dado pedido de recuperação para e-mail existente, quando o link é aberto dentro do prazo, então é possível definir nova senha e entrar com ela.
- **Definição de pronto:** login, logout, recuperação de senha e proteção de rotas funcionando; sessão e papel disponíveis para as demais telas; nenhum dado protegido acessível sem autenticação/autorização.
- **Dependências:** nenhuma (primeira spec). Requer a fundação técnica do projeto e a configuração de Supabase Auth/`proxy.ts`.
- **Fora do escopo desta spec:** cadastro público, criação de ADMIN pelo app, edição de perfil pelo próprio usuário, troca de e-mail, login social/MFA, gestão de moradores e vínculos (Spec 03), notificações além dos e-mails de autenticação.

### Spec 02 — Gestão de unidades

- **Fase:** Fase 2 — Cadastros base
- **Objetivo (o quê):** permitir que o ADMIN cadastre, consulte, edite, ative/inative e eventualmente exclua unidades do condomínio.
- **Intenção (por quê):** unidades são a referência para vínculos de moradores, ocorrências e taxas; sem cadastro confiável os demais módulos perdem integridade.
- **Contexto:** depende da Spec 01 (autenticação e papel ADMIN). Ainda não existem moradores, ocorrências ou taxas; a spec precisa deixar claro quando a exclusão é segura.
- **Atores:** ADMIN (gestão); MORADOR não acessa esta funcionalidade. **(Suposição)** Um único condomínio por implantação, com blocos/torres e andares opcionais.
- **Descrição do comportamento:**
  - ADMIN acessa a lista de unidades com identificação, bloco, andar, quantidade de moradores vinculados e status.
  - Pode buscar por identificação/bloco e filtrar por status (todas, ativas, inativas).
  - Pode criar unidade informando identificação (obrigatória), bloco/torre (opcional), andar (opcional) e observações (opcional).
  - Pode editar os mesmos campos e alternar status Ativa/Inativa.
  - Unidade inativa continua visível com destaque de status, não pode receber novos vínculos nem entrar em nova geração em lote de taxas; pode ser reativada.
  - Pode excluir definitivamente apenas unidade sem nenhum vínculo, taxa ou ocorrência; caso contrário, a ação é bloqueada com orientação para inativar.
  - Exclusão e inativação exigem confirmação explícita.
- **Entradas e saídas:**
  - Entradas: identificação, bloco, andar, observações, status; filtros de busca; confirmações.
  - Saídas: lista de unidades com contagem de moradores; confirmação de criação/edição/exclusão; mensagens de erro por campo.
- **Dados/entidades envolvidos (conceitual):** unidade (identificação, bloco opcional, andar opcional, observações opcional, status Ativa/Inativa, datas de criação/atualização).
- **Estados e transições:** Ativa ↔ Inativa; unidade sem histórico pode ser excluída definitivamente.
- **Regras de negócio:** unicidade de bloco (considerando vazio) + identificação, sem diferenciar maiúsculas/minúsculas e ignorando espaços nas extremidades; inativa impede novos vínculos e geração de taxas; histórico nunca é apagado ao inativar.
- **Validações:** identificação obrigatória (2 a 30 caracteres), bloco opcional (até 30 caracteres), andar opcional inteiro, observações até 500 caracteres; duplicidade retorna erro claro no campo; exclusão só sem vínculos/taxas/ocorrências.
- **Fluxo do usuário (passo a passo):**
  1. ADMIN abre a lista de unidades e vê os registros existentes.
  2. Clica em nova unidade, preenche os campos e salva.
  3. Sistema valida unicidade e confirma a criação na lista.
  4. ADMIN pode filtrar, editar, inativar/reativar ou excluir conforme as regras.
- **Casos de borda e erros:** identificação duplicada; campos inválidos; tentativa de exclusão com histórico; duas abas editando a mesma unidade (última gravação não deve sobrescrever silenciosamente sem aviso); lista vazia com chamada para criar a primeira unidade; falha de rede preserva os dados preenchidos e permite tentar novamente.
- **Impacto no existente:** cria a entidade unidade usada pelas Specs 03, 05, 06, 07, 08 e 09; não altera dados existentes.
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado ADMIN, quando cria unidade com identificação inédita, então ela aparece na lista como Ativa.
  - Dado par bloco+identificação já existente (ignorando caixa e espaços), quando ADMIN tenta criar ou renomear, então o sistema impede e indica duplicidade.
  - Dado unidade com qualquer vínculo, taxa ou ocorrência, quando ADMIN tenta excluir, então o sistema bloqueia e orienta inativar.
  - Dado unidade inativa, quando ADMIN tenta gerar taxas em lote ou criar vínculo, então ela é ignorada ou bloqueada.
  - Dado MORADOR, quando tenta acessar a gestão de unidades, então o sistema nega acesso no servidor.
- **Definição de pronto:** lista, criação, edição, ativação/inativação e exclusão condicionada funcionando com validações e autorização administrativa.
- **Dependências:** Spec 01 — sessão e papel ADMIN.
- **Fora do escopo desta spec:** cadastro em lote de unidades, importação de planilha, geração automática de blocos/andares, áreas comuns, vagas, dados financeiros da unidade e vínculo de moradores (Spec 03).

### Spec 03 — Gestão de moradores e vínculos com unidades

- **Fase:** Fase 2 — Cadastros base
- **Objetivo (o quê):** permitir que o ADMIN cadastre moradores com convite de acesso, gerencie seus dados/status e os vincule a uma ou mais unidades com tipo de vínculo.
- **Intenção (por quê):** o morador precisa de identidade de acesso e vínculo correto com a unidade para ver apenas suas taxas, unidades e ocorrências.
- **Contexto:** depende das Specs 01 (autenticação) e 02 (unidades). Envolve o Supabase Auth para convite/identidade e o banco relacional para perfil e vínculos.
- **Atores:** ADMIN (gestão e convites); MORADOR (aceita convite e usa o próprio acesso). **(Suposição)** Novos ADMIN não são criados pelo app; o cadastro público está desabilitado.
- **Descrição do comportamento:**
  - ADMIN lista moradores com nome, e-mail, status (`Convite pendente`, `Ativo`, `Inativo`), telefone e unidades vinculadas; busca por nome/e-mail e filtra por status e unidade.
  - ADMIN cria morador informando nome, e-mail, telefone (opcional) e, opcionalmente, um ou mais vínculos (unidade + tipo Proprietário/Locatário/Responsável).
  - Ao criar, o sistema cria a identidade no Supabase Auth e envia convite por e-mail; o morador fica com status `Convite pendente` até concluir o primeiro acesso (definir senha/entrar), quando passa automaticamente a `Ativo`.
  - ADMIN pode editar nome e telefone; o e-mail é a identidade de login e não pode ser alterado pelo app.
  - ADMIN pode adicionar vínculos a unidades ativas e remover vínculos existentes, com confirmação; remover vínculo não exclui o morador nem ocorrências já criadas.
  - ADMIN pode reenviar convite para morador em `Convite pendente` (o link anterior deixa de valer).
  - ADMIN pode inativar morador (bloqueia acesso à aplicação e revoga sessões) e reativar (devolve acesso, status `Ativo`).
  - Morador nunca é excluído fisicamente.
- **Entradas e saídas:**
  - Entradas: nome, e-mail, telefone, status/ações, lista de vínculos (unidade + tipo), filtros e confirmações.
  - Saídas: lista/detalhe de moradores; confirmação de convite enviado; mensagens de erro; perfil resumido para o próprio morador.
- **Dados/entidades envolvidos (conceitual):** perfil do morador (nome, e-mail, telefone opcional, papel MORADOR, status, identificador da identidade de auth); vínculo (unidade, morador, tipo de vínculo, data de criação); identidade de autenticação gerenciada pelo provedor.
- **Estados e transições:** `Convite pendente` → `Ativo` (primeiro acesso concluído); `Ativo` → `Inativo` (inativação); `Inativo` → `Ativo` (reativação); `Convite pendente` recebe reenvio (continua pendente). Remoção de vínculo não altera status do morador.
- **Regras de negócio:** e-mail único e imutável; no máximo um vínculo por unidade + tipo para o mesmo morador; só é possível criar vínculo novo com unidade ativa; morador inativo não acessa o sistema; histórico de ocorrências e dados vinculados permanecem; **(Suposição)** não é obrigatório manter um responsável por unidade.
- **Validações:** nome obrigatório (2 a 120 caracteres); e-mail válido e único; telefone opcional com formato brasileiro aceitável; pelo menos uma unidade existente e ativa quando houver vínculo; tipo de vínculo obrigatório; remoção/ inativação exigem confirmação.
- **Fluxo do usuário (passo a passo):**
  1. ADMIN abre moradores e clica em novo morador.
  2. Informa dados, escolhe unidade(s) ativa(s) e tipo(s) de vínculo e salva.
  3. Sistema cria identidade, envia convite e exibe morador como `Convite pendente`.
  4. Morador recebe e-mail, define senha e entra; sistema o marca `Ativo`.
  5. ADMIN pode depois editar dados, adicionar/remover vínculos, reenviar convite ou inativar/reativar.
- **Casos de borda e erros:** e-mail já cadastrado (erro claro sem duplicar); falha ao criar identidade ou enviar convite não deixa perfil órfão e informa para tentar novamente; convite expirado permite reenvio; tentativa de vínculo duplicado ou em unidade inativa é bloqueada; morador inativado com sessão aberta é desconectado na próxima requisição; alteração concorrente gera aviso em vez de sobrescrita silenciosa.
- **Impacto no existente:** usa unidades da Spec 02; habilita acesso de MORADOR descrito na Spec 01 e escopo de dados das Specs 05, 08 e 09.
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado ADMIN, quando cadastra morador com e-mail inédito e unidade ativa, então o morador aparece como `Convite pendente` e o convite é enviado.
  - Dado convite válido, quando o morador define a senha e entra, então seu status passa a `Ativo` e ele vê apenas seus dados.
  - Dado e-mail já existente, quando ADMIN tenta cadastrar outro morador com o mesmo e-mail, então o sistema bloqueia e explica o conflito.
  - Dado morador inativado, quando ele tenta acessar qualquer rota interna, então o acesso é negado e sua sessão é encerrada.
  - Dado morador com vínculo removido, quando consulta taxas, então deixa de ver as taxas daquela unidade.
- **Definição de pronto:** cadastro/convite, primeiro acesso, edição, vínculos, reenvio, inativação e reativação funcionando, com autorização administrativa e proteção de dados pessoais.
- **Fora do escopo desta spec:** cadastro público, criação de ADMIN, alteração de e-mail, exclusão física, importação em lote, permissões por unidade além de ADMIN/MORADOR, edição de perfil pelo próprio morador.

### Spec 04 — Avisos: publicação e leitura

- **Fase:** Fase 3 — Comunicação e ocorrências
- **Objetivo (o quê):** permitir que o ADMIN gerencie avisos (rascunho, publicação, edição, despublicação, exclusão) e que os moradores leiam apenas avisos publicados e vigentes.
- **Intenção (por quê):** centraliza a comunicação oficial do condomínio em um canal único e confiável, evitando perda de informações em grupos de mensagens.
- **Contexto:** depende da Spec 01 (autenticação/papéis). Não depende de unidades ou moradores para funcionar, apenas do condomínio único da implantação.
- **Atores:** ADMIN (gestão) e MORADOR (leitura).
- **Descrição do comportamento:**
  - ADMIN lista avisos com título, status, data de publicação, validade e indicação de expirado; busca por título e filtra por situação (todos, rascunho, publicado, despublicado, expirado).
  - ADMIN cria aviso com título, conteúdo e validade opcional (data/hora de expiração) e escolhe salvar como rascunho ou publicar.
  - Publicar define a data de publicação na primeira vez; editar aviso publicado atualiza o conteúdo exibido ao morador imediatamente.
  - ADMIN pode despublicar (some da visão do morador) e republicar; para aviso expirado, republicar exige ajustar a validade para o futuro ou removê-la.
  - ADMIN pode excluir qualquer aviso após confirmação; a exclusão é definitiva.
  - MORADOR vê apenas avisos `Publicado` cuja validade (se existir) é posterior ao momento atual, ordenados do mais recente para o mais antigo; abre o aviso para ler título, conteúdo, data de publicação e validade.
  - Aviso sem validade nunca expira. **(Suposição)** Não há confirmação de leitura nem anexos nesta fase.
- **Entradas e saídas:**
  - Entradas: título, conteúdo, validade opcional, ação de salvar/publicar/despublicar/excluir; filtros.
  - Saídas: lista e detalhe de avisos; status e datas; mensagens de validação/erro.
- **Dados/entidades envolvidos (conceitual):** aviso (título, conteúdo, status Rascunho/Publicado/Despublicado, data de publicação opcional, validade opcional, autor, datas de criação/atualização); situação derivada "expirado" quando publicado e validade já passou.
- **Estados e transições:** `Rascunho` → `Publicado`; `Publicado` ↔ `Despublicado`; `Publicado` → `Expirado` (derivado pelo tempo); `Expirado` → `Publicado` ao ajustar validade; qualquer estado → excluído (definitivo). `Despublicado` → `Publicado`.
- **Regras de negócio:** morador só vê publicados e não expirados; rascunhos/despublicados/expirados são visíveis somente ao ADMIN; edição de publicado reflete imediatamente; validade deve estar no futuro no momento de publicar (ou ser removida); exclusão exige confirmação.
- **Validações:** título obrigatório (3 a 120 caracteres); conteúdo obrigatório (10 a 5000 caracteres); validade opcional com data/hora válida e futura ao publicar; ação de publicar exige título e conteúdo válidos.
- **Fluxo do usuário (passo a passo):**
  1. ADMIN abre avisos e cria um novo, preenchendo título, conteúdo e validade.
  2. Salva como rascunho ou publica.
  3. MORADOR entra em avisos, vê a lista de publicados vigentes e abre um aviso.
  4. ADMIN pode editar, despublicar, republicar ou excluir quando necessário.
- **Casos de borda e erros:** aviso expirado não aparece ao morador (mas aparece ao ADMIN como expirado); tentativa de publicar com validade no passado é bloqueada; edição concorrente avisa e evita sobrescrita silenciosa; lista vazia mostra estado explicativo; falha ao salvar preserva o conteúdo digitado.
- **Impacto no existente:** cria o módulo de avisos; o painel inicial (Spec 09) passa a exibir os avisos vigentes.
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado ADMIN, quando publica aviso válido sem validade, então ele aparece para os moradores como o mais recente conforme a data de publicação.
  - Dado aviso em rascunho, quando MORADOR acessa avisos, então ele não aparece.
  - Dado aviso com validade vencida, quando MORADOR lista avisos, então ele não aparece; ADMIN o vê como expirado.
  - Dado aviso publicado, quando ADMIN o despublica, então ele deixa de aparecer ao morador e continua visível ao ADMIN.
  - Dado aviso excluído, quando qualquer usuário tenta acessá-lo, então ele não existe mais.
- **Definição de pronto:** CRUD administrativo, publicação/despublicação, expiração automática e leitura pelo morador funcionando com autorização e ordenação corretas.
- **Fora do escopo desta spec:** confirmação de leitura, anexos, categorias/tags, agendamento de publicação futura, notificações, comentários e busca textual para moradores (busca apenas na lista administrativa).

### Spec 05 — Ocorrências: abertura e acompanhamento pelo morador

- **Fase:** Fase 3 — Comunicação e ocorrências
- **Objetivo (o quê):** permitir que o MORADOR abra ocorrências vinculadas às suas unidades, acompanhe status e histórico, comente e cancele enquanto ainda estiverem abertas.
- **Intenção (por quê):** dá ao morador um canal formal para relatar problemas, com visibilidade do andamento e registro do que foi feito.
- **Contexto:** depende das Specs 01 (autenticação/papel), 02 (unidades) e 03 (vínculos ativos). A triagem e as mudanças de status pelo ADMIN são detalhadas na Spec 06, mas o morador já precisa enxergar o resultado delas.
- **Atores:** MORADOR (criador e acompanhante); ADMIN não usa esta tela (tem a visão da Spec 06).
- **Descrição do comportamento:**
  - MORADOR lista apenas as ocorrências que ele mesmo abriu, com título, unidade, categoria, prioridade, status e data da última atualização; pode filtrar por status (`Aberta`, `Em andamento`, `Resolvida`, `Cancelada`) e por unidade.
  - MORADOR abre ocorrência informando unidade (obrigatória, entre suas unidades ativas), categoria (`Manutenção`, `Limpeza`, `Segurança`, `Barulho`, `Outros`), título e descrição.
  - Toda ocorrência nasce com status `Aberta` e prioridade inicial `Média` (podendo ser ajustada pelo ADMIN na Spec 06).
  - No detalhe, o morador vê dados da ocorrência, unidade, categoria, prioridade, status, histórico cronológico de mudanças de status e comentários, e pode adicionar comentário enquanto o status não for `Cancelada`.
  - MORADOR pode cancelar a própria ocorrência apenas quando o status for `Aberta`, com confirmação e justificativa opcional; após `Cancelada`, a ocorrência fica somente leitura.
  - MORADOR não altera status (exceto o cancelamento permitido), prioridade, categoria, título, descrição ou unidade após a criação. **(Suposição)** Sem anexos/fotos.
- **Entradas e saídas:**
  - Entradas: unidade, categoria, título, descrição; comentário (texto); ação de cancelar; filtros.
  - Saídas: lista e detalhe da ocorrência com histórico e comentários; confirmações e mensagens de erro.
- **Dados/entidades envolvidos (conceitual):** ocorrência (título, descrição, categoria, unidade opcional, prioridade, status, autor, datas de criação/atualização); comentário (autor, texto, data); registro de histórico (status anterior, status novo, autor, data, observação opcional).
- **Estados e transições:** `Aberta` → `Em andamento` → `Resolvida` (mudanças feitas pelo ADMIN na Spec 06); `Aberta` → `Cancelada` (pelo próprio morador ou ADMIN); `Resolvida` → `Em andamento` (reabertura pelo ADMIN); `Cancelada` é terminal. Comentários permitidos enquanto não `Cancelada`.
- **Regras de negócio:** morador só acessa ocorrências que criou; unidade informada precisa ser uma das suas unidades ativas; prioridade inicial `Média`; cancelamento pelo morador somente em `Aberta`; histórico nunca é apagado; comentários não podem ser editados nem excluídos.
- **Validações:** unidade obrigatória e pertencente ao morador; categoria obrigatória; título 3 a 120 caracteres; descrição 10 a 2000 caracteres; comentário 1 a 1000 caracteres; cancelamento exige status `Aberta`.
- **Fluxo do usuário (passo a passo):**
  1. MORADOR acessa "Ocorrências" e vê somente as suas.
  2. Clica em nova ocorrência, escolhe unidade e categoria, informa título/descrição e salva.
  3. É levado ao detalhe, onde acompanha status, histórico e comentários.
  4. Pode adicionar comentário; se ainda estiver `Aberta`, pode cancelar.
  5. Quando o ADMIN atualiza o status, o morador vê a mudança e o registro no histórico.
- **Casos de borda e erros:** morador sem unidades ativas não consegue abrir ocorrência e vê orientação para procurar o administrador; tentativa de acessar/cancelar/comentar ocorrência de outro morador retorna "não encontrada/não autorizada" sem revelar dados; comentário vazio ou longo é rejeitado; cancelar após `Em andamento` é bloqueado; lista vazia exibe estado explicativo com chamada para abrir a primeira; falha ao enviar preserva o texto digitado.
- **Impacto no existente:** cria o módulo de ocorrências e o histórico que a Spec 06 atualiza; alimenta indicadores do painel (Spec 09).
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado MORADOR com unidade ativa, quando abre ocorrência válida, então ela aparece em sua lista como `Aberta` com prioridade `Média`.
  - Dado MORADOR, quando tenta abrir ocorrência para unidade não vinculada ou inativa, então o sistema bloqueia.
  - Dado ocorrência `Aberta` do morador, quando ele cancela, então status vira `Cancelada` e a ocorrência fica somente leitura.
  - Dado ocorrência em `Em andamento`, quando o morador tenta cancelar, então o sistema bloqueia.
  - Dado ocorrência de outro morador, quando ele tenta abrir pelo identificador, então o sistema nega acesso sem expor dados.
  - Dado ocorrência não cancelada, quando o morador envia comentário válido, então ele aparece no histórico com autor e data.
- **Definição de pronto:** listagem, filtros, abertura, detalhe, comentários e cancelamento pelo morador funcionando com isolamento por autor e unidade.
- **Fora do escopo desta spec:** gestão de status/prioridade pelo ADMIN (Spec 06), anexos, edição de ocorrência ou comentário, exclusão de ocorrência, chat em tempo real e notificações.

### Spec 06 — Ocorrências: triagem, andamento e encerramento pelo administrador

- **Fase:** Fase 3 — Comunicação e ocorrências
- **Objetivo (o quê):** permitir que o ADMIN visualize todas as ocorrências, filtre, defina prioridade, altere status conforme o fluxo permitido, comente e registre o histórico até o encerramento ou cancelamento.
- **Intenção (por quê):** o morador precisa de retorno sobre suas solicitações; o administrador precisa de uma fila organizada e de um histórico confiável do atendimento.
- **Contexto:** depende das Specs 01 (ADMIN), 02 (unidades), 03 (moradores) e 05 (ocorrências abertas pelo morador e respectivo histórico/comentários).
- **Atores:** ADMIN (gestão completa das ocorrências do condomínio); MORADOR não acessa esta tela.
- **Descrição do comportamento:**
  - ADMIN lista todas as ocorrências do condomínio com título, autor, unidade, categoria, prioridade, status e data da última atualização; filtra por status, categoria, prioridade, unidade e busca por título/autor.
  - ADMIN abre o detalhe e vê descrição, dados do autor/unidade, histórico cronológico e comentários.
  - ADMIN pode definir/alterar prioridade (`Baixa`, `Média`, `Alta`) a qualquer momento enquanto não `Cancelada`.
  - ADMIN pode alterar status apenas pelas transições permitidas: `Aberta` → `Em andamento` ou `Cancelada`; `Em andamento` → `Resolvida` ou `Cancelada`; `Resolvida` → `Em andamento` (reabertura) ou `Cancelada`; `Cancelada` é terminal. Cada mudança registra autor, data/hora, status anterior/novo e observação opcional.
  - ADMIN pode adicionar comentários enquanto não `Cancelada`; comentários não podem ser editados nem excluídos.
  - ADMIN pode registrar ocorrência em nome do condomínio (unidade opcional), com prioridade escolhida; nesse caso o autor é o ADMIN.
  - Ocorrências nunca são excluídas. **(Suposição)** Cancelamento pelo ADMIN não exige justificativa obrigatória, apenas observação opcional.
- **Entradas e saídas:**
  - Entradas: filtros/busca; prioridade; novo status; observação de mudança; comentário; dados de nova ocorrência administrativa.
  - Saídas: lista e detalhe atualizados; histórico e comentários; mensagens de erro/bloqueio.
- **Dados/entidades envolvidos (conceitual):** ocorrência (campos da Spec 05, incluindo unidade opcional quando criada pelo ADMIN, prioridade, status, autor); comentário; registro de histórico de status; perfil do autor (nome, papel).
- **Estados e transições:** `Aberta` → `Em andamento` | `Cancelada`; `Em andamento` → `Resolvida` | `Cancelada`; `Resolvida` → `Em andamento` | `Cancelada`; `Cancelada` sem saída. Prioridade: `Baixa` ↔ `Média` ↔ `Alta` enquanto não cancelada.
- **Regras de negócio:** somente ADMIN acessa e altera status/prioridade; transições fora do fluxo são rejeitadas no servidor; `Cancelada` bloqueia novos comentários e mudanças; histórico e comentários são preservados; ocorrência não pode ser excluída; alterações concorrentes não podem sobrescrever silenciosamente o status (se outro usuário alterou antes, informar e recarregar).
- **Validações:** nova ocorrência administrativa exige título (3–120), descrição (10–2000) e categoria; unidade, se informada, precisa existir (pode estar inativa, pois representa local físico); comentário 1–1000 caracteres; status novo precisa ser uma transição válida a partir do status atual; observação de mudança até 500 caracteres.
- **Fluxo do usuário (passo a passo):**
  1. ADMIN abre a lista de ocorrências e filtra, por exemplo, por `Aberta`.
  2. Abre uma ocorrência, revisa descrição e histórico e escolhe a prioridade.
  3. Inicia o atendimento mudando para `Em andamento` e registra observação se quiser.
  4. Comenta com o morador e, ao concluir, muda para `Resolvida`; se necessário, reabre para `Em andamento` ou cancela.
  5. Pode também registrar uma ocorrência diretamente pelo painel administrativo.
- **Casos de borda e erros:** tentativa de transição inválida (ex.: `Cancelada` → `Em andamento`, `Aberta` → `Resolvida`) é bloqueada com mensagem; comentário em ocorrência cancelada é bloqueado; ocorrência alterada por outro ADMIN entre a abertura e o salvamento gera aviso de conflito; unidade inexistente é rejeitada; lista vazia mostra estado explicativo; falha ao salvar mantém os campos preenchidos.
- **Impacto no existente:** atualiza as ocorrências e históricos criados na Spec 05; os moradores passam a ver as mudanças e comentários; alimenta indicadores do painel (Spec 09).
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado ocorrência `Aberta`, quando ADMIN muda para `Em andamento`, então o status é atualizado e o histórico registra autor, data e transição.
  - Dado ocorrência `Resolvida`, quando ADMIN reabre, então status volta a `Em andamento` com registro no histórico.
  - Dado ocorrência `Cancelada`, quando ADMIN tenta alterar status ou comentar, então o sistema bloqueia.
  - Dado ocorrência `Aberta`, quando ADMIN tenta mudar diretamente para `Resolvida`, então o sistema rejeita a transição.
  - Dado ADMIN, quando cria ocorrência sem unidade, então ela é salva como autoria administrativa e aparece na lista.
  - Dado MORADOR, quando tenta acessar a tela ou ação administrativa de ocorrências, então o sistema nega acesso no servidor.
- **Definição de pronto:** listagem com filtros, detalhe, prioridade, transições validadas, comentários, criação administrativa e histórico funcionando.
- **Fora do escopo desta spec:** exclusão de ocorrências, edição de comentários, anexos, atribuição a usuários específicos, SLA/prazos, notificações e relatórios.

### Spec 07 — Taxas: geração, edição, cancelamento e registro de pagamento

- **Fase:** Fase 4 — Financeiro
- **Objetivo (o quê):** permitir que o ADMIN crie taxas individuais ou em lote por competência, edite taxas pendentes, cancele taxas e registre ou desfaça pagamentos, com lista e totais por filtro.
- **Intenção (por quê):** dá ao condomínio controle confiável do que foi cobrado, do que está pendente/vencido e do que foi pago, por unidade e competência, sem depender de planilhas.
- **Contexto:** depende das Specs 01 (ADMIN), 02 (unidades ativas/inativas) e 03 (moradores, para quem a consulta da Spec 08 será exibida). Ainda não há integração de pagamento; a baixa é manual.
- **Atores:** ADMIN. MORADOR não acessa estas ações.
- **Descrição do comportamento:**
  - ADMIN lista taxas com unidade, competência, valor, vencimento, status (`Pendente`, `Paga`, `Vencida`, `Cancelada`) e data/valor do pagamento quando houver; filtra por competência, status, unidade e busca; vê totais do filtro (previsto, recebido, pendente, vencido) em reais.
  - Criação individual: unidade (preferencialmente ativa; **(Suposição)** permitir apenas unidade ativa para novas taxas), competência (mês/ano), valor positivo e vencimento. Bloqueia se já existir taxa não cancelada para a mesma unidade e competência.
  - Geração em lote: ADMIN informa competência, valor e vencimento; o sistema mostra prévia com: unidades ativas que receberão a taxa, unidades ativas ignoradas por já terem taxa não cancelada na competência e unidades inativas não elegíveis. Ao confirmar, cria todas as taxas elegíveis de forma atômica (ou todas, ou nenhuma) e mostra resumo.
  - Edição: apenas taxas `Pendente`; permite alterar valor, vencimento e observação; unidade e competência são imutáveis após a criação.
  - Registrar pagamento: apenas taxas `Pendente` (inclusive vencidas); ADMIN informa data do pagamento (não futura) e valor pago igual ao valor da taxa **(Suposição: pagamento integral, sem parcial)**; status muda para `Paga`. `Valor pago` default é o valor da taxa.
  - Desfazer pagamento: taxa `Paga` volta para `Pendente`, limpando data e valor do pagamento, com confirmação; se o vencimento já passou, passa a aparecer como `Vencida`.
  - Cancelar taxa: apenas `Pendente` → `Cancelada`, com confirmação e motivo opcional; taxa `Paga` precisa ter o pagamento desfeito antes; `Cancelada` é terminal e não bloqueia nova taxa para a mesma unidade/competência.
  - Taxas nunca são excluídas fisicamente.
  - Situação `Vencida` é derivada: `Pendente` com vencimento anterior à data atual; não é um status armazenado.
- **Entradas e saídas:**
  - Entradas: unidade, competência, valor, vencimento, observação; parâmetros do lote; data/valor do pagamento; filtros; confirmações.
  - Saídas: lista e totais; prévia e resumo do lote; status atualizado; mensagens de validação/erro.
- **Dados/entidades envolvidos (conceitual):** taxa (unidade, competência mês/ano, valor, vencimento, status Pendente/Paga/Cancelada, data de pagamento opcional, valor pago opcional, observação opcional, autor, datas de criação/atualização).
- **Estados e transições:** `Pendente` ↔ `Paga` (registrar/desfazer pagamento); `Pendente` → `Cancelada` (terminal); `Pendente` + vencimento passado = `Vencida` (derivada). Edição permitida apenas em `Pendente`.
- **Regras de negócio:** no máximo uma taxa não cancelada por unidade + competência; competência no formato mês/ano; valor em reais com duas casas e maior que zero; vencimento em data válida; data de pagamento não pode ser futura; valor pago deve ser igual ao valor da taxa; lote considera apenas unidades ativas e cria de forma atômica; histórico financeiro não é excluído; `Cancelada` não reativa.
- **Validações:** unidade existente e ativa na criação; competência válida (mês 1–12, ano plausível); valor > 0 e limitado a um teto razoável (ex.: R$ 1.000.000,00); vencimento válido; data de pagamento ≤ hoje; observação até 500 caracteres; motivo de cancelamento até 300 caracteres.
- **Fluxo do usuário (passo a passo):**
  1. ADMIN abre taxas e escolhe "Gerar em lote" ou "Nova taxa".
  2. No lote, informa competência, valor e vencimento, revisa a prévia e confirma.
  3. Sistema cria as taxas elegíveis e exibe resumo do que foi criado/ignorado.
  4. ADMIN filtra a lista, registra pagamento de uma taxa pendente informando data e valor, ou desfaz pagamento/cancela/edita quando permitido.
- **Casos de borda e erros:** taxa duplicada na mesma competência é bloqueada; lote sem nenhuma unidade elegível informa e não altera nada; falha no meio do lote não deixa taxas parciais; pagamento com data futura ou valor divergente é rejeitado; tentativa de editar/cancelar taxa paga é bloqueada com orientação para desfazer o pagamento; lista vazia exibe estado explicativo; concorrência entre dois ADMINS evita sobrescrita silenciosa; mudança de mês afeta o cálculo de vencida sem alterar dados salvos.
- **Impacto no existente:** cria o módulo financeiro e os dados consultados pela Spec 08 e pelo painel (Spec 09); não altera unidades/moradores.
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado ADMIN e unidade ativa sem taxa na competência, quando cria taxa válida, então ela aparece como `Pendente`.
  - Dado taxa não cancelada existente para unidade/competência, quando ADMIN tenta criar outra, então o sistema bloqueia.
  - Dado lote com 10 unidades ativas, 2 já com taxa e 1 inativa, quando ADMIN confirma, então são criadas 8 taxas e a prévia/resumo informam as ignoradas.
  - Dado taxa `Pendente` com vencimento passado, quando consultada, então aparece como `Vencida` sem alterar o status armazenado.
  - Dado taxa `Pendente`, quando ADMIN registra pagamento com data válida e valor igual, então status vira `Paga` e data/valor ficam registrados.
  - Dado taxa `Paga`, quando ADMIN desfaz o pagamento, então ela volta a `Pendente` e data/valor de pagamento ficam vazios.
  - Dado taxa `Paga`, quando ADMIN tenta cancelar diretamente, então o sistema bloqueia.
  - Dado taxa cancelada, quando ADMIN cria nova taxa para a mesma unidade/competência, então o sistema permite.
- **Definição de pronto:** criação individual e em lote, edição, cancelamento, registro/desfazimento de pagamento, situação derivada `Vencida`, filtros e totais funcionando com autorização administrativa e integridade transacional.
- **Fora do escopo desta spec:** gateway de pagamento/PIX/boleto, pagamento parcial, multas/juros/correção, parcelamento, reajuste automático, exclusão física, relatórios exportáveis, notificações de cobrança e criação de taxas por morador.

### Spec 08 — Taxas: consulta pelo morador

- **Fase:** Fase 4 — Financeiro
- **Objetivo (o quê):** permitir que o MORADOR consulte as taxas das unidades às quais está vinculado, com situação, valores, vencimentos e pagamentos registrados, sem poder alterá-las.
- **Intenção (por quê):** dá transparência ao morador sobre o que deve e o que já foi pago, reduzindo dúvidas e cobranças manuais.
- **Contexto:** depende das Specs 01 (autenticação), 02 (unidades), 03 (vínculos ativos) e 07 (taxas geradas e pagamentos registrados pelo ADMIN).
- **Atores:** MORADOR (consulta); ADMIN usa a tela da Spec 07.
- **Descrição do comportamento:**
  - MORADOR acessa "Taxas" e vê apenas taxas das unidades com as quais tem vínculo ativo, ordenadas da competência mais recente para a mais antiga.
  - Se tiver mais de uma unidade, pode filtrar por unidade e por situação (`Todas`, `Pendente`, `Vencida`, `Paga`, `Cancelada`); vê totais das suas taxas (pendente, vencido, pago) em reais para o filtro atual.
  - Cada item mostra unidade, competência, valor, vencimento e situação; `Vencida` aparece para taxas pendentes com vencimento passado.
  - Ao abrir o detalhe, vê valor, vencimento, situação, data e valor do pagamento (quando pago), observação pública (se houver) e aviso de que a baixa é registrada manualmente pelo administrador.
  - Não há ação de pagar, editar, cancelar ou excluir taxas nesta tela.
  - Sem vínculos ativos ou sem taxas, exibe estado vazio explicativo; **(Suposição)** taxas canceladas são exibidas como `Cancelada` para transparência, sem ações.
- **Entradas e saídas:**
  - Entradas: filtros de unidade e situação; seleção de uma taxa.
  - Saídas: lista e detalhe somente leitura; totais; mensagens de estado vazio/erro.
- **Dados/entidades envolvidos (conceitual):** taxa (campos da Spec 07, com situação derivada); vínculo ativo do morador com unidade; dados resumidos da unidade (identificação, bloco).
- **Estados e transições:** somente leitura; reflete as transições feitas pelo ADMIN (`Pendente`/`Vencida` → `Paga` → `Pendente`; `Pendente` → `Cancelada`).
- **Regras de negócio:** morador só vê taxas de unidades com vínculo ativo; nunca recebe dados de outras unidades; não pode alterar nada; definição de `Vencida` igual à Spec 07; remoção do vínculo faz as taxas daquela unidade deixarem de aparecer.
- **Validações:** filtros aceitam apenas valores conhecidos; acesso a detalhe de taxa de unidade não vinculada retorna "não encontrada/não autorizada" sem revelar existência; valores exibidos em pt-BR (R$) e datas no formato brasileiro.
- **Fluxo do usuário (passo a passo):**
  1. MORADOR acessa "Taxas".
  2. Vê a lista das suas unidades e, se quiser, escolhe unidade/situação.
  3. Abre uma taxa para ver detalhes e dados de pagamento.
  4. Volta à lista ou ao painel.
- **Casos de borda e erros:** morador sem vínculo ativo vê estado vazio; morador com múltiplas unidades vê todas e consegue filtrar; nenhuma taxa na competência/filtro mostra estado vazio; tentativa de acessar taxa de outra unidade é negada; sessão expirada redireciona ao login; falha de carregamento mostra erro com "tentar novamente".
- **Impacto no existente:** expõe os dados da Spec 07 ao papel MORADOR; alimenta indicadores do painel (Spec 09).
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado MORADOR vinculado à unidade A, quando abre Taxas, então vê apenas taxas da unidade A.
  - Dado MORADOR com vínculo removido da unidade A, quando abre Taxas, então não vê mais taxas da unidade A.
  - Dado taxa pendente com vencimento passado, quando exibida ao morador, então aparece como `Vencida`.
  - Dado taxa paga, quando o morador abre o detalhe, então vê data e valor do pagamento e não vê ações de edição.
  - Dado identificador de taxa de unidade não vinculada, quando o morador tenta acessar, então o sistema nega sem revelar dados.
- **Definição de pronto:** listagem, filtros, totais e detalhe somente leitura funcionando com isolamento por vínculo ativo.
- **Fora do escopo desta spec:** pagamento online, baixa pelo morador, contestação de taxa, download de boleto/comprovante, edição/cancelamento, notificações e histórico de alterações da taxa.

### Spec 09 — Painel inicial por papel

- **Fase:** Fase 5 — Consolidação e validação
- **Objetivo (o quê):** entregar a tela inicial após o login com saudação, indicadores resumidos e atalhos adequados ao papel, usando dados dos módulos anteriores.
- **Intenção (por quê):** oferece uma visão rápida da operação do condomínio ao ADMIN e um ponto de partida claro ao MORADOR, sem precisar navegar por cada módulo.
- **Contexto:** depende de todas as funcionalidades anteriores (Specs 01–08): autenticação/papéis, unidades, moradores, avisos, ocorrências e taxas.
- **Atores:** ADMIN e MORADOR.
- **Descrição do comportamento:**
  - Exibe saudação com o nome do usuário e seu papel.
  - **ADMIN:** cartões com quantidade de unidades ativas, moradores ativos, ocorrências abertas + em andamento, avisos publicados vigentes, taxas pendentes (quantidade e valor) e taxas vencidas (quantidade e valor); atalhos para Unidades, Moradores, Avisos, Ocorrências e Taxas; lista das 5 ocorrências atualizadas mais recentemente e dos 5 avisos publicados vigentes mais recentes.
  - **MORADOR:** lista das suas unidades; cartões com taxas pendentes/vencidas das suas unidades (quantidade e valor); ocorrências próprias em `Aberta`/`Em andamento`; últimos 5 avisos publicados vigentes; atalhos para Ocorrências, Taxas e Avisos.
  - Cada bloco de dados pode carregar de forma independente: se um bloco falhar, exibe erro local com opção de tentar novamente sem derrubar o restante do painel. Indicadores refletem os dados no momento do carregamento.
- **Entradas e saídas:**
  - Entradas: sessão/perfil do usuário autenticado.
  - Saídas: indicadores, listas resumidas e links de navegação filtrados pelo papel.
- **Dados/entidades envolvidos (conceitual):** agregados de unidades, moradores, avisos, ocorrências e taxas; perfil do usuário (nome, papel); vínculos do morador.
- **Estados e transições:** não se aplica (tela de leitura); possui estados carregando, carregado, vazio e erro por bloco.
- **Regras de negócio:** ADMIN vê agregados do condomínio; MORADOR vê apenas agregados/listas das suas unidades e ocorrências próprias; nenhum dado sensível (e-mail/telefone de outros moradores) é exibido; valores em reais e datas em pt-BR; taxas canceladas não entram nos totais financeiros.
- **Validações:** acesso exige sessão ativa; consultas de morador sempre filtram pelo seu vínculo ativo; links só aparecem se o papel tiver permissão.
- **Fluxo do usuário (passo a passo):**
  1. Usuário faz login e é levado ao painel inicial.
  2. Vê saudação, indicadores e atalhos do seu papel.
  3. Clica em um cartão ou atalho e vai ao módulo correspondente.
  4. Pode retornar ao painel pelo menu principal.
- **Casos de borda e erros:** condomínio sem unidades/moradores/taxas mostra zeros e estados vazios com atalho para cadastrar; morador sem vínculo ativo vê mensagem específica; erro em um bloco não bloqueia os demais; usuário inativado/sessão expirada redireciona ao login; números grandes são formatados corretamente.
- **Impacto no existente:** passa a ser o destino pós-login (substitui o redirecionamento genérico da Spec 01) e consome dados das Specs 02–08 sem alterá-los.
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado ADMIN autenticado, quando abre o painel, então vê os indicadores do condomínio e atalhos administrativos coerentes com os dados existentes.
  - Dado MORADOR autenticado, quando abre o painel, então vê apenas suas unidades, taxas, ocorrências e avisos vigentes.
  - Dado condomínio sem dados, quando ADMIN abre o painel, então vê zeros e orientações de primeiro cadastro sem erros.
  - Dado falha em um bloco de dados, quando o painel carrega, então os demais blocos continuam visíveis e o bloco com falha oferece nova tentativa.
  - Dado MORADOR sem vínculos ativos, quando abre o painel, então vê estado vazio explicativo sem dados de terceiros.
- **Definição de pronto:** painel inicial funcionando para ambos os papéis, com indicadores corretos, atalhos permitidos, estados de carregamento/vazio/erro e isolamento de dados.
- **Fora do escopo desta spec:** gráficos analíticos, filtros de período no painel, exportação, personalização de widgets, notificações e dados em tempo real.

### Spec 10 — Validação integrada de permissões, integridade e experiência

- **Fase:** Fase 5 — Consolidação e validação
- **Objetivo (o quê):** revisar e corrigir o sistema de ponta a ponta para garantir que permissões, transições de estado, unicidade, integridade de dados e estados de interface valham em todos os módulos, inclusive em acessos diretos por URL e ações fora da interface.
- **Intenção (por quê):** evitar que regras existam só na tela, que dados fiquem inconsistentes entre módulos ou que erros técnicos exponham informações sensíveis ao usuário final.
- **Contexto:** executada após as Specs 01–09; percorre todos os fluxos e valida as regras transversais definidas na seção 7.
- **Atores:** ADMIN, MORADOR e visitante não autenticado (testes de tentativa de acesso).
- **Descrição do comportamento:**
  - Toda rota interna e toda ação (criar, editar, alterar status, cancelar, excluir, registrar/desfazer pagamento, comentar) valida sessão, papel e vínculo com o recurso no servidor; tentativas indevidas são bloqueadas com mensagem genérica e sem dados do recurso.
  - Transições de estado inválidas (ocorrência e taxa) e violações de unicidade (unidade, morador, vínculo, taxa por competência) são rejeitadas no servidor, mesmo com requisição direta.
  - Ações destrutivas ou irreversíveis (excluir aviso/unidade sem histórico, inativar morador/unidade, cancelar taxa, desfazer pagamento) exigem confirmação e refletem imediatamente nas telas dos demais papéis.
  - Estados de carregamento, vazio e erro são revisados em todas as telas; mensagens são claras em pt-BR e nunca exibem stack trace, token, senha ou detalhes internos do banco.
  - Sessão expirada ou usuário inativado durante o uso: a próxima ação é interrompida, a sessão é encerrada e o usuário volta ao login com aviso.
  - Interface revisada em telas pequenas e grandes: navegação acessível por teclado, foco visível, rótulos em campos, contraste adequado e sem quebra de layout nos fluxos principais.
- **Entradas e saídas:**
  - Entradas: roteiros de teste de todos os módulos com os dois papéis e tentativas de acesso indevido.
  - Saídas: sistema corrigido, relatório breve de validação com resultados e eventuais limitações remanescentes.
- **Dados/entidades envolvidos (conceitual):** todos os definidos nas Specs 01–09; foco em permissões, transições, unicidade e integridade referencial (unidade ↔ vínculo ↔ taxa ↔ ocorrência).
- **Estados e transições:** não se aplica como entidade; valida que todas as transições das Specs 05–08 são respeitadas e que estados terminais (`Cancelada`) permanecem bloqueados.
- **Regras de negócio:** todas as regras da seção 7; em especial, autorização no servidor, isolamento do MORADOR, histórico preservado, ausência de exclusão física de dados financeiros/de ocorrências e não exposição de dados pessoais/sensíveis.
- **Validações:** matriz de permissões por papel para cada operação; testes de transições válidas/inválidas; testes de duplicidade; testes de acesso a recursos de outra unidade/morador; testes de sessão expirada/inativação; revisão de estados vazios/erro e acessibilidade básica.
- **Fluxo do usuário (passo a passo):**
  1. Percorrer o fluxo de cada papel (ADMIN e MORADOR) em todos os módulos.
  2. Tentar acessar rotas/ações de ADMIN como MORADOR e recursos de terceiros por URL/requisição direta.
  3. Tentar transições inválidas, duplicidades e ações sem confirmação.
  4. Corrigir divergências e reexecutar os roteiros até que todos passem.
- **Casos de borda e erros:** qualquer falha de autorização encontrada é tratada como bloqueante; inconsistências entre tela e servidor são corrigidas no servidor; mensagens técnicas são substituídas por mensagens amigáveis; problemas de layout em telas pequenas nos fluxos principais são corrigidos; se algum item não puder ser validado, registrar como limitação conhecida.
- **Impacto no existente:** pode ajustar qualquer tela/ação das Specs 01–09, sem ampliar escopo funcional.
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado MORADOR autenticado, quando tenta qualquer operação administrativa por ação direta, então o servidor bloqueia sem executar nem retornar dados.
  - Dado usuário de outra unidade, quando tenta abrir ocorrência ou taxa por identificador direto, então o sistema não revela nem retorna o recurso.
  - Dado qualquer formulário com dados inválidos, quando enviado, então o servidor rejeita com mensagens claras por campo.
  - Dado sessão expirada ou morador inativado, quando executa uma ação, então a ação não é concluída e ele volta ao login com aviso.
  - Dado erro inesperado no servidor, quando exibido ao usuário, então a mensagem é genérica e não contém detalhes técnicos, tokens ou dados sensíveis.
  - Dado teclado apenas, quando navega pelos fluxos principais, então campos e ações essenciais são alcançáveis e acionáveis.
- **Definição de pronto:** roteiros de permissão, transições, unicidade, sessão e estados de interface executados com sucesso; nenhuma falha bloqueante conhecida em aberto; limitações remanescentes documentadas.
- **Dependências:** Specs 01 a 09 concluídas.
- **Fora do escopo desta spec:** novas funcionalidades, testes de carga/performance avançados, auditoria de segurança externa, testes automatizados exaustivos de UI, internacionalização e conformidade legal formal (LGPD).

## 14. Ordem recomendada de implementação

1. Spec 01 — Autenticação, sessão e controle de acesso por papel
2. Spec 02 — Gestão de unidades
3. Spec 03 — Gestão de moradores e vínculos com unidades
4. Spec 04 — Avisos: publicação e leitura
5. Spec 05 — Ocorrências: abertura e acompanhamento pelo morador
6. Spec 06 — Ocorrências: triagem, andamento e encerramento pelo administrador
7. Spec 07 — Taxas: geração, edição, cancelamento e registro de pagamento
8. Spec 08 — Taxas: consulta pelo morador
9. Spec 09 — Painel inicial por papel
10. Spec 10 — Validação integrada de permissões, integridade e experiência

Seguir esta ordem evita construir telas que dependem de entidades ainda inexistentes: primeiro vem o acesso e os cadastros base (unidades e moradores), depois os módulos que os referenciam (avisos, ocorrências e taxas), em seguida o painel consolidado e, por fim, a validação integrada de todas as regras transversais. Cada spec pode ser implementada e verificada isoladamente, desde que suas dependências já estejam concluídas. As suposições marcadas ao longo do documento devem ser confirmadas antes de iniciar a implementação ou ajustadas no PRD.

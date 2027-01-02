# Sorg — Cockpit Financeiro

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-3-6E9F18?logo=vitest&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Double--Stage-2496ED?logo=docker&logoColor=white)

> **"Quanto eu posso gastar HOJE sem comprometer as minhas contas do mês?"**

O **Sorg** é um cockpit financeiro web (desktop-first e responsivo/PWA) construído em **Next.js (App Router)** com **BFF nativo via gRPC/Protobuf** para consumo do back-end **Spring Boot + OracleDB + Redis**, complementando o uso rápido pelo Bot do Telegram.

---

## Principais Funcionalidades

- **Cockpit Único (`/`)**: unifica **Posição Patrimonial**, **Fluxo do Período**, **Gráficos Interativos (`Recharts`)**, **Extrato Auditável** com categorização inline e **Próximos Vencimentos**, com *cross-filtering* sincronizado na URL.
- **Princípio da Prudência**: calcula o **Saldo Livre** descontando apenas saídas de compromissos ativos ainda não vencidos no mês, mantendo receitas futuras separadas na projeção de fim de mês.
- **Cota Diária de Hoje**: acompanhamento imediato do saldo disponível para o dia atual com destaque visual em caso de estouro da cota.
- **Lançamentos Rápidos (`+ Lançar` / atalho `N`)**: slide-over drawer com preview em tempo real do impacto na Cota de Hoje e no Saldo Livre, suporte a lançamentos `DIARIO` e `MENSAL`, categorias e idempotência (`x-idempotency-key`).
- **Compromissos Recorrentes & Parcelados (`/compromissos`)**: gestão de despesas/receitas fixas (`INDEFINIDO`) e parceladas (`PARCELADO`) com liquidação automática no vencimento e linha do tempo de quitação.
- **Autenticação Segura via Telegram (`/login`, `/onboarding`, `/perfil`)**: validação HMAC-SHA256 com `crypto.timingSafeEqual`, proteção anti-replay (24h) e cookie de sessão assinado (`HttpOnly; Secure; SameSite=Lax`).
- **Design System Dark-first & Light Mode**: direção visual *Ardósia Mineral & Petróleo Técnico*, tipografia `IBM Plex Sans` (`tabular-nums`) + `Source Serif 4` e contraste verificado WCAG AA/AAA.

---

## Arquitetura

```mermaid
flowchart LR
    Browser["Browser / PWA<br/>(Next.js Client)"]
    BFF["Next.js BFF (Server)<br/>Route Handlers + Cookie HttpOnly"]
    Backend["Back-end Spring Boot<br/>gRPC Server (backend:9090)"]

    Browser -- "HTTPS + Cookie Assinado" --> BFF
    BFF -- "gRPC + Protobuf (pennyworth-net)<br/>x-service-token + x-telegram-id" --> Backend
```

- **Segurança no BFF**: segredos (`TELEGRAM_BOT_TOKEN`, `BOT_SERVICE_TOKEN`, `SESSION_SECRET`) existem exclusivamente no servidor — nunca expostos via `NEXT_PUBLIC_`.
- **Fonte única da verdade**: o back-end concentra 100% das regras financeiras, persistência e virada de dia/mês (*lazy rollover*); o front-end revalida o estado após cada mutação.

---

## Stack Tecnológica

| Camada | Tecnologia |
| :--- | :--- |
| Framework & BFF | Next.js 15 (App Router, `output: "standalone"`), React 19, TypeScript 5.8 |
| Estilização & UI | Tailwind CSS v4, Lucide React, Recharts |
| Comunicação RPC | `@grpc/grpc-js`, `@grpc/proto-loader`, Protobuf (`assistente_financeiro.proto`) |
| Testes | Vitest 3 |
| Containerização | Docker (build *double-stage* sobre `node:22-alpine`), Docker Compose |
| CI/CD | GitHub Actions (typecheck, testes, build Next.js, build + smoke test Docker e release GHCR) |

---

## Estrutura do Repositório

```text
.
├── .github/workflows/
│   ├── ci.yml                     # CI: Typecheck, Vitest, Build Next.js e Smoke Test Docker
│   └── docker-publish.yml         # CD: Publicação da imagem Docker no GHCR em tags v*.*.*
├── front-end/
│   ├── proto/                     # Contrato Protobuf consumido pelo BFF gRPC
│   ├── public/                    # Manifest PWA e ícones
│   ├── src/
│   │   ├── app/                   # Páginas App Router e Route Handlers (/api/*)
│   │   ├── components/            # Componentes do Cockpit, Gráficos e Drawers
│   │   └── lib/                   # Cliente gRPC, sessão, HMAC Telegram, moeda e testes
│   ├── Dockerfile                 # Build double-stage (builder -> runner standalone)
│   ├── docker-compose.yml         # Compose local da pasta front-end
│   └── .env.example               # Modelo de variáveis de ambiente
├── docker-compose.yml             # Compose principal na raiz do repositório
├── assistente_financeiro.proto    # Contrato gRPC de referência
├── DESIGN-SPEC.md                 # Especificação visual & Design System (Penpot)
└── ESPECIFICACAO-FRONTEND.md      # Especificação funcional e regras de negócio
```

---

## Configuração de Ambiente

Copie o arquivo de exemplo e preencha os valores reais (nunca commite `.env`):

```bash
cp front-end/.env.example front-end/.env
```

| Variável | Escopo | Descrição |
| :--- | :--- | :--- |
| `TELEGRAM_BOT_TOKEN` | Server (segredo) | Token do bot gerado pelo `@BotFather` para validar HMAC-SHA256 |
| `BOT_SERVICE_TOKEN` | Server (segredo) | Token compartilhado enviado na metadata `x-service-token` ao gRPC |
| `SESSION_SECRET` | Server (segredo) | Chave aleatória (mín. 32 caracteres) para assinar o cookie de sessão |
| `GRPC_BACKEND_HOST` | Server | Endereço do back-end gRPC (`localhost:9090` local / `backend:9090` no Docker) |
| `GRPC_USE_TLS` | Server | `true` para gRPC com TLS, `false` em rede interna |
| `DEV_AUTH_BYPASS` | Server | Permite login de desenvolvimento local (`false` obrigatório em produção) |
| `ALLOW_SELF_REGISTRATION` | Server | Controla auto-cadastro em `/onboarding` e `POST /api/usuario` (`false` por padrão — bloqueia contas não pré-cadastradas) |
| `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` | Público (build) | Username do bot sem `@` para o Telegram Login Widget |
| `NEXT_PUBLIC_APP_URL` | Público (build) | URL pública da aplicação (ex.: `http://localhost:3000`) |

---

## Executando Localmente

**Pré-requisitos:** Node.js 22+ e npm.

```bash
cd front-end
npm ci
npm run dev
```

A aplicação estará disponível em `http://localhost:3000`.

### Scripts de Qualidade e Testes

```bash
cd front-end
npx tsc --noEmit   # Verificação de tipos TypeScript
npm test           # Executa a suíte unitária com Vitest
npm run build      # Gera o build de produção (standalone)
```

---

## Executando com Docker & Docker Compose

O [Dockerfile](./front-end/Dockerfile) utiliza uma arquitetura **double-stage** (`builder` → `runner`) sobre `node:22-alpine` com `output: "standalone"` do Next.js:

1. **Stage 1 (`builder`)**: instala dependências com cache de build (`npm ci`) e compila o bundle standalone.
2. **Stage 2 (`runner`)**: copia apenas `.next/standalone`, `.next/static`, `public` e `proto`, executando como usuário não-root (`nextjs`) com `HEALTHCHECK` nativo em `/api/auth/session`.

### Subindo com Docker Compose

Garanta que a rede externa compartilhada com o back-end exista:

```bash
docker network create pennyworth-net
```

Suba o serviço a partir da raiz do repositório:

```bash
docker compose up --build -d
```

Para acompanhar logs e saúde do container:

```bash
docker compose ps
docker compose logs -f sorg-frontend
```

Para parar e remover o container:

```bash
docker compose down
```

---

## CI/CD (GitHub Actions)

O repositório inclui dois workflows prontos em `.github/workflows/`:

1. **[`ci.yml`](./.github/workflows/ci.yml)** (executado em `push` e `pull_request` para `main`/`develop`):
   - Executa `npm ci`, `npx tsc --noEmit`, `npm test` (Vitest) e `npm run build`.
   - Valida a sintaxe dos arquivos `docker-compose.yml`.
   - Constrói a imagem Docker *double-stage* com cache do Buildx (GHA) e executa um **smoke test** subindo o container e verificando a resposta de `/api/auth/session`.
2. **[`docker-publish.yml`](./.github/workflows/docker-publish.yml)** (executado em tags semânticas `v*.*.*` ou disparo manual):
   - Roda typecheck e testes antes do release.
   - Publica a imagem versionada no **GitHub Container Registry (`ghcr.io`)**.

---

## Documentação Complementar

- [ESPECIFICACAO-FRONTEND.md](./ESPECIFICACAO-FRONTEND.md) — Regras de negócio, modelagem de dados e contrato de integração BFF/gRPC.
- [DESIGN-SPEC.md](./DESIGN-SPEC.md) — Design tokens, tipografia, paleta e mapa completo de telas.
- [assistente_financeiro.proto](./assistente_financeiro.proto) — Definição Protobuf dos serviços gRPC.

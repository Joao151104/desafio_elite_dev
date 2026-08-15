# Plataforma de Ingressos

Plataforma completa de venda de ingressos (estilo Sympla): navegação e busca de eventos, criação e gestão de eventos pelo organizador (incluindo sessões de cinema com dados do filme importados do TMDb), reserva com mapa de assentos (eventos com lugar marcado) ou por quantidade (pista/admissão geral), pagamento simulado, "Meus ingressos" com QR Code, compartilhamento de ingresso via link, e portaria com validação por câmera ou digitação manual.

## Stack

- **Backend**: Node.js + Express + TypeScript, Prisma ORM + MySQL, Redis (cache da listagem/busca de eventos), autenticação via Keycloak (JWT/JWKS).
- **Frontend**: React + Vite + TypeScript, React Router, TanStack Query, Tailwind CSS, `html5-qrcode` (leitura de QR pela câmera), `qrcode` (geração de QR no backend).
- **Infra**: Docker Compose orquestrando MySQL, Redis, Keycloak, backend e frontend.

## Papéis (roles)

- **ORGANIZER**: cria, publica e cancela eventos.
- **CUSTOMER**: navega, reserva, paga (simulado) e recebe ingressos.
- **GATE**: valida ingressos na portaria (câmera ou código manual).

## Pré-requisitos

- Docker e Docker Compose (`docker compose version`).
- Nenhuma outra dependência local é necessária — tudo roda em containers.

## Como rodar

1. Copie os arquivos de ambiente (os valores padrão já funcionam para rodar 100% localmente via Docker Compose):
   ```bash
   cp .env.example .env
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```
   A chave `TMDB_API_KEY` é **opcional**: sem ela, tudo funciona normalmente exceto a busca de filmes ao criar uma sessão de cinema (o organizador preenche título/pôster manualmente nesse caso). Se quiser usá-la, gere uma chave grátis em [developer.themoviedb.org](https://developer.themoviedb.org/docs) e preencha `backend/.env`.

2. Suba tudo:
   ```bash
   docker compose up -d --build
   ```
   Isso sobe: `mysql` (3306), `redis` (6379), `keycloak` (8080, realm `event-platform` importado automaticamente de `keycloak/realm-export.json`), `backend` (3000) e `frontend` (5173).

3. Aplique o schema do banco e semeie os dados de teste (o backend não roda migrations automaticamente ao subir, para não escrever no banco sem controle):
   ```bash
   docker exec event_platform_backend npx prisma db push --accept-data-loss
   docker exec event_platform_backend npm run prisma:seed
   ```
   O seed cria: 1 organizador, 2 clientes, 1 usuário de portaria, e 3 eventos publicados — um SEATED ("Noite do Rock", com mapa de assentos e um lugar já vendido para teste), um SEATED adicional ("Stand-up Comedy Night") e um GENERAL_ADMISSION ("Tech Conference 2026", ingresso por quantidade) — todos com ingressos disponíveis, prontos para reservar sem nenhum setup manual.

4. Acesse:
   - Frontend: http://localhost:5173
   - Backend (Swagger): http://localhost:3000/swagger
   - Keycloak (admin): http://localhost:8080 (usuário `admin` / senha `admin`)

### Contas de teste (login pelo e-mail, senha `changeme123` para todas)

| Papel | E-mail |
|---|---|
| Organizador | organizer@example.com |
| Cliente 1 | customer1@example.com |
| Cliente 2 | customer2@example.com |
| Portaria | gate@example.com |

## Fluxos para testar

- **Cliente**: login → página inicial (busca/filtro de eventos) → abrir "Noite do Rock" → selecionar assento no mapa → checkout → pagar (qualquer número de cartão aprova; número terminado em `0000` recusa, ex: `4111 1111 1111 0000`) → "Meus Ingressos" → ver QR Code → "Compartilhar" para gerar link público.
- **Portaria**: login com `gate@example.com` → tela "Portaria" → escolher o evento → ler o QR pela câmera (ou digitar o código manualmente) → resultado claro: válido / já utilizado / inválido / evento errado.
- **Organizador**: login com `organizer@example.com` → "Meus Eventos" → criar novo evento (SEATED ou GENERAL_ADMISSION) → publicar → cancelar (as reservas/ingressos daquele evento são automaticamente estornados e o estoque devolvido).

## Variáveis de ambiente

- Raiz `.env` / `backend/.env`: `DATABASE_URL` (string de conexão MySQL), `KEYCLOAK_ISSUER`/`KEYCLOAK_JWKS_URI`, `TICKET_SECRET` (segredo HMAC usado para assinar o código do ingresso — troque em produção), chave opcional do TMDb.
- `frontend/.env`: `VITE_API_URL`, `VITE_KEYCLOAK_URL`, `VITE_KEYCLOAK_REALM`, `VITE_KEYCLOAK_CLIENT_ID`.
- Os valores padrão em `docker-compose.yml` já apontam os serviços uns para os outros pela rede interna do Compose; normalmente não é preciso editar nada para rodar localmente.

## Decisões técnicas relevantes

- **Não vender o mesmo lugar duas vezes**: toda reserva roda dentro de uma transação Prisma; cada assento é atualizado com `UPDATE ... WHERE status = 'AVAILABLE'` (e cada tipo de ingresso de admissão geral com `WHERE availableQuantity >= quantidade`) — se a linha afetada for zero, a reserva falha com 409 e a transação é revertida. Testado manualmente com duas reservas concorrentes pelo mesmo assento: a segunda recebe `409 Assento indisponível`.
- **Hold de 10 minutos**: ao reservar, assentos ficam `HELD`/estoque decrementado por 10 minutos. A expiração é *preguiçosa* (lazy): qualquer operação subsequente sobre aquele evento primeiro libera holds e reservas vencidas — não há job/cron rodando em background.
- **Código de ingresso não forjável**: `codigo = "<ticketId>.<HMAC-SHA256(ticketId, TICKET_SECRET)>"`. A portaria recalcula o HMAC e compara em tempo constante (`crypto.timingSafeEqual`); sem o `TICKET_SECRET` do servidor não é possível gerar um código válido.
- **Pagamento simulado**: `POST /reservations/:id/payment` aprova por padrão; recusa se o número do cartão terminar em `0000` (ou via `{"simulate":"approve"|"decline"}` no corpo, usado pela UI como atalho de teste). Nenhuma transação financeira real ocorre.
- **Compartilhamento de ingresso**: gera um token aleatório (nunca o código de check-in) associado ao ingresso; a página pública `/shared/:token` mostra dados básicos e não permite novo check-in por essa via.
- **Busca de eventos sem table scan**: `GET /events` e `/events/search` (mesma implementação por baixo, a segunda só exige `q`) usam um índice `FULLTEXT` do MySQL sobre `title`+`description` (`ftx_events_title_description`). A busca roda em modo booleano com prefixo por palavra (`+termo*`), então tolera digitação parcial (ex.: "roc" encontra "Rock", "comedi" encontra "comediantes") sem varrer a tabela inteira — confirmado com `EXPLAIN` (`type: fulltext`, `key: ftx_events_title_description`). O filtro `city` continua sendo aplicado sobre `venue.name`/`venue.address`. Sem `keyword`, a listagem cai para uma consulta simples filtrada por `status = PUBLISHED`.
- **Importação de filme do TMDb**: o TMDb é usado só pelo organizador (`GET /organizer/movies/search`) para importar título/sinopse/pôster ao criar uma sessão de cinema.
- **Cache da listagem de eventos**: `GET /events`/`/events/search` ficam em cache no Redis por `EVENT_CACHE_TTL_SECONDS` (60s por padrão), por combinação de `keyword`+`city` (`CachedEventRepository`). É invalidado imediatamente ao publicar, editar ou cancelar um evento — não depende só do TTL. Fail-open: se o Redis cair, cai direto pra consulta no MySQL sem quebrar a request.


## Estrutura do repositório

```
backend/    API REST (Clean Architecture: domain / application / infrastructure / interfaces)
frontend/   SPA React (features: events, booking, tickets, gate, organizer)
keycloak/   Realm exportado (roles, clients, usuários de teste)
database/   Scripts de inicialização do MySQL (schema do Keycloak)
```

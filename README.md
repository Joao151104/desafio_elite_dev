# Plataforma de Ingressos

Plataforma completa de venda de ingressos (estilo Ticketmaster/Sympla): navegação e busca de eventos (internos + Ticketmaster/TMDb ao vivo), criação e gestão de eventos pelo organizador, reserva com mapa de assentos (eventos com lugar marcado) ou por quantidade (pista/admissão geral), pagamento simulado, "Meus ingressos" com QR Code, compartilhamento de ingresso via link, e portaria com validação por câmera ou digitação manual.

## Stack

- **Backend**: Node.js + Express + TypeScript, Prisma ORM + MySQL, Redis (cache), autenticação via Keycloak (JWT/JWKS).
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
   As chaves `TICKETMASTER_API_KEY` e `TMDB_API_KEY` são **opcionais**: sem elas, `/events` funciona normalmente mostrando só os eventos internos (o backend degrada com segurança, veja "Limitações conhecidas"). Se quiser ver eventos externos ao vivo, gere chaves grátis em [developer.ticketmaster.com](https://developer.ticketmaster.com/products-and-docs/apis/discovery-api/v2) e [developer.themoviedb.org](https://developer.themoviedb.org/docs) e preencha `backend/.env`.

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

- Raiz `.env` / `backend/.env`: `DATABASE_URL` (string de conexão MySQL), `KEYCLOAK_ISSUER`/`KEYCLOAK_JWKS_URI`, `REDIS_URL`, `TICKET_SECRET` (segredo HMAC usado para assinar o código do ingresso — troque em produção), chaves opcionais da Ticketmaster/TMDb.
- `frontend/.env`: `VITE_API_URL`, `VITE_KEYCLOAK_URL`, `VITE_KEYCLOAK_REALM`, `VITE_KEYCLOAK_CLIENT_ID`.
- Os valores padrão em `docker-compose.yml` já apontam os serviços uns para os outros pela rede interna do Compose; normalmente não é preciso editar nada para rodar localmente.

## Decisões técnicas relevantes

- **Não vender o mesmo lugar duas vezes**: toda reserva roda dentro de uma transação Prisma; cada assento é atualizado com `UPDATE ... WHERE status = 'AVAILABLE'` (e cada tipo de ingresso de admissão geral com `WHERE availableQuantity >= quantidade`) — se a linha afetada for zero, a reserva falha com 409 e a transação é revertida. Testado manualmente com duas reservas concorrentes pelo mesmo assento: a segunda recebe `409 Assento indisponível`.
- **Hold de 10 minutos**: ao reservar, assentos ficam `HELD`/estoque decrementado por 10 minutos. A expiração é *preguiçosa* (lazy): qualquer operação subsequente sobre aquele evento primeiro libera holds e reservas vencidas — não há job/cron rodando em background.
- **Código de ingresso não forjável**: `codigo = "<ticketId>.<HMAC-SHA256(ticketId, TICKET_SECRET)>"`. A portaria recalcula o HMAC e compara em tempo constante (`crypto.timingSafeEqual`); sem o `TICKET_SECRET` do servidor não é possível gerar um código válido.
- **Pagamento simulado**: `POST /reservations/:id/payment` aprova por padrão; recusa se o número do cartão terminar em `0000` (ou via `{"simulate":"approve"|"decline"}` no corpo, usado pela UI como atalho de teste). Nenhuma transação financeira real ocorre.
- **Compartilhamento de ingresso**: gera um token aleatório (nunca o código de check-in) associado ao ingresso; a página pública `/shared/:token` mostra dados básicos e não permite novo check-in por essa via.
- **Busca de eventos sem table scan**: `GET /events` e `/events/search` (mesma implementação por baixo, a segunda só exige `q`) usam um índice `FULLTEXT` do MySQL sobre `title`+`description` (`ftx_events_title_description`). A busca roda em modo booleano com prefixo por palavra (`+termo*`), então tolera digitação parcial (ex.: "roc" encontra "Rock", "comedi" encontra "comediantes") sem varrer a tabela inteira — confirmado com `EXPLAIN` (`type: fulltext`, `key: ftx_events_title_description`). O filtro `city` continua sendo aplicado sobre `venue.name`/`venue.address`. Sem `keyword`, a listagem cai para uma consulta simples filtrada por `status = PUBLISHED`.
- **Importação de filme do TMDb**: o TMDb é usado só pelo organizador (`GET /organizer/movies/search`) para importar título/sinopse/pôster ao criar uma sessão de cinema — o evento criado é sempre interno e vendido por esta plataforma. Não existe mais um card "TMDB" não-comprável na listagem pública.

## Limitações conhecidas

- **Deploy público**: não foi feito deploy em nuvem (Vercel/Railway/etc.) — o foco foi um ambiente Docker Compose local robusto e fácil de rodar. Ver seção "Como rodar".
- **Provisionamento de usuário no primeiro login**: o backend cria/atualiza o `User` local a partir do token do Keycloak no primeiro request autenticado, reconciliando por e-mail (o `keycloakId` semeado no banco é provisório e é corrigido automaticamente no primeiro login real). Isso significa que login funciona mesmo se o Keycloak for reimportado ou os IDs internos mudarem entre ambientes.
- **Ticketmaster**: sem `TICKETMASTER_API_KEY`, o endpoint `/events` funciona normalmente e mostra apenas eventos internos (a chamada externa falha silenciosamente e é registrada no log do backend). Eventos `source: "TICKETMASTER"` não são reserváveis nesta plataforma — aparecem só como descoberta, com link para o site oficial.
- **Busca full-text**: por ser MySQL InnoDB `FULLTEXT` em modo booleano, palavras com menos de 3 caracteres não geram termo de busca (limitação do `innodb_ft_min_token_size` padrão) e a relevância é a do próprio MySQL (não é um "fuzzy match" tolerante a qualquer erro de digitação, é prefixo por palavra).
- **Migrações do banco**: usamos `prisma db push` (schema é aplicado diretamente) em vez de um histórico de migrations versionado — adequado para o escopo do desafio.
- **Mapa de assentos**: layout é uma grade simples linha×coluna (não representa a geometria real de uma sala), suficiente para demonstrar seleção múltipla e o hold sem venda duplicada.
- **Leitura de QR pela câmera**: depende de permissão de câmera do navegador (exige HTTPS ou `localhost`); a digitação manual do código está sempre disponível como alternativa, conforme exigido.
- **E-mail/nota fiscal/recuperação de senha**: propositalmente fora de escopo, conforme o enunciado do desafio.

## Estrutura do repositório

```
backend/    API REST (Clean Architecture: domain / application / infrastructure / interfaces)
frontend/   SPA React (features: events, booking, tickets, gate, organizer)
keycloak/   Realm exportado (roles, clients, usuários de teste)
database/   Scripts de inicialização do MySQL (schema do Keycloak)
```

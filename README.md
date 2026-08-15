# Plataforma de Ingressos

Deploy: https://ec2-3-142-150-55.us-east-2.compute.amazonaws.com

> **Aviso de certificado ao acessar pelo link acima:** o HTTPS ali usa um certificado autoassinado (não emitido por uma autoridade confiável), então o navegador vai mostrar um aviso de "conexão não é privada"/"site inseguro" na primeira visita. Isso acontece porque o domínio da AWS (`*.amazonaws.com`) não pode receber certificado do Let's Encrypt — é bloqueado por política deles — e a EC2 não tem um domínio próprio configurado. Pra acessar: clique em "Avançado" (ou "Detalhes") → "Ir para o site mesmo assim" / "Visitar este site". É seguro nesse caso — é o mesmo servidor, só não tem certificado de terceiro confiável validando o domínio.

## Stack

- **Backend**: Node.js + Express, Prisma + MySQL, Redis (cache), Keycloak (auth).
- **Frontend**: React.
- **Infra**: Docker Compose (MySQL, Redis, Keycloak, backend, frontend, nginx).

## Papéis

| Papel | Pode |
|---|---|
| ORGANIZER | criar, editar, publicar e cancelar eventos; ver dashboard de vendas |
| CUSTOMER | buscar eventos, reservar, pagar, ver/compartilhar ingressos |
| GATE | validar ingressos na portaria |

## Como rodar

Pré-requisito: Docker + Docker Compose. Nada mais precisa estar instalado.

1. Copie o `.env` e gere o certificado autoassinado (usado pelo nginx na porta 443):
   ```bash
   cp .env.example .env
   mkdir -p certs
   openssl req -x509 -newkey rsa:2048 -nodes \
     -keyout certs/dev-key.pem -out certs/dev-cert.pem -days 3650 \
     -subj "/CN=event-platform-dev" \
     -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
   ```

   Depois de copiar, abra o `.env` e preencha `TMDB_API_KEY` com uma chave gratuita do [TMDb](https://developer.themoviedb.org/docs) — sem ela, a importação automática de dados de filme ao criar uma sessão de cinema fica desativada (o resto da aplicação funciona normalmente). Ajuste também `PUBLIC_DOMAIN` se for acessar por outro host além de `localhost` (veja mais abaixo), e os demais parâmetros (`COOKIE_SECURE`, `EVENT_CACHE_TTL_SECONDS`, `TICKET_SECRET`, etc.) — os valores padrão já funcionam para rodar localmente.

2. Suba tudo:
   ```bash
   docker compose up -d --build
   ```

3. Aplique o schema e semeie dados de teste:
   ```bash
   docker exec event_platform_backend npx prisma db push --accept-data-loss
   docker exec event_platform_backend npm run prisma:seed
   ```

4. Acesse:
   - App: http://localhost
   - Swagger: http://localhost/swagger
   - Keycloak admin: http://localhost:8080 (`admin` / `admin`)

O nginx serve frontend e API no mesmo domínio, sem porta na URL. Pra acessar de outra máquina (ex: celular na rede local), troque `PUBLIC_DOMAIN` no `.env` pelo IP/host correto, regenere o certificado com esse host no `subjectAltName`, e suba de novo.

### Contas de teste

Senha `changeme123` para todas.

| Papel | E-mail |
|---|---|
| Organizador | organizer@example.com |
| Cliente | customer1@example.com |
| Cliente | customer2@example.com |
| Portaria | gate@example.com |

## Fluxos pra testar

- **Cliente**: login → buscar evento → escolher assento/quantidade → checkout → pagar (qualquer cartão aprova; terminado em `0000` recusa) → "Meus Ingressos" → QR Code → compartilhar link.
- **Portaria**: login com `gate@example.com` → escolher evento → ler QR pela câmera ou digitar código.
- **Organizador**: login com `organizer@example.com` → criar evento → publicar → ver "Ver vendas" (dashboard por evento) e "Dashboard" (visão geral) → editar ou cancelar.

## Decisões técnicas

- **Concorrência**: reserva roda em transação, com `UPDATE ... WHERE status = 'AVAILABLE'`; se zero linhas forem afetadas, retorna 409. Duas pessoas não conseguem reservar o mesmo assento.
- **Hold de 10 minutos**: assento/estoque reservado expira sozinho de forma preguiçosa — não há cron, cada operação seguinte no evento limpa holds vencidos antes de continuar.
- **Código de ingresso não forjável**: `<ticketId>.<HMAC-SHA256(ticketId, TICKET_SECRET)>`, validado com comparação em tempo constante.
- **Pagamento simulado**: sempre aprova, exceto cartão terminado em `0000`.
- **Busca sem table scan**: índice FULLTEXT do MySQL em título/descrição, com prefixo por palavra.
- **Cache de listagem**: Redis, TTL de 60s, invalidado na hora ao publicar/editar/cancelar evento; fail-open se o Redis cair.
- **Cookies de sessão**: `httpOnly` sempre; `sameSite`/`secure` dependem de `COOKIE_SECURE` no `.env` — pense duas vezes antes de mudar, é fácil quebrar login silenciosamente.

## Estrutura

```
backend/    API REST (domain / application / infrastructure / interfaces)
frontend/   React (features: events, booking, tickets, gate, organizer)
keycloak/   Realm exportado (roles, clients, usuários de teste)
database/   Scripts de inicialização do MySQL
nginx.conf  Proxy reverso (frontend + API no mesmo domínio)
```

## Como usei IA neste projeto

Usei o Claude Code como apoio durante o desenvolvimento, principalmente para:

- Investigar bugs (ex: cookie de sessão sendo bloqueado entre origens diferentes, erro de `iss` do JWT batendo errado com o Keycloak).
- Ajudar a ajustar a infraestrutura (Docker Compose, nginx, certificados) junto comigo.
- Sugerir  pontos de UX e uma feature nova (dashboard de vendas), a partir de descrições do que eu queria.

Pra tarefas maiores, pedia uma investigação antes de qualquer mudança de código, revisava o diagnóstico e só então seguia pra implementação. As decisões de arquitetura e o resultado final foram sempre revisados por mim.

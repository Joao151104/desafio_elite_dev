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

## Testes (backend)

```bash
cd backend
npm install
npm test                 # testes unitários — não precisam de banco, rodam em <1s
```

Os testes unitários cobrem o código do ingresso (HMAC não forjável), a decisão de aprovar/recusar pagamento e a validação de datas ao criar evento.

Há também testes de integração, que rodam contra um MySQL de verdade e comprovam a garantia de concorrência (duas reservas simultâneas pelo mesmo assento — só uma vence) e a expiração preguiçosa de holds/reservas vencidas:

```bash
docker compose up -d mysql
DATABASE_URL="mysql://event_platform:event_platform@localhost:3306/event_platform" npm run test:integration
```

## Decisões por área

### Keycloak (autenticação)

- Autenticação delegada a um Identity Provider de verdade (Keycloak) em vez de reinventar login/senha/hash/reset — é o que uma empresa real faria, e evita reimplementar uma parte sensível e cheia de detalhe fino (JWT, JWKS, expiração, refresh).
- Realm inteiro (roles `ORGANIZER`/`CUSTOMER`/`GATE`, clients, usuários de teste) é versionado em `keycloak/realm-export.json` e importado automaticamente ao subir o container — ninguém precisa configurar nada manualmente no admin console pra rodar o projeto do zero.
- Dois clients: `event-platform-backend` (confidencial, valida token) e `event-platform-frontend` (público, usado no grant password que o backend faz em nome do usuário — o frontend nunca fala com o Keycloak diretamente, só com o backend).
- O backend valida o JWT localmente contra o JWKS do Keycloak (`KEYCLOAK_JWKS_URI`) a cada request — sem chamada de rede pro Keycloak no caminho quente, só a validação de assinatura.
- **Pegadinha que já me pegou**: o `iss` (issuer) dentro do token é definido pelo *host que o Keycloak recebeu na requisição*, não pelo domínio público. Como o backend fala com o Keycloak pela rede interna do Docker (`http://keycloak:8080`), o `KEYCLOAK_ISSUER` usado pra validar o token também precisa apontar pra esse host interno — usar o domínio público ali quebra a validação silenciosamente (todo login "funciona" mas toda chamada autenticada depois falha com 401).

### Backend

- Clean Architecture simplificada: `domain` (entidades/contratos) → `application` (use-cases, uma classe por operação de negócio) → `infrastructure` (Prisma, Redis, Keycloak, geração de QR/HMAC) → `interfaces/http` (rotas, controllers finos, middlewares). Controllers não têm lógica de negócio — só extraem request e chamam o use-case.
- **Concorrência**: reserva roda em transação, com `UPDATE ... WHERE status = 'AVAILABLE'` (ou `WHERE availableQuantity >= quantidade`); se zero linhas forem afetadas, retorna 409. Duas pessoas não conseguem reservar o mesmo assento — coberto por teste de integração disparando duas reservas em paralelo.
- **Hold de 10 minutos**: assento/estoque reservado expira sozinho de forma preguiçosa (`expireStaleHolds`) — não há cron nem job em background; toda operação seguinte sobre aquele evento libera holds e reservas vencidas antes de continuar.
- **Código de ingresso não forjável**: `<ticketId>.<HMAC-SHA256(ticketId, TICKET_SECRET)>`, validado com comparação em tempo constante (`timingSafeEqual`) — sem o segredo do servidor, não dá pra gerar um código válido.
- **Pagamento simulado**: sempre aprova, exceto cartão terminado em `0000` — dá pra testar os dois caminhos (aprovado/recusado) sem integrar um gateway de verdade.
- **Busca sem table scan**: índice FULLTEXT do MySQL em título/descrição, com prefixo por palavra.
- **Cache de listagem**: Redis, TTL de 60s, invalidado na hora ao publicar/editar/cancelar evento; fail-open se o Redis cair (a busca continua funcionando direto no MySQL).
- **Testes**: unitários pra lógica pura (HMAC, decisão de pagamento, validação de datas) e de integração contra MySQL real pra concorrência e expiração de hold — ver seção [Testes](#testes-backend).

### Frontend

- React + Vite + TypeScript, roteado por feature (`features/events`, `features/booking`, `features/tickets`, `features/gate`, `features/organizer`) em vez de por tipo de arquivo — cada feature junta sua própria chamada de API, componentes e lógica.
- TanStack Query pra todo estado de servidor (cache, loading, refetch) em vez de guardar isso em `useState`/`useEffect` manual — menos código, menos bug de sincronização.
- Sessão via cookie `httpOnly`, não `localStorage` — o token de acesso nunca fica acessível a JavaScript no browser (mitiga XSS roubando sessão). O preço disso é lidar com `SameSite`/`secure` corretamente (ver seção de Infra abaixo).
- Interceptor do axios tenta renovar a sessão (`/auth/refresh`) automaticamente num 401 antes de deslogar o usuário — evita expulsar alguém no meio de uma compra só porque o token de acesso (curta duração) expirou.
- Seleção de assento/quantidade sobrevive a um redirect pro login (guardada em `sessionStorage` enquanto o usuário não está autenticado) — sem isso, quem tentasse comprar sem estar logado perderia a escolha ao voltar da tela de login.

### Infra

- Docker Compose orquestra tudo: MySQL, Redis, Keycloak, backend, frontend e nginx — `docker compose up -d --build` sobe o ambiente inteiro sem instalar nada localmente além do Docker.
- **nginx como proxy reverso único**: frontend e API respondem no mesmo domínio/porta, sem porta na URL e sem CORS pra resolver — o browser trata tudo como mesma origem.

  Minha intenção original era HTTPS de verdade, com certificado confiável, sem aviso nenhum no navegador. Não foi direto — vale registrar o caminho até aqui:
  1. Comecei com certificado autoassinado direto no backend e no frontend, cada um na sua porta. Funcionava, mas gerava aviso de segurança em cada porta separadamente, e ainda tinha o problema de cookie de sessão bloqueado entre portas diferentes (mesmo host, portas = origens diferentes pro navegador).
  2. Tentei o Caddy, que emite certificado Let's Encrypt sozinho — mas esbarrei numa política do próprio Let's Encrypt: eles recusam emitir certificado pra domínios `*.amazonaws.com` (tratado como domínio de risco/compartilhado, que é justamente o hostname público que a AWS dá de graça pra instância). Sem domínio próprio, essa rota trava.
  3. Considerei um serviço de DNS gratuito (nip.io, que resolve `IP.nip.io` pro próprio IP sem cadastro) pra contornar o bloqueio — funcionaria, mas adicionava uma dependência externa só pra resolver esse detalhe, e decidi não bater esse martelo sem ter um domínio de verdade.
  4. Fechei com nginx como proxy reverso único, servindo HTTP na porta 80 e, na 443, um certificado autoassinado só pra evitar que navegadores que forçam upgrade automático pra HTTPS (o Safari faz isso, por exemplo) travem tentando conectar numa porta fechada. Ainda aparece o aviso de certificado ao cair na 443, mas pelo menos não quebra o acesso.

  Se algum dia isso for pra um domínio próprio, dá pra voltar pro Caddy (ou Certbot + nginx) e ter HTTPS sem aviso nenhum — a limitação real não era técnica, era só não ter um domínio que o Let's Encrypt aceite.
- **Cookies de sessão**: `httpOnly` sempre; `sameSite`/`secure` dependem de `COOKIE_SECURE` no `.env` — pense duas vezes antes de mudar isso, é fácil quebrar login silenciosamente (o sintoma é sempre o mesmo: login "funciona" mas a próxima chamada autenticada dá 401).

## Limitações conhecidas

- **Certificado do deploy é autoassinado.** O HTTPS em produção não tem certificado confiável (ver aviso no topo deste README e a seção "Por que HTTPS ficou desse jeito" acima) — o navegador mostra um aviso de segurança na primeira visita, que precisa ser aceito manualmente. Não é um bug, é uma limitação de infra sem domínio próprio.
- **Cobertura de teste é parcial.** O backend tem testes unitários e de integração cobrindo os pontos mais críticos e menos óbvios (concorrência na reserva, expiração de hold, código de ingresso não forjável, validação de datas). O frontend não tem nenhum teste automatizado ainda.
- **Mapa de assentos não é 100% instantâneo entre usuários.** A tela re-busca o mapa a cada 5s (polling) enquanto está aberta, então uma mudança feita por outra pessoa pode levar até esse tempo pra aparecer — não é um WebSocket com atualização imediata. Ver decisão em "Frontend" acima.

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

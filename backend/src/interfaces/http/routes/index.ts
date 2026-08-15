import { Router } from "express";
import { prisma } from "../../../infrastructure/prisma/client";
import { PrismaEventRepository } from "../../../infrastructure/repositories/PrismaEventRepository";
import { CachedEventRepository } from "../../../infrastructure/repositories/CachedEventRepository";
import { TMDbCatalog } from "../../../infrastructure/providers/TMDbCatalog";
import { redis } from "../../../infrastructure/redis/client";
import { ListEvents } from "../../../application/use-cases/ListEvents";
import { SearchMovies } from "../../../application/use-cases/SearchMovies";
import { CreateEvent } from "../../../application/use-cases/CreateEvent";
import { UpdateEvent } from "../../../application/use-cases/UpdateEvent";
import { PublishEvent } from "../../../application/use-cases/PublishEvent";
import { CancelEvent } from "../../../application/use-cases/CancelEvent";
import { ListMyEvents } from "../../../application/use-cases/ListMyEvents";
import { GetEventById } from "../../../application/use-cases/GetEventById";
import { GetEventSalesStats } from "../../../application/use-cases/GetEventSalesStats";
import { GetOrganizerDashboard } from "../../../application/use-cases/GetOrganizerDashboard";
import { CreateReservation } from "../../../application/use-cases/CreateReservation";
import { GetReservation } from "../../../application/use-cases/GetReservation";
import { PayReservation } from "../../../application/use-cases/PayReservation";
import { ListMyTickets } from "../../../application/use-cases/ListMyTickets";
import { ShareTicket } from "../../../application/use-cases/ShareTicket";
import { GetSharedTicket } from "../../../application/use-cases/GetSharedTicket";
import { ValidateCheckIn } from "../../../application/use-cases/ValidateCheckIn";
import { LookupCheckIn } from "../../../application/use-cases/LookupCheckIn";
import { GetPublicEvent } from "../../../application/use-cases/GetPublicEvent";
import { GetEventSeatMap } from "../../../application/use-cases/GetEventSeatMap";
import { AuthController } from "../controllers/AuthController";
import { EventController } from "../controllers/EventController";
import { HealthController } from "../controllers/HealthController";
import { OrganizerEventController } from "../controllers/OrganizerEventController";
import { MovieCatalogController } from "../controllers/MovieCatalogController";
import { ReservationController } from "../controllers/ReservationController";
import { TicketController } from "../controllers/TicketController";
import { CheckInController } from "../controllers/CheckInController";
import { authenticate, requireRole } from "../middlewares/authenticate";
import { asyncHandler } from "../asyncHandler";

export function buildRouter(): Router {
  const router = Router();

  const eventRepository = new CachedEventRepository(new PrismaEventRepository(prisma), redis);
  // O TMDb é usado apenas pelo organizador para importar dados de filme ao criar uma
  // sessão de cinema — o ingresso sempre é vendido por esta plataforma (ver /organizer/movies/search).
  const listEvents = new ListEvents(eventRepository);
  const searchMovies = new SearchMovies(new TMDbCatalog());
  const movieCatalogController = new MovieCatalogController(searchMovies);
  const eventController = new EventController(listEvents, new GetPublicEvent(prisma), new GetEventSeatMap(prisma));
  const healthController = new HealthController(prisma);

  const organizerEventController = new OrganizerEventController(
    new CreateEvent(prisma),
    new UpdateEvent(prisma, redis),
    new PublishEvent(prisma, redis),
    new CancelEvent(prisma, redis),
    new ListMyEvents(prisma),
    new GetEventById(prisma),
    new GetEventSalesStats(prisma),
    new GetOrganizerDashboard(prisma)
  );

  const reservationController = new ReservationController(
    new CreateReservation(prisma),
    new GetReservation(prisma),
    new PayReservation(prisma)
  );

  const ticketController = new TicketController(
    new ListMyTickets(prisma),
    new ShareTicket(prisma),
    new GetSharedTicket(prisma)
  );

  const checkInController = new CheckInController(new ValidateCheckIn(prisma), new LookupCheckIn(prisma));

  const authController = new AuthController();

  /**
   * @openapi
   * /auth/login:
   *   post:
   *     summary: Autentica no Keycloak e define os tokens em cookies httpOnly
   *     tags: [Auth]
   *     responses:
   *       200: { description: Login efetuado, retorna dados do usuário }
   *       401: { description: Credenciais inválidas }
   */
  router.post("/auth/login", asyncHandler(authController.login));

  /**
   * @openapi
   * /auth/refresh:
   *   post:
   *     summary: Renova a sessão a partir do refresh token guardado em cookie httpOnly
   *     tags: [Auth]
   *     responses:
   *       200: { description: Sessão renovada, retorna dados do usuário }
   *       401: { description: Sessão ausente ou expirada }
   */
  router.post("/auth/refresh", asyncHandler(authController.refresh));

  /**
   * @openapi
   * /auth/logout:
   *   post:
   *     summary: Encerra a sessão, limpando os cookies de autenticação
   *     tags: [Auth]
   *     responses:
   *       204: { description: Sessão encerrada }
   */
  router.post("/auth/logout", asyncHandler(authController.logout));

  /**
   * @openapi
   * /health:
   *   get:
   *     summary: Verifica a saúde da aplicação e da conexão com o banco
   *     tags: [Health]
   *     responses:
   *       200:
   *         description: Aplicação saudável
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 status:
   *                   type: string
   *                   example: ok
   */
  router.get("/health", asyncHandler(healthController.check));

  /**
   * @openapi
   * /events:
   *   get:
   *     summary: Lista/busca eventos internos publicados
   *     description: >
   *       Sem 'keyword', lista todos os eventos internos publicados. Com 'keyword', busca por
   *       título/descrição usando o índice FULLTEXT do MySQL (sem table scan), ordenado por
   *       relevância. 'city' filtra pelo nome/endereço do local em ambos os casos.
   *     tags: [Events]
   *     parameters:
   *       - in: query
   *         name: keyword
   *         schema:
   *           type: string
   *       - in: query
   *         name: city
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Lista de eventos
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 type: object
   */
  router.get("/events", asyncHandler(eventController.list));

  /**
   * @openapi
   * /events/search:
   *   get:
   *     summary: Mesma busca de /events, exigindo um termo (usada pela caixa de busca)
   *     tags: [Events]
   *     parameters:
   *       - in: query
   *         name: q
   *         required: true
   *         schema:
   *           type: string
   *         description: Termo de busca (usa índice FULLTEXT, casa palavras/prefixos)
   *       - in: query
   *         name: city
   *         schema:
   *           type: string
   *     responses:
   *       200:
   *         description: Lista de eventos encontrados, ordenados por relevância
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 type: object
   *       400:
   *         description: Parâmetro 'q' ausente
   */
  router.get("/events/search", asyncHandler(eventController.search));

  /**
   * @openapi
   * /events/{id}:
   *   get:
   *     summary: Detalha um evento publicado (público)
   *     tags: [Events]
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Evento }
   *       404: { description: Evento não encontrado }
   */
  router.get("/events/:id", asyncHandler(eventController.getOne));

  /**
   * @openapi
   * /events/{id}/seats:
   *   get:
   *     summary: Mapa de assentos de um evento SEATED publicado, com status atual (público)
   *     tags: [Events]
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Lista de assentos do evento }
   */
  router.get("/events/:id/seats", asyncHandler(eventController.getSeatMap));

  /**
   * @openapi
   * /organizer/events:
   *   post:
   *     summary: Cria um evento (SEATED ou GENERAL_ADMISSION) para o organizador autenticado
   *     tags: [Organizer]
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       201:
   *         description: Evento criado
   *   get:
   *     summary: Lista eventos do organizador autenticado
   *     tags: [Organizer]
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       200:
   *         description: Lista de eventos
   */
  /**
   * @openapi
   * /organizer/movies/search:
   *   get:
   *     summary: Busca filmes no TMDb para importar título/sinopse/pôster ao criar uma sessão de cinema
   *     tags: [Organizer]
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - in: query
   *         name: q
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Lista de filmes encontrados no TMDb }
   *       503: { description: TMDb indisponível ou TMDB_API_KEY não configurada }
   */
  router.get("/organizer/movies/search", authenticate, requireRole("ORGANIZER"), asyncHandler(movieCatalogController.search));

  router.post("/organizer/events", authenticate, requireRole("ORGANIZER"), asyncHandler(organizerEventController.create));
  router.get("/organizer/events", authenticate, requireRole("ORGANIZER"), asyncHandler(organizerEventController.listMine));

  /**
   * @openapi
   * /organizer/dashboard:
   *   get:
   *     summary: Resumo de vendas/faturamento de todos os eventos do organizador autenticado
   *     tags: [Organizer]
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       200: { description: Totais gerais e resumo por evento }
   */
  router.get("/organizer/dashboard", authenticate, requireRole("ORGANIZER"), asyncHandler(organizerEventController.dashboard));

  /**
   * @openapi
   * /organizer/events/{id}:
   *   get:
   *     summary: Detalha um evento
   *     tags: [Organizer]
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Evento }
   *   put:
   *     summary: Atualiza dados de um evento do organizador autenticado
   *     tags: [Organizer]
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Evento atualizado }
   */
  router.get("/organizer/events/:id", authenticate, requireRole("ORGANIZER"), asyncHandler(organizerEventController.getOne));
  router.put("/organizer/events/:id", authenticate, requireRole("ORGANIZER"), asyncHandler(organizerEventController.update));
  router.patch("/organizer/events/:id", authenticate, requireRole("ORGANIZER"), asyncHandler(organizerEventController.update));

  /**
   * @openapi
   * /organizer/events/{id}/publish:
   *   post:
   *     summary: Publica um evento em rascunho
   *     tags: [Organizer]
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Evento publicado }
   */
  router.post("/organizer/events/:id/publish", authenticate, requireRole("ORGANIZER"), asyncHandler(organizerEventController.publish));

  /**
   * @openapi
   * /organizer/events/{id}/cancel:
   *   post:
   *     summary: Cancela um evento, suas reservas e ingressos associados
   *     tags: [Organizer]
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Evento cancelado }
   */
  router.post("/organizer/events/:id/cancel", authenticate, requireRole("ORGANIZER"), asyncHandler(organizerEventController.cancel));

  /**
   * @openapi
   * /organizer/events/{id}/stats:
   *   get:
   *     summary: Estatísticas de vendas/faturamento de um evento do organizador autenticado
   *     tags: [Organizer]
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Ingressos vendidos, faturamento, ocupação e funil de reservas }
   */
  router.get("/organizer/events/:id/stats", authenticate, requireRole("ORGANIZER"), asyncHandler(organizerEventController.stats));

  /**
   * @openapi
   * /events/{id}/reservations:
   *   post:
   *     summary: Cria uma reserva (hold) de assentos ou itens de ingresso para um evento publicado
   *     tags: [Reservations]
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       201: { description: Reserva criada }
   *       409: { description: Assento ou ingresso indisponível }
   */
  router.post("/events/:id/reservations", authenticate, requireRole("CUSTOMER"), asyncHandler(reservationController.create));

  /**
   * @openapi
   * /reservations/{id}:
   *   get:
   *     summary: Consulta uma reserva (dono ou organizador do evento)
   *     tags: [Reservations]
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Reserva }
   */
  router.get("/reservations/:id", authenticate, asyncHandler(reservationController.getOne));

  /**
   * @openapi
   * /reservations/{id}/payment:
   *   post:
   *     summary: Processa o pagamento (simulado) de uma reserva pendente
   *     tags: [Reservations]
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Resultado do pagamento (aprovado ou recusado) }
   */
  router.post("/reservations/:id/payment", authenticate, asyncHandler(reservationController.pay));

  /**
   * @openapi
   * /me/tickets:
   *   get:
   *     summary: Lista os ingressos do usuário autenticado
   *     tags: [Tickets]
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       200: { description: Lista de ingressos }
   */
  router.get("/me/tickets", authenticate, requireRole("CUSTOMER"), asyncHandler(ticketController.listMine));

  /**
   * @openapi
   * /tickets/{id}/share:
   *   post:
   *     summary: Gera um link de compartilhamento somente-leitura para um ingresso
   *     tags: [Tickets]
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       201: { description: Link de compartilhamento gerado }
   */
  router.post("/tickets/:id/share", authenticate, asyncHandler(ticketController.share));

  /**
   * @openapi
   * /shared/{token}:
   *   get:
   *     summary: Consulta pública e somente-leitura de um ingresso compartilhado
   *     tags: [Tickets]
   *     parameters:
   *       - in: path
   *         name: token
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Dados públicos do ingresso }
   *       404: { description: Link inválido ou expirado }
   */
  router.get("/shared/:token", asyncHandler(ticketController.getShared));

  /**
   * @openapi
   * /checkin/lookup:
   *   post:
   *     summary: Consulta o que aconteceria ao validar um código, sem marcar o ingresso como usado
   *     description: Usado pela portaria para mostrar as informações do ingresso antes de confirmar a entrada.
   *     tags: [CheckIn]
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       200: { description: Resultado da consulta (VALID, ALREADY_USED, INVALID, WRONG_EVENT) }
   */
  router.post("/checkin/lookup", authenticate, requireRole("GATE"), asyncHandler(checkInController.lookup));

  /**
   * @openapi
   * /checkin/validate:
   *   post:
   *     summary: Confirma a entrada (marca o ingresso como usado e grava o check-in)
   *     tags: [CheckIn]
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       200: { description: Resultado da validação (VALID, ALREADY_USED, INVALID, WRONG_EVENT) }
   */
  router.post("/checkin/validate", authenticate, requireRole("GATE"), asyncHandler(checkInController.validate));

  return router;
}

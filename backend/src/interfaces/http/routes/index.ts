import { Router } from "express";
import { prisma } from "../../../infrastructure/prisma/client";
import { PrismaEventRepository } from "../../../infrastructure/repositories/PrismaEventRepository";
import { ListEvents } from "../../../application/use-cases/ListEvents";
import { EventController } from "../controllers/EventController";
import { HealthController } from "../controllers/HealthController";
import { authenticate } from "../middlewares/authenticate";

export function buildRouter(): Router {
  const router = Router();

  const eventRepository = new PrismaEventRepository(prisma);
  const listEvents = new ListEvents(eventRepository);
  const eventController = new EventController(listEvents);
  const healthController = new HealthController(prisma);

  router.get("/health", healthController.check);
  router.get("/events", authenticate, eventController.list);

  return router;
}

import { PrismaClient } from "@prisma/client";
import type Redis from "ioredis";
import { HttpError } from "../../interfaces/http/errors";
import { invalidateEventSearchCache } from "../../infrastructure/repositories/CachedEventRepository";

export class PublishEvent {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly redis: Redis | null
  ) {}

  async execute(eventId: string, organizerId: string) {
    const event = await this.prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new HttpError(404, "Evento não encontrado");
    if (event.organizerId !== organizerId) throw new HttpError(403, "Acesso negado");
    if (event.status === "CANCELLED") throw new HttpError(409, "Evento cancelado não pode ser publicado");

    const updated = await this.prisma.event.update({ where: { id: eventId }, data: { status: "PUBLISHED" } });
    await invalidateEventSearchCache(this.redis);
    return updated;
  }
}

import { PrismaClient } from "@prisma/client";
import type Redis from "ioredis";
import { HttpError } from "../../interfaces/http/errors";
import { invalidateEventSearchCache } from "../../infrastructure/repositories/CachedEventRepository";

export interface UpdateEventInput {
  title?: string;
  description?: string;
  posterUrl?: string;
  startsAt?: string;
  endsAt?: string;
}

export class UpdateEvent {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly redis: Redis | null
  ) {}

  async execute(eventId: string, organizerId: string, input: UpdateEventInput) {
    const event = await this.prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new HttpError(404, "Evento não encontrado");
    if (event.organizerId !== organizerId) throw new HttpError(403, "Acesso negado");

    const updated = await this.prisma.event.update({
      where: { id: eventId },
      data: {
        title: input.title,
        description: input.description,
        posterUrl: input.posterUrl,
        startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
        endsAt: input.endsAt ? new Date(input.endsAt) : undefined,
      },
    });
    await invalidateEventSearchCache(this.redis);
    return updated;
  }
}

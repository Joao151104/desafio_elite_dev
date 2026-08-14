import { PrismaClient } from "@prisma/client";
import { HttpError } from "../../interfaces/http/errors";

export class PublishEvent {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(eventId: string, organizerId: string) {
    const event = await this.prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new HttpError(404, "Evento não encontrado");
    if (event.organizerId !== organizerId) throw new HttpError(403, "Acesso negado");
    if (event.status === "CANCELLED") throw new HttpError(409, "Evento cancelado não pode ser publicado");

    return this.prisma.event.update({ where: { id: eventId }, data: { status: "PUBLISHED" } });
  }
}

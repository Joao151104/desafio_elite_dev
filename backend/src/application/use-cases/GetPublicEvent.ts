import { PrismaClient } from "@prisma/client";
import { HttpError } from "../../interfaces/http/errors";

export class GetPublicEvent {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(eventId: string) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      include: { venue: true, ticketTypes: true },
    });
    if (!event || event.status !== "PUBLISHED") {
      throw new HttpError(404, "Evento não encontrado");
    }
    return event;
  }
}

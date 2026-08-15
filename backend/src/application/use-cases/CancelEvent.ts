import { PrismaClient } from "@prisma/client";
import type Redis from "ioredis";
import { HttpError } from "../../interfaces/http/errors";
import { invalidateEventSearchCache } from "../../infrastructure/repositories/CachedEventRepository";

export class CancelEvent {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly redis: Redis | null
  ) {}

  async execute(eventId: string, organizerId: string) {
    const event = await this.prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new HttpError(404, "Evento não encontrado");
    if (event.organizerId !== organizerId) throw new HttpError(403, "Acesso negado");

    const cancelled = await this.prisma.$transaction(async (tx) => {
      const reservations = await tx.reservation.findMany({
        where: { eventId, status: { in: ["PENDING", "CONFIRMED"] } },
        include: { items: true, seats: true },
      });

      for (const reservation of reservations) {
        for (const item of reservation.items) {
          await tx.ticketType.update({
            where: { id: item.ticketTypeId },
            data: { availableQuantity: { increment: item.quantity } },
          });
        }

        if (reservation.seats.length > 0) {
          await tx.eventSeat.updateMany({
            where: { id: { in: reservation.seats.map((s) => s.eventSeatId) } },
            data: { status: "AVAILABLE", heldUntil: null },
          });
        }

        await tx.reservation.update({ where: { id: reservation.id }, data: { status: "CANCELLED" } });
      }

      await tx.ticket.updateMany({
        where: { eventId, status: "VALID" },
        data: { status: "CANCELLED" },
      });

      return tx.event.update({ where: { id: eventId }, data: { status: "CANCELLED" } });
    });

    await invalidateEventSearchCache(this.redis);
    return cancelled;
  }
}

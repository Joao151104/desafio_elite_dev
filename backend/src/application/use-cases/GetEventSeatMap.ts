import { PrismaClient } from "@prisma/client";
import { HttpError } from "../../interfaces/http/errors";
import { expireStaleHolds } from "../../infrastructure/repositories/expireStaleHolds";

export class GetEventSeatMap {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(eventId: string) {
    const event = await this.prisma.event.findUnique({ where: { id: eventId } });
    if (!event || event.status !== "PUBLISHED") {
      throw new HttpError(404, "Evento não encontrado");
    }
    if (event.type !== "SEATED") {
      throw new HttpError(400, "Evento não possui mapa de assentos");
    }

    await expireStaleHolds(this.prisma, eventId);

    const eventSeats = await this.prisma.eventSeat.findMany({
      where: { eventId },
      include: { seat: true, ticketType: true },
      orderBy: [{ seat: { rowLabel: "asc" } }, { seat: { seatNumber: "asc" } }],
    });

    return eventSeats.map((es) => ({
      eventSeatId: es.id,
      status: es.status,
      rowLabel: es.seat.rowLabel,
      seatNumber: es.seat.seatNumber,
      label: es.seat.label,
      x: Number(es.seat.x),
      y: Number(es.seat.y),
      seatType: es.seat.seatType,
      ticketTypeId: es.ticketTypeId,
      price: es.ticketType ? Number(es.ticketType.price) : null,
    }));
  }
}

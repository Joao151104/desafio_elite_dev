import { PrismaClient } from "@prisma/client";
import { HttpError } from "../../interfaces/http/errors";

export class GetReservation {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(reservationId: string, requesterId: string) {
    const reservation = await this.prisma.reservation.findUnique({
      where: { id: reservationId },
      include: {
        event: true,
        items: { include: { ticketType: true } },
        seats: { include: { eventSeat: { include: { seat: true, ticketType: true } } } },
        payment: true,
        tickets: true,
      },
    });
    if (!reservation) throw new HttpError(404, "Reserva não encontrada");

    const isOwner = reservation.userId === requesterId;
    const isOrganizer = reservation.event.organizerId === requesterId;
    if (!isOwner && !isOrganizer) throw new HttpError(403, "Acesso negado");

    return reservation;
  }
}

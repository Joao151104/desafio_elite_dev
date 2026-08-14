import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";
import { HttpError } from "../../interfaces/http/errors";
import { expireStaleHolds } from "../../infrastructure/repositories/expireStaleHolds";

const HOLD_MINUTES = 10;

export interface CreateReservationInput {
  userId: string;
  eventId: string;
  seatIds?: string[];
  items?: { ticketTypeId: string; quantity: number }[];
}

export class CreateReservation {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(input: CreateReservationInput) {
    const event = await this.prisma.event.findUnique({ where: { id: input.eventId } });
    if (!event) throw new HttpError(404, "Evento não encontrado");
    if (event.status !== "PUBLISHED") throw new HttpError(409, "Evento não está disponível para reservas");

    if (event.type === "SEATED") {
      if (!input.seatIds?.length) throw new HttpError(400, "seatIds é obrigatório para eventos com assentos");
      return this.reserveSeats(event.id, input.userId, input.seatIds);
    }

    if (!input.items?.length) throw new HttpError(400, "items é obrigatório para eventos de admissão geral");
    return this.reserveItems(event.id, input.userId, input.items);
  }

  private async reserveSeats(eventId: string, userId: string, seatIds: string[]) {
    return this.prisma.$transaction(async (tx) => {
      await expireStaleHolds(tx, eventId);

      const heldUntil = new Date(Date.now() + HOLD_MINUTES * 60 * 1000);

      for (const seatId of seatIds) {
        const result = await tx.eventSeat.updateMany({
          where: { id: seatId, eventId, status: "AVAILABLE" },
          data: { status: "HELD", heldUntil },
        });
        if (result.count === 0) {
          throw new HttpError(409, "Assento indisponível");
        }
      }

      const eventSeats = await tx.eventSeat.findMany({
        where: { id: { in: seatIds } },
        include: { ticketType: true, seat: true },
      });

      for (const es of eventSeats) {
        if (!es.ticketType) {
          throw new HttpError(400, `Assento ${es.seat.label} não possui tipo de ingresso/preço definido`);
        }
      }

      const totalAmount = eventSeats.reduce((sum, es) => sum + Number(es.ticketType!.price), 0);

      const reservation = await tx.reservation.create({
        data: {
          id: randomUUID(),
          userId,
          eventId,
          status: "PENDING",
          totalAmount,
          expiresAt: heldUntil,
        },
      });

      await tx.reservationSeat.createMany({
        data: eventSeats.map((es) => ({
          id: randomUUID(),
          reservationId: reservation.id,
          eventSeatId: es.id,
          price: es.ticketType!.price,
        })),
      });

      return tx.reservation.findUniqueOrThrow({
        where: { id: reservation.id },
        include: { seats: { include: { eventSeat: { include: { seat: true, ticketType: true } } } } },
      });
    });
  }

  private async reserveItems(eventId: string, userId: string, items: { ticketTypeId: string; quantity: number }[]) {
    return this.prisma.$transaction(async (tx) => {
      await expireStaleHolds(tx, eventId);

      const ticketTypes = await tx.ticketType.findMany({ where: { id: { in: items.map((i) => i.ticketTypeId) }, eventId } });
      const ticketTypeById = new Map(ticketTypes.map((tt) => [tt.id, tt]));

      let totalAmount = 0;

      for (const item of items) {
        const ticketType = ticketTypeById.get(item.ticketTypeId);
        if (!ticketType) throw new HttpError(404, "Tipo de ingresso não encontrado");

        const result = await tx.ticketType.updateMany({
          where: { id: item.ticketTypeId, availableQuantity: { gte: item.quantity } },
          data: { availableQuantity: { decrement: item.quantity } },
        });
        if (result.count === 0) {
          throw new HttpError(409, "Ingressos indisponíveis");
        }

        totalAmount += Number(ticketType.price) * item.quantity;
      }

      const expiresAt = new Date(Date.now() + HOLD_MINUTES * 60 * 1000);

      const reservation = await tx.reservation.create({
        data: {
          id: randomUUID(),
          userId,
          eventId,
          status: "PENDING",
          totalAmount,
          expiresAt,
        },
      });

      await tx.reservationItem.createMany({
        data: items.map((item) => ({
          id: randomUUID(),
          reservationId: reservation.id,
          ticketTypeId: item.ticketTypeId,
          quantity: item.quantity,
          unitPrice: ticketTypeById.get(item.ticketTypeId)!.price,
          totalPrice: Number(ticketTypeById.get(item.ticketTypeId)!.price) * item.quantity,
        })),
      });

      return tx.reservation.findUniqueOrThrow({
        where: { id: reservation.id },
        include: { items: { include: { ticketType: true } } },
      });
    });
  }
}

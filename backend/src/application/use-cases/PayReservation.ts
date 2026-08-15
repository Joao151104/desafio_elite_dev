import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";
import QRCode from "qrcode";
import { HttpError } from "../../interfaces/http/errors";
import { expireStaleHolds } from "../../infrastructure/repositories/expireStaleHolds";
import { buildTicketCode } from "../../infrastructure/ticketing/ticketCode";

export interface PayReservationInput {
  reservationId: string;
  userId: string;
  cardNumber?: string;
  cardHolder?: string;
  expiry?: string;
  cvv?: string;
  simulate?: "approve" | "decline";
}

export function decideOutcome(input: PayReservationInput): "approve" | "decline" {
  if (input.simulate) return input.simulate;
  if (input.cardNumber?.endsWith("0000")) return "decline";
  return "approve";
}

export class PayReservation {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(input: PayReservationInput) {
    const reservation = await this.prisma.reservation.findUnique({ where: { id: input.reservationId } });
    if (!reservation) throw new HttpError(404, "Reserva não encontrada");
    if (reservation.userId !== input.userId) throw new HttpError(403, "Acesso negado");

    return this.prisma.$transaction(async (tx) => {
      await expireStaleHolds(tx, reservation.eventId);

      const current = await tx.reservation.findUniqueOrThrow({ where: { id: reservation.id } });
      if (current.status !== "PENDING") {
        throw new HttpError(409, "Reserva não está pendente de pagamento");
      }
      if (current.expiresAt && current.expiresAt < new Date()) {
        throw new HttpError(409, "Reserva expirada");
      }

      const outcome = decideOutcome(input);

      // Payment.reservationId é único (uma reserva tem no máximo um registro de pagamento),
      // mas o cliente pode tentar pagar mais de uma vez (ex.: recusou e tentou de novo) —
      // por isso cada tentativa faz upsert no mesmo registro em vez de criar um novo.
      if (outcome === "decline") {
        const payment = await tx.payment.upsert({
          where: { reservationId: current.id },
          update: {
            status: "DECLINED",
            amount: current.totalAmount,
            provider: "FAKE",
            transactionId: randomUUID(),
          },
          create: {
            id: randomUUID(),
            reservationId: current.id,
            status: "DECLINED",
            amount: current.totalAmount,
            provider: "FAKE",
            transactionId: randomUUID(),
          },
        });
        return { payment, reservation: current, tickets: [] as { qrDataUrl: string }[] };
      }

      const payment = await tx.payment.upsert({
        where: { reservationId: current.id },
        update: {
          status: "APPROVED",
          amount: current.totalAmount,
          provider: "FAKE",
          transactionId: randomUUID(),
        },
        create: {
          id: randomUUID(),
          reservationId: current.id,
          status: "APPROVED",
          amount: current.totalAmount,
          provider: "FAKE",
          transactionId: randomUUID(),
        },
      });

      const updatedReservation = await tx.reservation.update({
        where: { id: current.id },
        data: { status: "CONFIRMED" },
      });

      const seats = await tx.reservationSeat.findMany({
        where: { reservationId: current.id },
        include: { eventSeat: true },
      });
      const items = await tx.reservationItem.findMany({ where: { reservationId: current.id } });

      const tickets = [];

      if (seats.length > 0) {
        await tx.eventSeat.updateMany({
          where: { id: { in: seats.map((s) => s.eventSeatId) } },
          data: { status: "SOLD", heldUntil: null },
        });

        for (const seat of seats) {
          const ticketId = randomUUID();
          const code = buildTicketCode(ticketId);
          const ticket = await tx.ticket.create({
            data: {
              id: ticketId,
              reservationId: current.id,
              eventId: current.eventId,
              ticketTypeId: seat.eventSeat.ticketTypeId!,
              eventSeatId: seat.eventSeatId,
              code,
              status: "VALID",
            },
          });
          tickets.push(ticket);
        }
      }

      for (const item of items) {
        for (let i = 0; i < item.quantity; i++) {
          const ticketId = randomUUID();
          const code = buildTicketCode(ticketId);
          const ticket = await tx.ticket.create({
            data: {
              id: ticketId,
              reservationId: current.id,
              eventId: current.eventId,
              ticketTypeId: item.ticketTypeId,
              eventSeatId: null,
              code,
              status: "VALID",
            },
          });
          tickets.push(ticket);
        }
      }

      const ticketsWithQr = await Promise.all(
        tickets.map(async (ticket) => ({
          ...ticket,
          qrDataUrl: await QRCode.toDataURL(ticket.code),
        }))
      );

      return { payment, reservation: updatedReservation, tickets: ticketsWithQr };
    });
  }
}

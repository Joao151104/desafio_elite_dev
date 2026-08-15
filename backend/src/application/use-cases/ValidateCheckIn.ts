import { randomUUID } from "crypto";
import { PrismaClient, CheckInResult } from "@prisma/client";
import { parseTicketCode } from "../../infrastructure/ticketing/ticketCode";

export interface ValidateCheckInInput {
  code: string;
  eventId: string;
  gateUserId: string;
}

export interface ValidateCheckInResult {
  result: CheckInResult;
  ticket?: {
    id: string;
    status: string;
    eventTitle: string;
    ticketTypeName: string;
    seatLabel: string | null;
  };
}

export class ValidateCheckIn {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(input: ValidateCheckInInput): Promise<ValidateCheckInResult> {
    const ticketId = parseTicketCode(input.code);

    return this.prisma.$transaction(async (tx) => {
      if (!ticketId) {
        await tx.checkIn.create({
          data: {
            id: randomUUID(),
            ticketId: null,
            eventId: input.eventId,
            gateUserId: input.gateUserId,
            result: "INVALID",
            scannedCode: input.code,
          },
        });
        return { result: "INVALID" as CheckInResult };
      }

      const ticket = await tx.ticket.findUnique({
        where: { id: ticketId },
        include: { ticketType: true, eventSeat: { include: { seat: true } }, event: true },
      });

      let result: CheckInResult;

      if (!ticket) {
        result = "INVALID";
      } else if (ticket.eventId !== input.eventId) {
        result = "WRONG_EVENT";
      } else if (ticket.status === "USED") {
        result = "ALREADY_USED";
      } else if (ticket.status === "CANCELLED") {
        result = "INVALID";
      } else {
        result = "VALID";
      }

      await tx.checkIn.create({
        data: {
          id: randomUUID(),
          ticketId: ticket?.id ?? null,
          eventId: input.eventId,
          gateUserId: input.gateUserId,
          result,
          scannedCode: input.code,
        },
      });

      if (result === "VALID" && ticket) {
        await tx.ticket.update({
          where: { id: ticket.id },
          data: { status: "USED", checkedInAt: new Date() },
        });
      }

      if (!ticket) {
        return { result };
      }

      return {
        result,
        ticket: {
          id: ticket.id,
          status: result === "VALID" ? "USED" : ticket.status,
          eventTitle: ticket.event.title,
          ticketTypeName: ticket.ticketType.name,
          seatLabel: ticket.eventSeat?.seat.label ?? null,
        },
      };
    });
  }
}

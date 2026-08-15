import { randomUUID } from "crypto";
import { PrismaClient, CheckInResult } from "@prisma/client";
import { parseTicketCode } from "../../infrastructure/ticketing/ticketCode";

export interface LookupCheckInInput {
  code: string;
  eventId: string;
  gateUserId: string;
}

export interface LookupCheckInResult {
  result: CheckInResult;
  ticket?: {
    id: string;
    status: string;
    eventTitle: string;
    ticketTypeName: string;
    seatLabel: string | null;
  };
}

/**
 * Só consulta o que aconteceria com o código escaneado — não marca o ingresso como
 * usado. Quem confirma a entrada de verdade é ValidateCheckIn, chamado quando o
 * operador da portaria aceita um ingresso VALID.
 *
 * Resultados que nunca chegam a ValidateCheckIn nesse fluxo (já usado/inválido/evento
 * errado, que a UI mostra direto sem passar por "aceitar") são auditados aqui mesmo,
 * pra não perder o registro da tentativa. Um resultado VALID só é auditado quando de
 * fato aceito (ver ValidateCheckIn) — se o operador rejeitar, nada é gravado.
 */
export class LookupCheckIn {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(input: LookupCheckInInput): Promise<LookupCheckInResult> {
    const ticketId = parseTicketCode(input.code);

    if (!ticketId) {
      await this.logAttempt(input, null, "INVALID");
      return { result: "INVALID" };
    }

    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: { ticketType: true, eventSeat: { include: { seat: true } }, event: true },
    });

    if (!ticket) {
      await this.logAttempt(input, null, "INVALID");
      return { result: "INVALID" };
    }

    let result: CheckInResult;
    if (ticket.eventId !== input.eventId) result = "WRONG_EVENT";
    else if (ticket.status === "USED") result = "ALREADY_USED";
    else if (ticket.status === "CANCELLED") result = "INVALID";
    else result = "VALID";

    if (result !== "VALID") {
      await this.logAttempt(input, ticket.id, result);
    }

    return {
      result,
      ticket: {
        id: ticket.id,
        status: ticket.status,
        eventTitle: ticket.event.title,
        ticketTypeName: ticket.ticketType.name,
        seatLabel: ticket.eventSeat?.seat.label ?? null,
      },
    };
  }

  private async logAttempt(input: LookupCheckInInput, ticketId: string | null, result: CheckInResult): Promise<void> {
    await this.prisma.checkIn.create({
      data: {
        id: randomUUID(),
        ticketId,
        eventId: input.eventId,
        gateUserId: input.gateUserId,
        result,
        scannedCode: input.code,
      },
    });
  }
}

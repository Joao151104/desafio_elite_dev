import { createHash } from "crypto";
import { PrismaClient } from "@prisma/client";
import { HttpError } from "../../interfaces/http/errors";

export class GetSharedTicket {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(token: string) {
    const tokenHash = createHash("sha256").update(token).digest("hex");

    const share = await this.prisma.ticketShare.findUnique({
      where: { tokenHash },
      include: {
        ticket: {
          include: {
            event: { include: { venue: true } },
            ticketType: true,
            eventSeat: { include: { seat: true } },
          },
        },
      },
    });

    if (!share || share.revokedAt || (share.expiresAt && share.expiresAt < new Date())) {
      throw new HttpError(404, "Link de compartilhamento inválido ou expirado");
    }

    const { ticket } = share;

    return {
      event: {
        title: ticket.event.title,
        startsAt: ticket.event.startsAt,
        venue: ticket.event.venue ? { name: ticket.event.venue.name, address: ticket.event.venue.address } : null,
      },
      status: ticket.status,
      ticketType: ticket.ticketType.name,
      seat: ticket.eventSeat ? ticket.eventSeat.seat.label : null,
    };
  }
}

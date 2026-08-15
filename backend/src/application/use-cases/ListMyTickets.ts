import { PrismaClient } from "@prisma/client";
import QRCode from "qrcode";

export class ListMyTickets {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(userId: string) {
    const tickets = await this.prisma.ticket.findMany({
      where: { reservation: { userId } },
      include: {
        event: true,
        ticketType: true,
        eventSeat: { include: { seat: true } },
      },
      orderBy: { event: { startsAt: "asc" } },
    });

    return Promise.all(
      tickets.map(async (ticket) => ({
        ...ticket,
        qrDataUrl: await QRCode.toDataURL(ticket.code),
      }))
    );
  }
}

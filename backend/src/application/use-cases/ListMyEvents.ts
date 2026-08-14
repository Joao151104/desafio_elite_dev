import { PrismaClient } from "@prisma/client";

export class ListMyEvents {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(organizerId: string) {
    return this.prisma.event.findMany({
      where: { organizerId },
      include: { venue: true, ticketTypes: true },
      orderBy: { createdAt: "desc" },
    });
  }
}

import { PrismaClient } from "@prisma/client";

export class GetOrganizerDashboard {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(organizerId: string) {
    const events = await this.prisma.event.findMany({
      where: { organizerId },
      include: { ticketTypes: true },
      orderBy: { startsAt: "desc" },
    });
    const eventIds = events.map((e) => e.id);

    const ticketsByEventAndType = await this.prisma.ticket.groupBy({
      by: ["eventId", "ticketTypeId"],
      where: { eventId: { in: eventIds }, status: { not: "CANCELLED" } },
      _count: { _all: true },
    });
    const soldByEventAndType = new Map(
      ticketsByEventAndType.map((t) => [`${t.eventId}:${t.ticketTypeId}`, t._count._all]),
    );

    const eventsSummary = events.map((event) => {
      let ticketsSold = 0;
      let revenue = 0;
      for (const tt of event.ticketTypes) {
        const sold = soldByEventAndType.get(`${event.id}:${tt.id}`) ?? 0;
        ticketsSold += sold;
        revenue += sold * Number(tt.price);
      }
      return {
        id: event.id,
        title: event.title,
        status: event.status,
        type: event.type,
        startsAt: event.startsAt,
        ticketsSold,
        revenue,
      };
    });

    const totalRevenue = eventsSummary.reduce((sum, e) => sum + e.revenue, 0);
    const totalTicketsSold = eventsSummary.reduce((sum, e) => sum + e.ticketsSold, 0);

    return {
      totalEvents: events.length,
      totalTicketsSold,
      totalRevenue,
      events: [...eventsSummary].sort((a, b) => b.revenue - a.revenue),
    };
  }
}

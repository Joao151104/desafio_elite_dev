import { PrismaClient } from "@prisma/client";
import { HttpError } from "../../interfaces/http/errors";

export class GetEventSalesStats {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(eventId: string, organizerId: string) {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      include: { ticketTypes: true },
    });
    if (!event) throw new HttpError(404, "Evento não encontrado");
    if (event.organizerId !== organizerId) throw new HttpError(403, "Acesso negado");

    const ticketsByType = await this.prisma.ticket.groupBy({
      by: ["ticketTypeId"],
      where: { eventId, status: { not: "CANCELLED" } },
      _count: { _all: true },
    });
    const soldByTicketType = new Map(ticketsByType.map((t) => [t.ticketTypeId, t._count._all]));

    const ticketTypes = event.ticketTypes.map((tt) => {
      const sold = soldByTicketType.get(tt.id) ?? 0;
      const price = Number(tt.price);
      return {
        id: tt.id,
        name: tt.name,
        price,
        capacity: tt.capacity,
        sold,
        revenue: sold * price,
      };
    });

    const ticketsSold = ticketTypes.reduce((sum, tt) => sum + tt.sold, 0);
    const revenue = ticketTypes.reduce((sum, tt) => sum + tt.revenue, 0);

    const reservationsByStatus = await this.prisma.reservation.groupBy({
      by: ["status"],
      where: { eventId },
      _count: { _all: true },
    });
    const reservations = Object.fromEntries(reservationsByStatus.map((r) => [r.status, r._count._all]));

    const checkedIn = await this.prisma.ticket.count({
      where: { eventId, checkedInAt: { not: null } },
    });

    let seats: { total: number; available: number; held: number; sold: number } | null = null;
    if (event.type === "SEATED") {
      const bySeatStatus = await this.prisma.eventSeat.groupBy({
        by: ["status"],
        where: { eventId },
        _count: { _all: true },
      });
      const byStatus = Object.fromEntries(bySeatStatus.map((s) => [s.status, s._count._all]));
      seats = {
        total: bySeatStatus.reduce((sum, s) => sum + s._count._all, 0),
        available: byStatus.AVAILABLE ?? 0,
        held: byStatus.HELD ?? 0,
        sold: byStatus.SOLD ?? 0,
      };
    }

    return {
      eventId: event.id,
      title: event.title,
      type: event.type,
      status: event.status,
      ticketsSold,
      revenue,
      checkedIn,
      ticketTypes,
      reservations: {
        pending: reservations.PENDING ?? 0,
        confirmed: reservations.CONFIRMED ?? 0,
        expired: reservations.EXPIRED ?? 0,
        cancelled: reservations.CANCELLED ?? 0,
      },
      seats,
    };
  }
}

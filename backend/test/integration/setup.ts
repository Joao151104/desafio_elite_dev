import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";

// Testes de integração rodam contra um MySQL de verdade (o mesmo container do
// docker-compose, acessado pela porta exposta no host). Cada teste cria seus próprios
// dados com IDs aleatórios e limpa tudo no final — não depende do seed nem de estado
// deixado por outro teste.
export const prisma = new PrismaClient({
  datasourceUrl:
    process.env.DATABASE_URL ?? "mysql://event_platform:event_platform@localhost:3306/event_platform",
});

export async function createFixtureUser() {
  return prisma.user.create({
    data: {
      id: randomUUID(),
      keycloakId: randomUUID(),
      name: "Test User",
      email: `test-${randomUUID()}@example.com`,
      role: "CUSTOMER",
    },
  });
}

export async function createSeatedEventWithOneSeat(organizerId: string) {
  const venue = await prisma.venue.create({
    data: { id: randomUUID(), name: "Test Venue", capacity: 1 },
  });
  const seat = await prisma.seat.create({
    data: {
      id: randomUUID(),
      venueId: venue.id,
      rowLabel: "A",
      seatNumber: 1,
      label: "A1",
      x: 1,
      y: 1,
      seatType: "STANDARD",
    },
  });
  const event = await prisma.event.create({
    data: {
      id: randomUUID(),
      organizerId,
      venueId: venue.id,
      type: "SEATED",
      title: "Test Event",
      startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      status: "PUBLISHED",
    },
  });
  const ticketType = await prisma.ticketType.create({
    data: {
      id: randomUUID(),
      eventId: event.id,
      name: "Inteira",
      price: 100,
      capacity: 1,
      availableQuantity: 1,
    },
  });
  const eventSeat = await prisma.eventSeat.create({
    data: {
      id: randomUUID(),
      eventId: event.id,
      seatId: seat.id,
      ticketTypeId: ticketType.id,
      status: "AVAILABLE",
    },
  });

  return { venue, seat, event, ticketType, eventSeat };
}

export async function cleanupEvent(eventId: string) {
  await prisma.ticket.deleteMany({ where: { eventId } });
  await prisma.reservationSeat.deleteMany({ where: { eventSeat: { eventId } } });
  await prisma.reservationItem.deleteMany({ where: { ticketType: { eventId } } });
  await prisma.payment.deleteMany({ where: { reservation: { eventId } } });
  await prisma.reservation.deleteMany({ where: { eventId } });
  await prisma.eventSeat.deleteMany({ where: { eventId } });
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  await prisma.ticketType.deleteMany({ where: { eventId } });
  await prisma.event.delete({ where: { id: eventId } });
  if (event?.venueId) {
    await prisma.seat.deleteMany({ where: { venueId: event.venueId } });
    await prisma.venue.delete({ where: { id: event.venueId } });
  }
}

export async function cleanupUser(userId: string) {
  await prisma.user.delete({ where: { id: userId } });
}

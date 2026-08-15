import { randomUUID, createHmac } from "crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const TICKET_SECRET = process.env.TICKET_SECRET ?? "dev-ticket-secret-change-me";

function buildTicketCode(ticketId: string): string {
  const hmac = createHmac("sha256", TICKET_SECRET).update(ticketId).digest("hex");
  return `${ticketId}.${hmac}`;
}

async function main() {
  const organizer = await prisma.user.upsert({
    where: { email: "organizer@example.com" },
    update: {},
    create: {
      id: randomUUID(),
      keycloakId: randomUUID(),
      name: "Ana Organizadora",
      email: "organizer@example.com",
      role: "ORGANIZER",
    },
  });

  const customer = await prisma.user.upsert({
    where: { email: "customer1@example.com" },
    update: {},
    create: {
      id: randomUUID(),
      keycloakId: randomUUID(),
      name: "Carlos Cliente",
      email: "customer1@example.com",
      role: "CUSTOMER",
    },
  });

  const customer2 = await prisma.user.upsert({
    where: { email: "customer2@example.com" },
    update: {},
    create: {
      id: randomUUID(),
      keycloakId: randomUUID(),
      name: "Beatriz Cliente",
      email: "customer2@example.com",
      role: "CUSTOMER",
    },
  });

  const gateUser = await prisma.user.upsert({
    where: { email: "gate@example.com" },
    update: {},
    create: {
      id: randomUUID(),
      keycloakId: randomUUID(),
      name: "Gil Portaria",
      email: "gate@example.com",
      role: "GATE",
    },
  });

  const venue = await prisma.venue.create({
    data: {
      id: randomUUID(),
      name: "Arena Central",
      address: "Av. Paulista, 1000 - São Paulo, SP",
      capacity: 500,
    },
  });

  const seats = await Promise.all(
    Array.from({ length: 20 }, (_, i) => {
      const row = i < 10 ? "A" : "B";
      const seatNumber = (i % 10) + 1;
      return prisma.seat.create({
        data: {
          id: randomUUID(),
          venueId: venue.id,
          rowLabel: row,
          seatNumber,
          label: `${row}${seatNumber}`,
          x: seatNumber,
          y: row === "A" ? 1 : 2,
          seatType: seatNumber <= 2 ? "VIP" : "STANDARD",
        },
      });
    })
  );

  const now = new Date();
  const inDays = (days: number) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  const rockShow = await prisma.event.create({
    data: {
      id: randomUUID(),
      organizerId: organizer.id,
      venueId: venue.id,
      type: "SEATED",
      title: "Noite do Rock",
      description: "Uma noite inesquecível com as melhores bandas de rock nacional.",
      posterUrl: "https://picsum.photos/seed/rock/400/600",
      startsAt: inDays(15),
      endsAt: new Date(inDays(15).getTime() + 3 * 60 * 60 * 1000),
      status: "PUBLISHED",
    },
  });

  const standupShow = await prisma.event.create({
    data: {
      id: randomUUID(),
      organizerId: organizer.id,
      venueId: venue.id,
      type: "SEATED",
      title: "Stand-up Comedy Night",
      description: "Os melhores comediantes da cidade em um só palco.",
      posterUrl: "https://picsum.photos/seed/standup/400/600",
      startsAt: inDays(7),
      endsAt: new Date(inDays(7).getTime() + 2 * 60 * 60 * 1000),
      status: "PUBLISHED",
    },
  });

  const conference = await prisma.event.create({
    data: {
      id: randomUUID(),
      organizerId: organizer.id,
      venueId: null,
      type: "GENERAL_ADMISSION",
      title: "Tech Conference 2026",
      description: "Conferência de tecnologia com palestras sobre IA e Cloud.",
      posterUrl: "https://picsum.photos/seed/tech/400/600",
      startsAt: inDays(30),
      endsAt: inDays(31),
      status: "PUBLISHED",
    },
  });

  const rockVip = await prisma.ticketType.create({
    data: {
      id: randomUUID(),
      eventId: rockShow.id,
      name: "VIP",
      description: "Área VIP com open bar",
      price: 250.0,
      capacity: 2,
      availableQuantity: 2,
    },
  });

  const rockStandard = await prisma.ticketType.create({
    data: {
      id: randomUUID(),
      eventId: rockShow.id,
      name: "Standard",
      description: "Ingresso padrão",
      price: 100.0,
      capacity: 18,
      availableQuantity: 18,
    },
  });

  const standupTicket = await prisma.ticketType.create({
    data: {
      id: randomUUID(),
      eventId: standupShow.id,
      name: "Inteira",
      price: 80.0,
      capacity: 20,
      availableQuantity: 20,
    },
  });

  await Promise.all(
    seats.map((seat) =>
      prisma.eventSeat.create({
        data: {
          id: randomUUID(),
          eventId: standupShow.id,
          seatId: seat.id,
          ticketTypeId: standupTicket.id,
          status: "AVAILABLE",
        },
      })
    )
  );

  await prisma.ticketType.create({
    data: {
      id: randomUUID(),
      eventId: conference.id,
      name: "Ingresso Geral",
      description: "Acesso a todas as palestras",
      price: 300.0,
      capacity: 500,
      availableQuantity: 500,
    },
  });

  const eventSeats = await Promise.all(
    seats.map((seat) =>
      prisma.eventSeat.create({
        data: {
          id: randomUUID(),
          eventId: rockShow.id,
          seatId: seat.id,
          ticketTypeId: seat.seatType === "VIP" ? rockVip.id : rockStandard.id,
          status: "AVAILABLE",
        },
      })
    )
  );

  const soldSeat = eventSeats[0];
  await prisma.eventSeat.update({
    where: { id: soldSeat.id },
    data: { status: "SOLD" },
  });

  const reservation = await prisma.reservation.create({
    data: {
      id: randomUUID(),
      userId: customer.id,
      eventId: rockShow.id,
      status: "CONFIRMED",
      totalAmount: 250.0,
    },
  });

  await prisma.reservationSeat.create({
    data: {
      id: randomUUID(),
      reservationId: reservation.id,
      eventSeatId: soldSeat.id,
      price: 250.0,
    },
  });

  await prisma.payment.create({
    data: {
      id: randomUUID(),
      reservationId: reservation.id,
      status: "APPROVED",
      amount: 250.0,
      provider: "FAKE",
      transactionId: randomUUID(),
    },
  });

  const ticketId = randomUUID();
  await prisma.ticket.create({
    data: {
      id: ticketId,
      reservationId: reservation.id,
      eventId: rockShow.id,
      ticketTypeId: rockVip.id,
      eventSeatId: soldSeat.id,
      code: buildTicketCode(ticketId),
      status: "VALID",
    },
  });

  console.log("Seed concluído.");
  console.log("Eventos:", [rockShow.title, standupShow.title, conference.title]);
  console.log("");
  console.log("Credenciais de login (Keycloak, senha 'changeme123' definida em keycloak/realm-export.json):");
  console.log(`  ORGANIZER -> ${organizer.email}`);
  console.log(`  CUSTOMER  -> ${customer.email}`);
  console.log(`  CUSTOMER  -> ${customer2.email}`);
  console.log(`  GATE      -> ${gateUser.email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

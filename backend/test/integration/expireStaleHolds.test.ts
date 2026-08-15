import { afterAll, describe, expect, it } from "vitest";
import { expireStaleHolds } from "../../src/infrastructure/repositories/expireStaleHolds";
import { CreateReservation } from "../../src/application/use-cases/CreateReservation";
import { prisma, createFixtureUser, createSeatedEventWithOneSeat, cleanupEvent, cleanupUser } from "./setup";

describe("expireStaleHolds", () => {
  const cleanupUserIds: string[] = [];
  afterAll(async () => {
    for (const id of cleanupUserIds) await cleanupUser(id);
    await prisma.$disconnect();
  });

  it("libera um assento HELD cujo heldUntil já passou", async () => {
    const organizer = await createFixtureUser();
    cleanupUserIds.push(organizer.id);
    const { event, eventSeat } = await createSeatedEventWithOneSeat(organizer.id);

    await prisma.eventSeat.update({
      where: { id: eventSeat.id },
      data: { status: "HELD", heldUntil: new Date(Date.now() - 60 * 1000) },
    });

    await prisma.$transaction((tx) => expireStaleHolds(tx, event.id));

    const seatAfter = await prisma.eventSeat.findUniqueOrThrow({ where: { id: eventSeat.id } });
    expect(seatAfter.status).toBe("AVAILABLE");
    expect(seatAfter.heldUntil).toBeNull();

    await cleanupEvent(event.id);
  });

  it("não mexe num assento HELD cujo hold ainda está válido", async () => {
    const organizer = await createFixtureUser();
    cleanupUserIds.push(organizer.id);
    const { event, eventSeat } = await createSeatedEventWithOneSeat(organizer.id);

    const futureHold = new Date(Date.now() + 5 * 60 * 1000);
    await prisma.eventSeat.update({
      where: { id: eventSeat.id },
      data: { status: "HELD", heldUntil: futureHold },
    });

    await prisma.$transaction((tx) => expireStaleHolds(tx, event.id));

    const seatAfter = await prisma.eventSeat.findUniqueOrThrow({ where: { id: eventSeat.id } });
    expect(seatAfter.status).toBe("HELD");

    await cleanupEvent(event.id);
  });

  it("expira uma reserva PENDING vencida, liberando o assento pra uma nova reserva", async () => {
    const organizer = await createFixtureUser();
    const customerA = await createFixtureUser();
    const customerB = await createFixtureUser();
    cleanupUserIds.push(organizer.id, customerA.id, customerB.id);

    const { event, eventSeat } = await createSeatedEventWithOneSeat(organizer.id);
    const useCase = new CreateReservation(prisma);

    const reservation = await useCase.execute({ userId: customerA.id, eventId: event.id, seatIds: [eventSeat.id] });

    // Simula o tempo passando: hold e reserva já venceram.
    const past = new Date(Date.now() - 60 * 1000);
    await prisma.eventSeat.update({ where: { id: eventSeat.id }, data: { heldUntil: past } });
    await prisma.reservation.update({ where: { id: reservation.id }, data: { expiresAt: past } });

    // Uma segunda pessoa consegue reservar o mesmo assento agora, porque a
    // expiração é feita de forma preguiçosa no início da própria transação.
    await useCase.execute({ userId: customerB.id, eventId: event.id, seatIds: [eventSeat.id] });

    const expiredReservation = await prisma.reservation.findUniqueOrThrow({ where: { id: reservation.id } });
    expect(expiredReservation.status).toBe("EXPIRED");

    await cleanupEvent(event.id);
  });
});

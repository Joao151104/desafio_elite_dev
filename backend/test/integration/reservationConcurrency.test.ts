import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CreateReservation } from "../../src/application/use-cases/CreateReservation";
import { HttpError } from "../../src/interfaces/http/errors";
import { prisma, createFixtureUser, createSeatedEventWithOneSeat, cleanupEvent, cleanupUser } from "./setup";

describe("CreateReservation concorrência (assento único)", () => {
  let organizerId: string;
  let customerAId: string;
  let customerBId: string;

  beforeAll(async () => {
    organizerId = (await createFixtureUser()).id;
    customerAId = (await createFixtureUser()).id;
    customerBId = (await createFixtureUser()).id;
  });

  afterAll(async () => {
    await cleanupUser(organizerId);
    await cleanupUser(customerAId);
    await cleanupUser(customerBId);
    await prisma.$disconnect();
  });

  it("nunca deixa duas reservas concorrentes levarem o mesmo assento", async () => {
    const { event, eventSeat } = await createSeatedEventWithOneSeat(organizerId);
    const useCase = new CreateReservation(prisma);

    const [resultA, resultB] = await Promise.allSettled([
      useCase.execute({ userId: customerAId, eventId: event.id, seatIds: [eventSeat.id] }),
      useCase.execute({ userId: customerBId, eventId: event.id, seatIds: [eventSeat.id] }),
    ]);

    const fulfilled = [resultA, resultB].filter((r) => r.status === "fulfilled");
    const rejected = [resultA, resultB].filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const rejectedReason = (rejected[0] as PromiseRejectedResult).reason;
    expect(rejectedReason).toBeInstanceOf(HttpError);
    expect((rejectedReason as HttpError).statusCode).toBe(409);

    const seatAfter = await prisma.eventSeat.findUniqueOrThrow({ where: { id: eventSeat.id } });
    expect(seatAfter.status).toBe("HELD");

    await cleanupEvent(event.id);
  });

  it("rejeita reservar um assento que já está HELD por outra reserva", async () => {
    const { event, eventSeat } = await createSeatedEventWithOneSeat(organizerId);
    const useCase = new CreateReservation(prisma);

    await useCase.execute({ userId: customerAId, eventId: event.id, seatIds: [eventSeat.id] });

    await expect(
      useCase.execute({ userId: customerBId, eventId: event.id, seatIds: [eventSeat.id] }),
    ).rejects.toMatchObject({ statusCode: 409 });

    await cleanupEvent(event.id);
  });
});

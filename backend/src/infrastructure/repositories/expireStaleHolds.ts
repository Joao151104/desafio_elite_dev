import { Prisma } from "@prisma/client";

type TxClient = Prisma.TransactionClient;

/**
 * Libera holds de assentos vencidos e expira reservas pendentes vencidas para um evento.
 * Deve ser chamado no início de qualquer transação que toque assentos/ingressos daquele evento.
 */
export async function expireStaleHolds(tx: TxClient, eventId: string): Promise<void> {
  const now = new Date();

  await tx.eventSeat.updateMany({
    where: { eventId, status: "HELD", heldUntil: { lt: now } },
    data: { status: "AVAILABLE", heldUntil: null },
  });

  const expiredReservations = await tx.reservation.findMany({
    where: { eventId, status: "PENDING", expiresAt: { lt: now } },
    select: { id: true },
  });

  if (expiredReservations.length === 0) return;

  const expiredIds = expiredReservations.map((r) => r.id);

  await tx.reservation.updateMany({
    where: { id: { in: expiredIds } },
    data: { status: "EXPIRED" },
  });
}

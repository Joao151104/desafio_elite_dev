import { randomBytes, randomUUID, createHash } from "crypto";
import { PrismaClient } from "@prisma/client";
import { HttpError } from "../../interfaces/http/errors";

const SHARE_EXPIRY_DAYS = 30;

export class ShareTicket {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(ticketId: string, userId: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: { reservation: true },
    });
    if (!ticket) throw new HttpError(404, "Ingresso não encontrado");
    if (ticket.reservation.userId !== userId) throw new HttpError(403, "Acesso negado");

    const token = randomBytes(24).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + SHARE_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    await this.prisma.ticketShare.create({
      data: {
        id: randomUUID(),
        ticketId,
        tokenHash,
        expiresAt,
      },
    });

    return { url: `/shared/${token}`, token };
  }
}

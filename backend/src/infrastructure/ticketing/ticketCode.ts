import { createHmac, timingSafeEqual } from "crypto";
import { env } from "../config/env";

export function buildTicketCode(ticketId: string): string {
  const hmac = createHmac("sha256", env.ticketSecret).update(ticketId).digest("hex");
  return `${ticketId}.${hmac}`;
}

export function parseTicketCode(code: string): string | null {
  const parts = code.split(".");
  if (parts.length !== 2) return null;
  const [ticketId, hmac] = parts;
  if (!ticketId || !hmac) return null;

  const expected = createHmac("sha256", env.ticketSecret).update(ticketId).digest("hex");
  const expectedBuf = Buffer.from(expected, "hex");
  const providedBuf = Buffer.from(hmac, "hex");

  if (expectedBuf.length !== providedBuf.length) return null;
  if (!timingSafeEqual(expectedBuf, providedBuf)) return null;

  return ticketId;
}

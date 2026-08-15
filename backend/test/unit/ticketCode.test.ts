import { describe, expect, it } from "vitest";
import { buildTicketCode, parseTicketCode } from "../../src/infrastructure/ticketing/ticketCode";

describe("ticketCode", () => {
  it("builds a code that parses back to the same ticket id", () => {
    const ticketId = "11111111-1111-1111-1111-111111111111";
    const code = buildTicketCode(ticketId);

    expect(code.startsWith(`${ticketId}.`)).toBe(true);
    expect(parseTicketCode(code)).toBe(ticketId);
  });

  it("rejects a code whose ticket id was swapped (forged ticket id, same-length hash)", () => {
    const originalId = "11111111-1111-1111-1111-111111111111";
    const otherId = "22222222-2222-2222-2222-222222222222";
    const code = buildTicketCode(originalId);
    const [, hmac] = code.split(".");

    const forged = `${otherId}.${hmac}`;
    expect(parseTicketCode(forged)).toBeNull();
  });

  it("rejects a code with a tampered hash", () => {
    const ticketId = "11111111-1111-1111-1111-111111111111";
    const code = buildTicketCode(ticketId);
    const tampered = code.slice(0, -1) + (code.endsWith("a") ? "b" : "a");

    expect(parseTicketCode(tampered)).toBeNull();
  });

  it("rejects malformed codes without throwing", () => {
    expect(parseTicketCode("not-a-valid-code")).toBeNull();
    expect(parseTicketCode("")).toBeNull();
    expect(parseTicketCode("id.only.two.dots.allowed")).toBeNull();
    expect(parseTicketCode("id.not-hex-zzzz")).toBeNull();
  });
});

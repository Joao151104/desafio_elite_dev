import { describe, expect, it } from "vitest";
import { decideOutcome } from "../../src/application/use-cases/PayReservation";

const baseInput = { reservationId: "r1", userId: "u1" };

describe("decideOutcome", () => {
  it("declines when the card number ends in 0000", () => {
    expect(decideOutcome({ ...baseInput, cardNumber: "4111111111110000" })).toBe("decline");
  });

  it("approves any other card number", () => {
    expect(decideOutcome({ ...baseInput, cardNumber: "4111111111111234" })).toBe("approve");
  });

  it("approves when no card number is given", () => {
    expect(decideOutcome({ ...baseInput })).toBe("approve");
  });

  it("respects an explicit simulate flag over the card number", () => {
    expect(decideOutcome({ ...baseInput, cardNumber: "4111111111111234", simulate: "decline" })).toBe("decline");
    expect(decideOutcome({ ...baseInput, cardNumber: "4111111111110000", simulate: "approve" })).toBe("approve");
  });
});

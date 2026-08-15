import { describe, expect, it } from "vitest";
import { CreateEvent } from "../../src/application/use-cases/CreateEvent";
import { HttpError } from "../../src/interfaces/http/errors";

// As validações abaixo rodam antes de qualquer chamada ao Prisma, então um client
// "nunca usado" é suficiente — se algum caminho chamar o Prisma, o teste falha alto e claro.
const unusedPrisma = new Proxy(
  {},
  {
    get() {
      throw new Error("Prisma não deveria ser chamado para este caso de validação");
    },
  },
) as ConstructorParameters<typeof CreateEvent>[0];

const baseInput = {
  organizerId: "org-1",
  type: "GENERAL_ADMISSION" as const,
  title: "Show de Teste",
  startsAt: "2026-01-01T20:00:00.000Z",
  ticketTypes: [{ name: "Inteira", price: 50, capacity: 10 }],
};

describe("CreateEvent validation", () => {
  it("rejects when title is missing", async () => {
    const useCase = new CreateEvent(unusedPrisma);
    await expect(useCase.execute({ ...baseInput, title: "" })).rejects.toThrow(HttpError);
  });

  it("rejects when startsAt is missing", async () => {
    const useCase = new CreateEvent(unusedPrisma);
    await expect(useCase.execute({ ...baseInput, startsAt: "" })).rejects.toThrow(HttpError);
  });

  it("rejects when there are no ticket types", async () => {
    const useCase = new CreateEvent(unusedPrisma);
    await expect(useCase.execute({ ...baseInput, ticketTypes: [] })).rejects.toThrow(HttpError);
  });

  it("rejects when endsAt is before startsAt", async () => {
    const useCase = new CreateEvent(unusedPrisma);
    await expect(
      useCase.execute({ ...baseInput, startsAt: "2026-01-01T20:00:00.000Z", endsAt: "2026-01-01T19:00:00.000Z" }),
    ).rejects.toThrow("Data de término deve ser posterior à data de início");
  });

  it("rejects when endsAt equals startsAt", async () => {
    const useCase = new CreateEvent(unusedPrisma);
    await expect(
      useCase.execute({ ...baseInput, startsAt: "2026-01-01T20:00:00.000Z", endsAt: "2026-01-01T20:00:00.000Z" }),
    ).rejects.toThrow(HttpError);
  });
});

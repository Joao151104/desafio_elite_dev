import { Request, Response } from "express";
import { ValidateCheckIn } from "../../../application/use-cases/ValidateCheckIn";
import { LookupCheckIn } from "../../../application/use-cases/LookupCheckIn";
import { HttpError } from "../errors";

export class CheckInController {
  constructor(
    private readonly validateCheckIn: ValidateCheckIn,
    private readonly lookupCheckIn: LookupCheckIn
  ) {}

  lookup = async (req: Request, res: Response): Promise<void> => {
    const { code, eventId } = req.body;
    if (!code || !eventId) {
      throw new HttpError(400, "code e eventId são obrigatórios");
    }
    const result = await this.lookupCheckIn.execute({ code, eventId, gateUserId: req.user!.id });
    res.json(result);
  };

  validate = async (req: Request, res: Response): Promise<void> => {
    const { code, eventId } = req.body;
    if (!code || !eventId) {
      throw new HttpError(400, "code e eventId são obrigatórios");
    }
    const result = await this.validateCheckIn.execute({ code, eventId, gateUserId: req.user!.id });
    res.json(result);
  };
}

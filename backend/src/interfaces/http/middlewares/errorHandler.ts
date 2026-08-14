import { NextFunction, Request, Response } from "express";
import { HttpError } from "../errors";

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  console.error(err);

  if (err instanceof HttpError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  const message = err instanceof Error ? err.message : "Erro interno do servidor";
  res.status(500).json({ error: message });
}

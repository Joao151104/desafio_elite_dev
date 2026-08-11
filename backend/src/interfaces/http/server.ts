import express, { Express } from "express";
import { buildRouter } from "./routes";

export function createServer(): Express {
  const app = express();
  app.use(express.json());
  app.use(buildRouter());
  return app;
}

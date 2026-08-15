import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Express } from "express";
import swaggerUi from "swagger-ui-express";
import { buildRouter } from "./routes";
import { swaggerSpec } from "../../infrastructure/swagger/swagger";
import { errorHandler } from "./middlewares/errorHandler";
import { env } from "../../infrastructure/config/env";

export function createServer(): Express {
  const app = express();
  app.use(cors({ origin: env.frontendUrl, credentials: true }));
  app.use(cookieParser());
  app.use(express.json());
  app.use("/swagger", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.use(buildRouter());
  app.use(errorHandler);
  return app;
}

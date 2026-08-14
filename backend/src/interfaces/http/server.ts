import cors from "cors";
import express, { Express } from "express";
import swaggerUi from "swagger-ui-express";
import { buildRouter } from "./routes";
import { swaggerSpec } from "../../infrastructure/swagger/swagger";
import { errorHandler } from "./middlewares/errorHandler";

export function createServer(): Express {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use("/swagger", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.use(buildRouter());
  app.use(errorHandler);
  return app;
}

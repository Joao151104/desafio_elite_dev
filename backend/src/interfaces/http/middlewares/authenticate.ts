import { NextFunction, Request, Response } from "express";
import { verifyKeycloakToken } from "../../../infrastructure/auth/keycloak";

export interface AuthenticatedUser {
  keycloakId: string;
  email?: string;
  roles: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Token ausente" });
    return;
  }

  try {
    const payload = await verifyKeycloakToken(header.slice("Bearer ".length));
    req.user = {
      keycloakId: payload.sub,
      email: payload.email,
      roles: payload.realm_access?.roles ?? [],
    };
    next();
  } catch {
    res.status(401).json({ error: "Token inválido" });
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.some((role) => req.user!.roles.includes(role))) {
      res.status(403).json({ error: "Acesso negado" });
      return;
    }
    next();
  };
}

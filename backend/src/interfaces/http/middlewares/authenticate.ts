import { NextFunction, Request, Response } from "express";
import { randomUUID } from "crypto";
import { verifyKeycloakToken } from "../../../infrastructure/auth/keycloak";
import { prisma } from "../../../infrastructure/prisma/client";
import { UserRole } from "@prisma/client";

export interface AuthenticatedUser {
  id: string;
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

function resolveRole(roles: string[]): UserRole {
  const order: UserRole[] = ["ORGANIZER", "CUSTOMER", "GATE"];
  return order.find((role) => roles.includes(role)) ?? "CUSTOMER";
}

function extractToken(req: Request): string | undefined {
  const cookieToken = req.cookies?.access_token;
  if (cookieToken) return cookieToken;

  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice("Bearer ".length);

  return undefined;
}

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: "Token ausente" });
    return;
  }

  try {
    const payload = await verifyKeycloakToken(token);
    const roles = payload.realm_access?.roles ?? [];
    const email = payload.email ?? `${payload.sub}@unknown.local`;
    const name = payload.name ?? email;
    const role = resolveRole(roles);

    // Reconcilia por e-mail primeiro: dados semeados (seed.ts) podem ter criado o User
    // com um keycloakId provisório, diferente do "sub" real emitido pelo Keycloak no login.
    const existingByEmail = await prisma.user.findUnique({ where: { email } });
    const dbUser = existingByEmail
      ? await prisma.user.update({
          where: { id: existingByEmail.id },
          data: { keycloakId: payload.sub, name, role },
        })
      : await prisma.user.upsert({
          where: { keycloakId: payload.sub },
          update: { email, name, role },
          create: {
            id: randomUUID(),
            keycloakId: payload.sub,
            email,
            name,
            role,
          },
        });

    req.user = {
      id: dbUser.id,
      keycloakId: payload.sub,
      email: payload.email,
      roles,
    };
    next();
  } catch (err) {
    console.error("Falha na autenticação:", err);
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

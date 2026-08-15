import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { passwordLogin, refreshTokenGrant, KeycloakTokenSet } from "../../../infrastructure/auth/keycloakTokenClient";
import { env } from "../../../infrastructure/config/env";

interface DecodedAccessToken {
  sub: string;
  email?: string;
  preferred_username?: string;
  realm_access?: { roles: string[] };
}

const ACCESS_COOKIE = "access_token";
const REFRESH_COOKIE = "refresh_token";

const baseCookieOptions = {
  httpOnly: true,
  secure: env.cookieSecure,
  // Front e back rodam em portas diferentes (origens distintas), então o cookie
  // precisa de SameSite=None para ser enviado em requisições cross-site — o que
  // por sua vez exige secure:true (HTTPS). Sem HTTPS, cai de volta para Lax.
  sameSite: (env.cookieSecure ? "none" : "lax") as "none" | "lax",
  path: "/",
};

function setAuthCookies(res: Response, tokens: KeycloakTokenSet): void {
  res.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...baseCookieOptions,
    maxAge: tokens.expiresIn * 1000,
  });
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...baseCookieOptions,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

function userFromTokens(tokens: KeycloakTokenSet) {
  const payload = jwt.decode(tokens.accessToken) as DecodedAccessToken;
  return {
    sub: payload.sub,
    email: payload.email,
    username: payload.preferred_username,
    roles: payload.realm_access?.roles ?? [],
  };
}

export class AuthController {
  login = async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ error: "E-mail e senha são obrigatórios" });
      return;
    }

    try {
      const tokens = await passwordLogin(email, password);
      setAuthCookies(res, tokens);
      res.json({ user: userFromTokens(tokens) });
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : "Usuário ou senha inválidos" });
    }
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    const refreshToken = req.cookies?.[REFRESH_COOKIE];
    if (!refreshToken) {
      res.status(401).json({ error: "Sessão ausente" });
      return;
    }

    try {
      const tokens = await refreshTokenGrant(refreshToken);
      setAuthCookies(res, tokens);
      res.json({ user: userFromTokens(tokens) });
    } catch {
      res.clearCookie(ACCESS_COOKIE, baseCookieOptions);
      res.clearCookie(REFRESH_COOKIE, baseCookieOptions);
      res.status(401).json({ error: "Sessão expirada" });
    }
  };

  logout = async (_req: Request, res: Response): Promise<void> => {
    res.clearCookie(ACCESS_COOKIE, baseCookieOptions);
    res.clearCookie(REFRESH_COOKIE, baseCookieOptions);
    res.status(204).send();
  };
}

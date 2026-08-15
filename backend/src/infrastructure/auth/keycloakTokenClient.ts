import { env } from "../config/env";

export interface KeycloakTokenSet {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

async function requestToken(body: URLSearchParams): Promise<KeycloakTokenSet> {
  const res = await fetch(env.keycloakTokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!res.ok) {
    const error = (await res.json().catch(() => ({}))) as { error_description?: string };
    throw new Error(error.error_description ?? "Usuário ou senha inválidos");
  }

  const data = (await res.json()) as { access_token: string; refresh_token: string; expires_in: number };
  return { accessToken: data.access_token, refreshToken: data.refresh_token, expiresIn: data.expires_in };
}

export function passwordLogin(username: string, password: string): Promise<KeycloakTokenSet> {
  return requestToken(
    new URLSearchParams({
      grant_type: "password",
      client_id: env.keycloakClientId,
      username,
      password,
    }),
  );
}

export function refreshTokenGrant(refreshToken: string): Promise<KeycloakTokenSet> {
  return requestToken(
    new URLSearchParams({
      grant_type: "refresh_token",
      client_id: env.keycloakClientId,
      refresh_token: refreshToken,
    }),
  );
}

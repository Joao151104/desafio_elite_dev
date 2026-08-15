import { api, apiErrorMessage } from "./lib/api";

export interface AuthUser {
  sub: string;
  email?: string;
  username?: string;
  roles: string[];
}

async function requestSession(url: string, data?: unknown): Promise<AuthUser> {
  try {
    const res = await api.post<{ user: AuthUser }>(url, data);
    return res.data.user;
  } catch (err) {
    throw new Error(apiErrorMessage(err, "Usuário ou senha inválidos"));
  }
}

export function login(email: string, password: string): Promise<AuthUser> {
  return requestSession("/auth/login", { email, password });
}

export function refresh(): Promise<AuthUser> {
  return requestSession("/auth/refresh");
}

export async function logout(): Promise<void> {
  await api.post("/auth/logout");
}

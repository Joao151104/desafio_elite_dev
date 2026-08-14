import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { decodeToken, login as authLogin, refresh as authRefresh } from "../auth";
import { setAuthToken, setUnauthorizedHandler } from "../lib/api";

export interface AuthUser {
  sub: string;
  email?: string;
  username?: string;
  roles: string[];
}

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  hasRole: (role: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const ACCESS_KEY = "ep_access_token";
const REFRESH_KEY = "ep_refresh_token";

function userFromToken(token: string): AuthUser {
  const payload = decodeToken(token);
  return {
    sub: payload.sub,
    email: payload.email,
    username: payload.preferred_username,
    roles: payload.realm_access?.roles ?? [],
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    setAuthToken(null);
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      window.location.href = "/login";
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  useEffect(() => {
    const storedRefresh = localStorage.getItem(REFRESH_KEY);
    if (!storedRefresh) {
      setLoading(false);
      return;
    }
    authRefresh(storedRefresh)
      .then((tokens) => {
        localStorage.setItem(ACCESS_KEY, tokens.accessToken);
        localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
        setAuthToken(tokens.accessToken);
        setAccessToken(tokens.accessToken);
        setUser(userFromToken(tokens.accessToken));
      })
      .catch(() => {
        localStorage.removeItem(ACCESS_KEY);
        localStorage.removeItem(REFRESH_KEY);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const tokens = await authLogin(email, password);
    localStorage.setItem(ACCESS_KEY, tokens.accessToken);
    localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
    setAuthToken(tokens.accessToken);
    setAccessToken(tokens.accessToken);
    setUser(userFromToken(tokens.accessToken));
  }, []);

  const hasRole = useCallback((role: string) => !!user?.roles.includes(role), [user]);

  const value = useMemo(
    () => ({ user, accessToken, loading, login, logout, hasRole }),
    [user, accessToken, loading, login, logout, hasRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}

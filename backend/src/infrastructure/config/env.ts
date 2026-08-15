export const env = {
  tmdbApiKey: process.env.TMDB_API_KEY ?? "",
  tmdbImageBaseUrl: process.env.TMDB_IMAGE_BASE_URL ?? "https://image.tmdb.org/t/p/w500",
  externalApiTimeoutMs: Number(process.env.EXTERNAL_API_TIMEOUT_MS ?? 8000),
  ticketSecret: process.env.TICKET_SECRET ?? "dev-ticket-secret-change-me",
  redisUrl: process.env.REDIS_URL ?? "",
  eventCacheTtlSeconds: Number(process.env.EVENT_CACHE_TTL_SECONDS ?? 60),
  frontendUrl: process.env.FRONTEND_URL ?? "http://127.0.0.1:5173",
  keycloakTokenUrl: process.env.KEYCLOAK_TOKEN_URL as string,
  keycloakClientId: process.env.KEYCLOAK_CLIENT_ID ?? "event-platform-frontend",
  cookieSecure: process.env.COOKIE_SECURE === "true",
};

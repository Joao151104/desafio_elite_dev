export const env = {
  ticketmasterApiKey: process.env.TICKETMASTER_API_KEY ?? "",
  tmdbApiKey: process.env.TMDB_API_KEY ?? "",
  tmdbImageBaseUrl: process.env.TMDB_IMAGE_BASE_URL ?? "https://image.tmdb.org/t/p/w500",
  externalApiTimeoutMs: Number(process.env.EXTERNAL_API_TIMEOUT_MS ?? 8000),
  redisUrl: process.env.REDIS_URL ?? "",
  eventCacheTtlSeconds: Number(process.env.EVENT_CACHE_TTL_SECONDS ?? 300),
  ticketSecret: process.env.TICKET_SECRET ?? "dev-ticket-secret-change-me",
};

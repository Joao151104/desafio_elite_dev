import Redis from "ioredis";
import { env } from "../config/env";

export const redis = env.redisUrl ? new Redis(env.redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1 }) : null;

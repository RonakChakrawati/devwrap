import 'server-only';

export interface Cache {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttl: number): Promise<void>;
}

type CacheEntry = { value: unknown; expiresAt: number };
const memory = new Map<string, CacheEntry>();

const memoryCache: Cache = {
  async get<T>(key: string): Promise<T | null> {
    const entry = memory.get(key);
    if (!entry || entry.expiresAt <= Date.now()) {
      if (entry) memory.delete(key);
      console.info(JSON.stringify({ event: 'cache_miss', key }));
      return null;
    }
    console.info(JSON.stringify({ event: 'cache_hit', key }));
    return entry.value as T;
  },
  async set<T>(key: string, value: T, ttl: number): Promise<void> {
    memory.set(key, { value, expiresAt: Date.now() + ttl * 1000 });
  },
};

async function getKvCache(): Promise<Cache | null> {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  try {
    const { Redis } = await import('@upstash/redis');
    const redis = new Redis({ url, token });
    return {
      async get<T>(key: string): Promise<T | null> {
        try {
          const value = await redis.get<T>(key);
          console.info(JSON.stringify({ event: value === null ? 'cache_miss' : 'cache_hit', key }));
          return value;
        } catch {
          console.warn(JSON.stringify({ event: 'cache_backend_error' }));
          return memoryCache.get<T>(key);
        }
      },
      async set<T>(key: string, value: T, ttl: number): Promise<void> {
        try {
          await redis.set(key, value, { ex: ttl });
        } catch {
          console.warn(JSON.stringify({ event: 'cache_backend_error' }));
          await memoryCache.set(key, value, ttl);
        }
      },
    };
  } catch {
    console.warn(JSON.stringify({ event: 'cache_backend_unavailable', backend: 'upstash' }));
    return null;
  }
}

let cachePromise: Promise<Cache> | null = null;
export async function getCache(): Promise<Cache> {
  cachePromise ??= getKvCache().then((cache) => cache ?? memoryCache);
  return cachePromise;
}

export function wrapCacheKey(handle: string, year: number): string {
  return `wrap:v1:github:${handle.toLowerCase()}:${year}`;
}

export function wrapCacheTtl(year: number): number {
  return year < new Date().getFullYear() ? 24 * 60 * 60 : 60 * 60;
}

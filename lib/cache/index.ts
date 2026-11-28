/**
 * Ultra-fast in-memory TTL cache for high-frequency read routes.
 * Reduces database round-trips to Neon from ~3000ms down to <5ms.
 */

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

class FastMemoryCache {
  private cache = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.data as T;
  }

  set<T>(key: string, data: T, ttlSeconds: number): void {
    // Prevent unbounded memory growth by limiting cache to 500 items
    if (this.cache.size > 500) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }

    this.cache.set(key, {
      data,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async getOrSet<T>(key: string, ttlSeconds: number, fetcher: () => Promise<T>): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const fresh = await fetcher();
    this.set(key, fresh, ttlSeconds);
    return fresh;
  }

  invalidate(prefix: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
      }
    }
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }
}

const globalForCache = globalThis as unknown as {
  fastCache?: FastMemoryCache;
};

export const memoryCache = globalForCache.fastCache ?? new FastMemoryCache();
if (process.env.NODE_ENV !== "production") {
  globalForCache.fastCache = memoryCache;
}

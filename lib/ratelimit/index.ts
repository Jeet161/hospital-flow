import { AppError } from "@/lib/errors";

export interface RateLimitOptions {
  key: string;
  maxRequests: number;
  windowSeconds: number;
}

interface RateLimitEntry {
  count: number;
  windowStart: number;
}

// In-memory token bucket/sliding window for microsecond rate limiting
const memoryRateLimits = new Map<string, RateLimitEntry>();

export async function checkRateLimit(options: RateLimitOptions): Promise<void> {
  const { key, maxRequests, windowSeconds } = options;
  const now = Date.now();
  const windowMs = windowSeconds * 1000;

  const current = memoryRateLimits.get(key);

  if (!current || now - current.windowStart > windowMs) {
    // Clean up old entries if map grows
    if (memoryRateLimits.size > 2000) {
      for (const [k, v] of memoryRateLimits.entries()) {
        if (now - v.windowStart > windowMs) memoryRateLimits.delete(k);
      }
    }

    memoryRateLimits.set(key, {
      count: 1,
      windowStart: now,
    });
    return;
  }

  if (current.count >= maxRequests) {
    throw AppError.rateLimited(
      `Rate limit exceeded: maximum ${maxRequests} requests per ${windowSeconds}s`
    );
  }

  current.count += 1;
}

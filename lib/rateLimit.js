// In-memory sliding window rate limiter
// Suitable for single-instance, containerized deployments

const ipHits = new Map();

// Periodic garbage collection every 5 minutes
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of ipHits.entries()) {
      if (now > record.resetTime) {
        ipHits.delete(key);
      }
    }
  }, 5 * 60 * 1000).unref?.();
}

/**
 * Check if a key (IP or identifier) has exceeded the rate limit
 * @param {string} key - e.g. IP address or user ID
 * @param {number} limit - maximum allowed hits in the window
 * @param {number} windowMs - window duration in milliseconds
 * @returns {{ success: boolean, remaining: number, resetTime: number }}
 */
export function checkRateLimit(key, limit = 20, windowMs = 60 * 1000) {
  const now = Date.now();
  const record = ipHits.get(key);

  if (!record || now > record.resetTime) {
    ipHits.set(key, {
      count: 1,
      resetTime: now + windowMs,
    });
    return { success: true, remaining: limit - 1, resetTime: now + windowMs };
  }

  if (record.count >= limit) {
    return { success: false, remaining: 0, resetTime: record.resetTime };
  }

  record.count += 1;
  return { success: true, remaining: limit - record.count, resetTime: record.resetTime };
}

/**
 * Extract client IP from Next.js request headers
 * @param {Request} request
 * @returns {string}
 */
export function getClientIp(request) {
  const xForwardedFor = request.headers.get("x-forwarded-for");
  if (xForwardedFor) {
    return xForwardedFor.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") || "127.0.0.1";
}

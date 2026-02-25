// Simple in-memory rate limiter (no external deps needed)
const requests = new Map();

const CLEANUP_INTERVAL = 60_000; // 1 min
setInterval(() => {
  const now = Date.now();
  for (const [key, data] of requests) {
    if (now - data.windowStart > 60_000) requests.delete(key);
  }
}, CLEANUP_INTERVAL);

export function rateLimit({ windowMs = 60_000, max = 60 } = {}) {
  return (req, res, next) => {
    const key = req.ip + ':' + req.path;
    const now = Date.now();
    let data = requests.get(key);

    if (!data || now - data.windowStart > windowMs) {
      data = { windowStart: now, count: 0 };
      requests.set(key, data);
    }

    data.count++;

    if (data.count > max) {
      return res.status(429).json({ message: '请求过于频繁，请稍后再试' });
    }

    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, max - data.count));
    next();
  };
}

// Stricter limiter for auth endpoints
export const authLimiter = rateLimit({ windowMs: 60_000, max: 10 });
// General API limiter
export const apiLimiter = rateLimit({ windowMs: 60_000, max: 100 });

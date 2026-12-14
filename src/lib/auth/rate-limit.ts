import "server-only";

// Best-effort, in-memory limiter for failed sign-ins. On Vercel each
// serverless instance has its own memory, so this slows down brute force
// but is NOT a global limit. For that, add a Vercel Firewall rate-limit rule
// on POST /login or a shared store (e.g. Redis).
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;
const MAX_KEYS = 10_000;

const failures = new Map<string, { count: number; resetAt: number }>();

export function isRateLimited(key: string): boolean {
  const entry = failures.get(key);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    failures.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

export function recordFailure(key: string) {
  const now = Date.now();
  const entry = failures.get(key);
  if (!entry || now > entry.resetAt) {
    if (failures.size >= MAX_KEYS) failures.clear();
    failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearFailures(key: string) {
  failures.delete(key);
}

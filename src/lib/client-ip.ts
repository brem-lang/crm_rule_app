// On Vercel, x-forwarded-for / x-real-ip are set by the platform and can be
// trusted. If self-hosting, make sure your reverse proxy overwrites them.
export function getClientIp(h: Headers): string {
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip")?.trim() || "unknown";
}

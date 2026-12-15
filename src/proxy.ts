import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/token";
import { getClientIp } from "@/lib/client-ip";

// Optional allowlist: comma-separated exact IPs, e.g. "203.0.113.4,198.51.100.7".
// Leave ALLOWED_IPS unset to allow all IPs (sign-in is still required).
function isIpAllowed(request: NextRequest): boolean {
  const list = process.env.ALLOWED_IPS?.split(",").map((s) => s.trim()).filter(Boolean);
  if (!list || list.length === 0) return true;
  return list.includes(getClientIp(request.headers));
}

const PUBLIC_PATHS = new Set(["/login"]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!isIpAllowed(request)) {
    return new NextResponse("Access denied.", { status: 403 });
  }

  // Optimistic check from the cookie only; pages re-check via requireUser().
  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);

  if (PUBLIC_PATHS.has(pathname)) {
    return session
      ? NextResponse.redirect(new URL("/", request.url))
      : NextResponse.next();
  }

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const response = NextResponse.redirect(new URL("/login", request.url));
    // Clear an invalid/expired cookie so it isn't re-sent on every request.
    if (request.cookies.has(SESSION_COOKIE)) response.cookies.delete(SESSION_COOKIE);
    return response;
  }

  return NextResponse.next();
}

export const config = {
  // Everything except static assets, icons, PWA files (manifest, service worker,
  // offline page; none contain data) and the uptime health check.
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|icon\\.svg|apple-icon\\.png|manifest\\.webmanifest$|sw\\.js$|offline\\.html$|icons/|api/health$).*)",
  ],
};

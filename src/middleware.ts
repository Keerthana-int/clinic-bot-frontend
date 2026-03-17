import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * - Health: return 200 for ALB at /health and /clinic-bot/portal/health.
 */
export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname || "";
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '/clinic-bot/portal';

  if (pathname === "/health" || pathname === `${basePath}/health`) {
    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  return NextResponse.next();
}

export const config = {
  // Matchers must be static strings
  matcher: ["/health", "/clinic-bot/portal/health"],
};

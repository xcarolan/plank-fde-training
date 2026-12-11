import { type NextRequest, NextResponse } from "next/server";
import { config as settings } from "@/lib/config";
import { isVisitorId, VISITOR_COOKIE, VISITOR_MAX_AGE } from "@/lib/visitor";

/**
 * Gives each browser a random `visitor` id, so analytics can link one
 * visitor's events without knowing who they are.
 */
export function proxy(request: NextRequest) {
  if (isVisitorId(request.cookies.get(VISITOR_COOKIE)?.value)) {
    return NextResponse.next();
  }

  const id = crypto.randomUUID();
  // Also put it on the request, so this first page load can already read it.
  request.cookies.set(VISITOR_COOKIE, id);
  const response = NextResponse.next({
    request: { headers: request.headers },
  });
  response.cookies.set({
    name: VISITOR_COOKIE,
    value: id,
    path: "/",
    maxAge: VISITOR_MAX_AGE,
    httpOnly: true,
    sameSite: "lax",
    secure: !settings.dev,
  });
  return response;
}

export const config = {
  // Pages only: not API routes, Next.js assets or files such as icon.svg.
  matcher: ["/((?!api/|_next/static|_next/image|.*\\..*).*)"],
};

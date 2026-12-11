import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { VISITOR_COOKIE } from "@/lib/visitor";

// Gives every visitor an anonymous id the first time they load a page.
export function proxy(request: NextRequest) {
  if (request.cookies.has(VISITOR_COOKIE)) return NextResponse.next();

  const id = crypto.randomUUID();
  // Setting it on the request too lets this same request's pages read it.
  request.cookies.set(VISITOR_COOKIE, id);
  const response = NextResponse.next({ request });
  response.cookies.set(VISITOR_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
  return response;
}

export const config = {
  // Skips /api, Next.js internals and the favicon.
  matcher: ["/((?!api|_next|favicon.ico).*)"],
};

// Cookie check (SPEC Section 2). Next.js 16 calls this file "proxy" (formerly middleware).
// Anyone without the closer_user cookie goes to the landing page.
// The real permission checks happen on the server in every query and action.
import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  if (!request.cookies.get("closer_user")?.value) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Everything except the landing page, the keep-alive route, and static files.
  matcher: ["/((?!$|api/keep-alive|_next/|favicon.ico|.*\\.(?:png|svg|ico|jpg|webp)$).*)"],
};

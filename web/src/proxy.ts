import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";

/** Sends signed-out visitors to the sign-in page. It is a first, early check. Each page, route and action still checks the session itself. */
export async function proxy(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.redirect(new URL("/sign-in", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/memories/:path*", "/stories/:path*", "/welcome"],
};

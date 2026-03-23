import { jwtVerify } from "jose";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSecretBytes, SESSION_COOKIE } from "@/lib/auth/session";
import { updateSession } from "@/utils/supabase/middleware";

const publicPaths = new Set(["/login", "/forgot-password", "/reset-password"]);

const publicApiPrefixes = [
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
];

function isPublicPath(pathname: string): boolean {
  if (publicPaths.has(pathname)) return true;
  if (publicApiPrefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return true;
  return false;
}

/** Conserve les cookies Supabase (session rafraîchie) sur une redirection / réponse JSON. */
function withSupabaseCookies(supabaseResponse: NextResponse, response: NextResponse): NextResponse {
  supabaseResponse.cookies.getAll().forEach((c) => {
    response.cookies.set(c.name, c.value);
  });
  return response;
}

export async function middleware(request: NextRequest) {
  const supabaseResponse = await updateSession(request);
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return supabaseResponse;
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    if (pathname.startsWith("/api/")) {
      const json = NextResponse.json({ error: "Non authentifié" }, { status: 401 });
      return withSupabaseCookies(supabaseResponse, json);
    }
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("from", pathname);
    const redirect = NextResponse.redirect(login);
    return withSupabaseCookies(supabaseResponse, redirect);
  }

  try {
    await jwtVerify(token, getSecretBytes());
    return supabaseResponse;
  } catch {
    if (pathname.startsWith("/api/")) {
      const json = NextResponse.json({ error: "Session invalide" }, { status: 401 });
      return withSupabaseCookies(supabaseResponse, json);
    }
    const redirect = NextResponse.redirect(new URL("/login", request.url));
    return withSupabaseCookies(supabaseResponse, redirect);
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};

import { SignJWT, jwtVerify, type JWTPayload } from "jose";

export const SESSION_COOKIE = "buildtracker_session";

export function getJwtSecret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET doit être défini en production.");
    }
    return "dev-insecure-auth-secret-min-32-chars-long!!";
  }
  return s;
}

export function getSecretBytes(): Uint8Array {
  return new TextEncoder().encode(getJwtSecret());
}

export type SessionPayload = JWTPayload & {
  email?: string;
  name?: string | null;
  /** Rôle applicatif (chaîne type `super_admin`), aligné sur le cookie de rôle. */
  appRole?: string | null;
};

export async function signSession(payload: {
  sub: string;
  email: string;
  name?: string | null;
  appRole?: string | null;
}): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name ?? null,
    appRole: payload.appRole ?? null,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setExpirationTime("7d")
    .setIssuedAt()
    .sign(getSecretBytes());
}

export async function verifySessionToken(token: string): Promise<SessionPayload> {
  const { payload } = await jwtVerify(token, getSecretBytes());
  return payload as SessionPayload;
}

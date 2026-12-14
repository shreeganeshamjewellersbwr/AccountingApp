import { jwtVerify, SignJWT } from "jose";

/** Shared by proxy.ts (optimistic check) and the server data layer (full check). */

export const SESSION_COOKIE = "sg_session";
/** a login lasts this long; after it, opening or reloading the app asks for the PIN again */
export const SESSION_HOURS = 2;

export type SessionClaims = {
  uid: number;
  role: "owner" | "staff";
  name: string;
  /** bumped when the PIN changes or the user is deactivated, to sign out old sessions */
  sv: number;
};

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET must be set (at least 32 characters).");
    }
    return new TextEncoder().encode("dev-only-secret-change-me-dev-only-secret");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(claims: SessionClaims): Promise<string> {
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(secretKey());
}

export async function verifySession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (typeof payload.uid !== "number" || (payload.role !== "owner" && payload.role !== "staff")) return null;
    // older logins (made when sessions lasted 30 days) also end 2 hours after they began
    if (typeof payload.iat !== "number" || Date.now() / 1000 - payload.iat > SESSION_HOURS * 60 * 60) return null;
    return {
      uid: payload.uid,
      role: payload.role,
      name: String(payload.name ?? ""),
      sv: Number(payload.sv ?? 0),
    };
  } catch {
    return null;
  }
}

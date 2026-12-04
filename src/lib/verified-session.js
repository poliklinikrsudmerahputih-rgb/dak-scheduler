import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { parseSessionValue } from "@/lib/session";

const signatureCookieName = "session_dak_pro_sig";

function getSigningSecret() {
  const secret = process.env.SESSION_SECRET || process.env.TURSO_AUTH_TOKEN;
  if (!secret) throw new Error("SESSION_SECRET atau TURSO_AUTH_TOKEN diperlukan untuk memverifikasi sesi.");
  return secret;
}

export function signSession(sessionData) {
  const payload = JSON.stringify(JSON.parse(sessionData));
  return createHmac("sha256", getSigningSecret()).update(payload).digest("base64url");
}

export function verifySession(session, signature) {
  if (!session || typeof signature !== "string" || !signature) return false;
  try {
    const expected = createHmac("sha256", getSigningSecret())
      .update(JSON.stringify(session))
      .digest();
    const received = Buffer.from(signature, "base64url");
    return received.length === expected.length && timingSafeEqual(received, expected);
  } catch (error) {
    if (error instanceof SyntaxError) return false;
    throw error;
  }
}

export async function getVerifiedSession() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("session_dak_pro");
  const session = parseSessionValue(sessionCookie);
  const signature = cookieStore.get(signatureCookieName)?.value;
  return verifySession(session, signature) ? session : null;
}

export function setSessionSignatureCookie(response, sessionData) {
  response.cookies.set(signatureCookieName, signSession(sessionData), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24,
    path: "/",
    sameSite: "lax",
  });
}

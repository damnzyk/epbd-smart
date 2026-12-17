/**
 * Signed parent session token, shared by server code and proxy.ts.
 * Format: base64url(JSON payload) + "." + base64url(HMAC-SHA256(payload, SESSION_SECRET)).
 * Uses Web Crypto so it works in every Next.js runtime.
 */

export const PARENT_COOKIE = "epbd_ibu_bapa";
export const IDLE_TIMEOUT_SECONDS = 30 * 60;

export interface ParentSession {
  /** Student this guardian may see. The ONLY student whose data is ever loaded. */
  sid: string;
  /** Guardian id, for the audit log. */
  gid: string;
  /** Previous visit time (ISO) for the "new since last visit" list, or null on first visit. */
  since: string | null;
  /** Expiry, seconds since epoch. Extended on activity. */
  exp: number;
}

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  const binary = atob(base64);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET is missing or shorter than 32 characters");
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

export const nowSeconds = () => Math.floor(Date.now() / 1000);

export async function signParentSession(session: ParentSession, secret: string): Promise<string> {
  const payload = toBase64Url(encoder.encode(JSON.stringify(session)));
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secret), encoder.encode(payload));
  return `${payload}.${toBase64Url(new Uint8Array(signature))}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Returns the session if the signature is valid and it has not expired, otherwise null. */
export async function verifyParentSession(token: string | undefined, secret: string): Promise<ParentSession | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  try {
    const ok = await crypto.subtle.verify(
      "HMAC",
      await hmacKey(secret),
      fromBase64Url(signature) as BufferSource,
      encoder.encode(payload),
    );
    if (!ok) return null;
    const data = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as Partial<ParentSession>;
    if (typeof data.sid !== "string" || !UUID.test(data.sid)) return null;
    if (typeof data.gid !== "string" || !UUID.test(data.gid)) return null;
    if (typeof data.exp !== "number" || data.exp <= nowSeconds()) return null;
    const since = typeof data.since === "string" ? data.since : null;
    return { sid: data.sid, gid: data.gid, since, exp: data.exp };
  } catch {
    return null;
  }
}

export const parentCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: IDLE_TIMEOUT_SECONDS,
};

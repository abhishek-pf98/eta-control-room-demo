// Password-session token: "<expiresMs>.<hmac>". Web Crypto only, so it runs in
// Proxy and in server code alike. No user data inside; possession = signed in.

export const SESSION_COOKIE = "cr_session";
export const SESSION_DAYS = 90;

const enc = new TextEncoder();

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return Buffer.from(new Uint8Array(sig)).toString("base64url");
}

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (32+ chars)");
  return s;
}

export async function createSessionToken(now = Date.now()): Promise<{ token: string; expires: Date }> {
  const exp = now + SESSION_DAYS * 86_400_000;
  const payload = `v1.${exp}`;
  return { token: `${payload}.${await hmac(secret(), payload)}`, expires: new Date(exp) };
}

export async function verifySessionToken(token: string | undefined | null, now = Date.now()): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp < now) return false;
  let expected: string;
  try {
    expected = await hmac(secret(), `${parts[0]}.${parts[1]}`);
  } catch {
    return false;
  }
  return timingSafeEqual(expected, parts[2]);
}

/** Constant-time compare for two strings. */
export function timingSafeEqual(a: string, b: string): boolean {
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  let diff = ab.length ^ bb.length;
  const len = Math.max(ab.length, bb.length);
  for (let i = 0; i < len; i++) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

export async function checkPassword(input: string): Promise<boolean> {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return false;
  // Compare HMACs so lengths don't leak.
  const s = secret();
  return timingSafeEqual(await hmac(s, input), await hmac(s, pw));
}

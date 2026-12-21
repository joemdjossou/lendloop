// HMAC-SHA256 request signing shared by outbound webhooks (Convex -> n8n)
// and inbound HTTP endpoints (n8n -> Convex). Uses Web Crypto so it runs in
// the Convex default runtime, Node 18+ and n8n Code nodes alike.
//
// Header format: X-LendLoop-Signature: t=<unix seconds>,v1=<hex digest>
// Signed string:  `${t}.${METHOD}.${path}.${body}`
// Binding method + path stops a valid signature for one endpoint being
// replayed against another; the timestamp bounds replay in time.

const encoder = new TextEncoder();

export function canonicalString(t: number, method: string, path: string, body: string): string {
  return `${t}.${method.toUpperCase()}.${path}.${body}`;
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function signRequest(
  secret: string,
  method: string,
  path: string,
  body: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<string> {
  const digest = await hmacHex(secret, canonicalString(nowSeconds, method, path, body));
  return `t=${nowSeconds},v1=${digest}`;
}

export function parseSignatureHeader(header: string | null): { t: number; v1: string } | null {
  if (!header) return null;
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return i === -1 ? [p.trim(), ""] : [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const t = Number(parts.t);
  const v1 = parts.v1;
  if (!Number.isInteger(t) || !v1 || !/^[0-9a-f]{64}$/.test(v1)) return null;
  return { t, v1 };
}

/** Constant-time comparison of two equal-length hex strings. */
function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type VerifyResult = { ok: true } | { ok: false; reason: string };

export async function verifyRequest(
  secret: string,
  header: string | null,
  method: string,
  path: string,
  body: string,
  toleranceSeconds: number,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<VerifyResult> {
  if (!secret) return { ok: false, reason: "server_misconfigured" };
  const parsed = parseSignatureHeader(header);
  if (!parsed) return { ok: false, reason: "missing_or_malformed_signature" };
  if (Math.abs(nowSeconds - parsed.t) > toleranceSeconds) return { ok: false, reason: "stale_timestamp" };
  const expected = await hmacHex(secret, canonicalString(parsed.t, method, path, body));
  return timingSafeEqualHex(expected, parsed.v1) ? { ok: true } : { ok: false, reason: "bad_signature" };
}

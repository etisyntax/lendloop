// LendLoop and n8n share one secret. Every message between them is signed with
// it, so each side can tell a real message from a forged or changed one.

const MAX_AGE_SECONDS = 300; // refuse old messages, so a copied one can't be replayed later

const encoder = new TextEncoder();

async function importKey(secret: string, use: "sign" | "verify"): Promise<CryptoKey> {
  return await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [use]
  );
}

// The signature covers the time as well as the body, so neither can be changed.
export async function signMessage(secret: string, timestamp: string, body: string): Promise<string> {
  const key = await importKey(secret, "sign");
  const bytes = await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${body}`));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function isValidMessage(
  secret: string,
  timestamp: string | null,
  signature: string | null,
  body: string
): Promise<boolean> {
  if (!timestamp || !signature) return false;
  if (!/^\d+$/.test(timestamp) || !/^[0-9a-f]{64}$/.test(signature)) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > MAX_AGE_SECONDS) return false;

  const bytes = Uint8Array.from(signature.match(/../g)!, (hex) => parseInt(hex, 16));
  const key = await importKey(secret, "verify");
  // subtle.verify compares in constant time, so timing gives nothing away
  return await crypto.subtle.verify("HMAC", key, bytes, encoder.encode(`${timestamp}.${body}`));
}
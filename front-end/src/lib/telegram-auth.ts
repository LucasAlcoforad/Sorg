import crypto from "crypto";

export interface TelegramLoginPayload {
  id: number | string;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number | string;
  hash: string;
}

export interface SessionData {
  telegramId: number;
  nome: string;
  username?: string;
  photoUrl?: string;
}

export const SESSION_COOKIE_NAME = "buckme_session";
const MAX_AUTH_AGE_SECONDS = 86400; // 24h anti-replay window

export function verifyTelegramAuth(
  payload: TelegramLoginPayload,
  botToken: string,
  nowMs = Date.now()
): { valid: boolean; reason?: string } {
  if (!botToken) return { valid: false, reason: "Missing bot token" };
  if (!payload.hash || !payload.id || !payload.auth_date) {
    return { valid: false, reason: "Incomplete Telegram payload" };
  }

  const authDate = Number(payload.auth_date);
  if (!Number.isFinite(authDate) || nowMs / 1000 - authDate > MAX_AUTH_AGE_SECONDS) {
    return { valid: false, reason: "Telegram auth expired" };
  }

  const entries = Object.entries(payload)
    .filter(([key, val]) => key !== "hash" && val !== undefined && val !== null && val !== "")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, val]) => `${key}=${val}`);

  const dataCheckString = entries.join("\n");
  const secretKey = crypto.createHash("sha256").update(botToken).digest();
  const expectedHex = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "utf8");
  const receivedBuf = Buffer.from(String(payload.hash).toLowerCase(), "utf8");

  if (expectedBuf.length !== receivedBuf.length) {
    return { valid: false, reason: "Invalid signature" };
  }
  if (!crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
    return { valid: false, reason: "Invalid signature" };
  }

  return { valid: true };
}

export function signSession(session: SessionData, secret: string): string {
  const payloadB64 = Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payloadB64).digest("base64url");
  return `${payloadB64}.${sig}`;
}

export function verifySession(token: string | undefined, secret: string): SessionData | null {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, receivedSig] = parts;
  const expectedSig = crypto.createHmac("sha256", secret).update(payloadB64).digest("base64url");

  const a = Buffer.from(expectedSig, "utf8");
  const b = Buffer.from(receivedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as SessionData;
    if (!Number.isInteger(parsed.telegramId) || parsed.telegramId <= 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

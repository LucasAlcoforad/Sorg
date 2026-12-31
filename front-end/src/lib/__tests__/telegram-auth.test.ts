import crypto from "crypto";
import { describe, it, expect } from "vitest";
import { verifyTelegramAuth, signSession, verifySession, TelegramLoginPayload } from "../telegram-auth";

function makeSignedTelegramPayload(
  fields: Omit<TelegramLoginPayload, "hash">,
  botToken: string
): TelegramLoginPayload {
  const dataCheckString = Object.entries(fields)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  const secretKey = crypto.createHash("sha256").update(botToken).digest();
  const hash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  return { ...fields, hash };
}

describe("verifyTelegramAuth", () => {
  const botToken = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";
  const nowSec = 1_750_000_000;

  it("accepts a valid HMAC-SHA256 payload within 24h", () => {
    const payload = makeSignedTelegramPayload(
      { id: 987654, first_name: "Lucas", username: "lucasaquino", auth_date: nowSec - 60 },
      botToken
    );
    expect(verifyTelegramAuth(payload, botToken, nowSec * 1000)).toEqual({ valid: true });
  });

  it("rejects tampered payload", () => {
    const payload = makeSignedTelegramPayload(
      { id: 987654, first_name: "Lucas", auth_date: nowSec - 60 },
      botToken
    );
    payload.id = 111111;
    expect(verifyTelegramAuth(payload, botToken, nowSec * 1000).valid).toBe(false);
  });

  it("rejects expired auth_date (>24h replay attack)", () => {
    const payload = makeSignedTelegramPayload(
      { id: 987654, first_name: "Lucas", auth_date: nowSec - 90000 },
      botToken
    );
    expect(verifyTelegramAuth(payload, botToken, nowSec * 1000).valid).toBe(false);
  });
});

describe("signSession & verifySession", () => {
  const secret = "super-secret-32-character-session-key";

  it("round-trips valid session and rejects forged cookie", () => {
    const token = signSession({ telegramId: 42, nome: "Lucas" }, secret);
    expect(verifySession(token, secret)).toEqual({ telegramId: 42, nome: "Lucas" });
    expect(verifySession(token + "x", secret)).toBeNull();
    expect(verifySession(token, "wrong-secret")).toBeNull();
  });
});

import { NextRequest, NextResponse } from "next/server";
import { verifyTelegramAuth, TelegramLoginPayload } from "@/lib/telegram-auth";
import { attachSessionCookie } from "@/lib/session";
import { callGrpc, getGrpcClients } from "@/lib/grpc-client";
import { UsuarioResponse } from "@/lib/grpc-types";
import * as grpc from "@grpc/grpc-js";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as TelegramLoginPayload;
    const botToken = process.env.TELEGRAM_BOT_TOKEN || "";
    const check = verifyTelegramAuth(body, botToken);

    if (!check.valid) {
      return NextResponse.json({ error: check.reason || "Autenticação Telegram inválida" }, { status: 401 });
    }

    const telegramId = Number(body.id);
    const nome = [body.first_name, body.last_name].filter(Boolean).join(" ").trim() || "Usuário";

    let needsOnboarding = false;
    try {
      const { usuario } = getGrpcClients();
      await callGrpc<object, UsuarioResponse>(usuario, "ObterUsuario", {}, telegramId);
    } catch (err) {
      const code = (err as grpc.ServiceError)?.code;
      if (code === grpc.status.NOT_FOUND) {
        needsOnboarding = true;
      } else if (code !== grpc.status.UNAVAILABLE && code !== grpc.status.DEADLINE_EXCEEDED) {
        // Other gRPC error still allows session creation; UI will surface state on load
      }
    }

    const res = NextResponse.json({
      ok: true,
      needsOnboarding,
      session: { telegramId, nome, username: body.username },
    });
    attachSessionCookie(res, {
      telegramId,
      nome,
      username: body.username,
      photoUrl: body.photo_url,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
  }
}

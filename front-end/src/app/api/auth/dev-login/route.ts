import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";
import { attachSessionCookie, isDevBypassAllowed } from "@/lib/session";
import { callGrpc, getGrpcClients } from "@/lib/grpc-client";
import { UsuarioResponse } from "@/lib/grpc-types";

export async function POST(req: NextRequest) {
  if (!isDevBypassAllowed()) {
    return NextResponse.json(
      { error: "Login direto por ID está desabilitado." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const telegramId = Number(body.telegramId);
    if (!Number.isInteger(telegramId) || telegramId <= 0) {
      return NextResponse.json(
        { error: "Informe um ID numérico inteiro positivo (id_telegram do banco)." },
        { status: 400 }
      );
    }

    let nome = String(body.nome || "").trim() || `Usuário #${telegramId}`;
    let needsOnboarding = false;

    try {
      const { usuario } = getGrpcClients();
      const user = await callGrpc<object, UsuarioResponse>(usuario, "ObterUsuario", {}, telegramId);
      if (user?.nome) nome = user.nome;
    } catch (err) {
      const code = (err as grpc.ServiceError)?.code;
      if (code === grpc.status.NOT_FOUND) {
        needsOnboarding = true;
      }
    }

    const res = NextResponse.json({
      ok: true,
      needsOnboarding,
      session: { telegramId, nome },
    });
    attachSessionCookie(res, { telegramId, nome, username: "dev-local" });
    return res;
  } catch {
    return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
  }
}

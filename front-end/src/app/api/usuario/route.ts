import { NextRequest, NextResponse } from "next/server";
import { callGrpc, getGrpcClients } from "@/lib/grpc-client";
import { UsuarioResponse } from "@/lib/grpc-types";
import { grpcErrorResponse, requireSession } from "@/lib/bff-helpers";
import { attachSessionCookie, isSelfRegistrationAllowed } from "@/lib/session";

export async function GET() {
  const { session, errorResponse } = await requireSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const { usuario } = getGrpcClients();
    const data = await callGrpc<object, UsuarioResponse>(usuario, "ObterUsuario", {}, session.telegramId);
    return NextResponse.json(data);
  } catch (err) {
    return grpcErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  if (!isSelfRegistrationAllowed()) {
    return NextResponse.json(
      {
        error: "Auto-cadastro desabilitado. Favor contactar o moderador do sistema.",
        code: "SELF_REGISTRATION_DISABLED",
      },
      { status: 403 }
    );
  }

  const { session, errorResponse } = await requireSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await req.json();
    const payload: { nome: string; saldo_total_centavos?: number } = {
      nome: String(body.nome || session.nome).trim(),
    };
    if (body.saldo_total_centavos !== undefined && body.saldo_total_centavos !== null) {
      payload.saldo_total_centavos = Number(body.saldo_total_centavos);
    }

    const { usuario } = getGrpcClients();
    const data = await callGrpc<typeof payload, UsuarioResponse>(
      usuario,
      "RegistrarUsuario",
      payload,
      session.telegramId
    );
    const res = NextResponse.json(data, { status: 201 });
    attachSessionCookie(res, { ...session, nome: data.nome });
    return res;
  } catch (err) {
    return grpcErrorResponse(err);
  }
}

export async function PATCH(req: NextRequest) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await req.json();
    const nome = String(body.nome || "").trim();
    const { usuario } = getGrpcClients();
    const data = await callGrpc<{ nome: string }, UsuarioResponse>(
      usuario,
      "AtualizarPerfil",
      { nome },
      session.telegramId
    );
    const res = NextResponse.json(data);
    attachSessionCookie(res, { ...session, nome: data.nome });
    return res;
  } catch (err) {
    return grpcErrorResponse(err);
  }
}

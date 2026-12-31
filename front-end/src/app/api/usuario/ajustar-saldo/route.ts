import { NextRequest, NextResponse } from "next/server";
import { callGrpc, getGrpcClients } from "@/lib/grpc-client";
import { AjusteSaldoResponse } from "@/lib/grpc-types";
import { grpcErrorResponse, requireSession } from "@/lib/bff-helpers";

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await req.json();
    const payload: { novo_saldo_total_centavos: number; motivo?: string } = {
      novo_saldo_total_centavos: Number(body.novo_saldo_total_centavos),
    };
    if (body.motivo && String(body.motivo).trim()) {
      payload.motivo = String(body.motivo).trim();
    }

    const { usuario } = getGrpcClients();
    const data = await callGrpc<typeof payload, AjusteSaldoResponse>(
      usuario,
      "AjustarSaldo",
      payload,
      session.telegramId
    );
    return NextResponse.json(data);
  } catch (err) {
    return grpcErrorResponse(err);
  }
}

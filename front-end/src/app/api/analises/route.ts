import { NextRequest, NextResponse } from "next/server";
import { callGrpc, getGrpcClients } from "@/lib/grpc-client";
import { AnalisePeriodoResponse } from "@/lib/grpc-types";
import { grpcErrorResponse, requireSession } from "@/lib/bff-helpers";

export async function GET(req: NextRequest) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const sp = req.nextUrl.searchParams;
    const payload: { data_inicio?: string; data_fim?: string } = {};
    if (sp.get("data_inicio")) payload.data_inicio = sp.get("data_inicio")!;
    if (sp.get("data_fim")) payload.data_fim = sp.get("data_fim")!;

    const { relatorio } = getGrpcClients();
    const data = await callGrpc<typeof payload, AnalisePeriodoResponse>(
      relatorio,
      "ObterAnalisePeriodo",
      payload,
      session.telegramId
    );
    return NextResponse.json(data);
  } catch (err) {
    return grpcErrorResponse(err);
  }
}

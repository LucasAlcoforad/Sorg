import { NextResponse } from "next/server";
import { callGrpc, getGrpcClients } from "@/lib/grpc-client";
import { ResumoDiarioResponse } from "@/lib/grpc-types";
import { grpcErrorResponse, requireSession } from "@/lib/bff-helpers";

export async function GET() {
  const { session, errorResponse } = await requireSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const { usuario } = getGrpcClients();
    const data = await callGrpc<object, ResumoDiarioResponse>(
      usuario,
      "ObterResumoDiario",
      {},
      session.telegramId
    );
    return NextResponse.json(data);
  } catch (err) {
    return grpcErrorResponse(err);
  }
}

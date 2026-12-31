import { NextRequest, NextResponse } from "next/server";
import { callGrpc, getGrpcClients } from "@/lib/grpc-client";
import { LancamentoResponse } from "@/lib/grpc-types";
import { grpcErrorResponse, requireSession } from "@/lib/bff-helpers";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const { id } = await context.params;
    const { lancamento } = getGrpcClients();
    const data = await callGrpc<{ id: number }, LancamentoResponse>(
      lancamento,
      "BuscarLancamentoPorId",
      { id: Number(id) },
      session.telegramId
    );
    return NextResponse.json(data);
  } catch (err) {
    return grpcErrorResponse(err);
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const payload: Record<string, unknown> = {
      id: Number(id),
      valor_centavos: Number(body.valor_centavos),
      tipo_fluxo: body.tipo_fluxo,
      frequencia: body.frequencia,
    };
    if (body.descricao !== undefined && String(body.descricao).trim()) {
      payload.descricao = String(body.descricao).trim();
    }
    if (body.categoria !== undefined && String(body.categoria).trim()) {
      payload.categoria = String(body.categoria).trim();
    }

    const { lancamento } = getGrpcClients();
    const data = await callGrpc<typeof payload, LancamentoResponse>(
      lancamento,
      "AtualizarLancamento",
      payload,
      session.telegramId
    );
    return NextResponse.json(data);
  } catch (err) {
    return grpcErrorResponse(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const { id } = await context.params;
    const { lancamento } = getGrpcClients();
    await callGrpc<{ id: number }, object>(
      lancamento,
      "ExcluirLancamento",
      { id: Number(id) },
      session.telegramId
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return grpcErrorResponse(err);
  }
}

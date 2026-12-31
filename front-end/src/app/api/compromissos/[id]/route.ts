import { NextRequest, NextResponse } from "next/server";
import { callGrpc, getGrpcClients } from "@/lib/grpc-client";
import { CompromissoResponse } from "@/lib/grpc-types";
import { grpcErrorResponse, requireSession } from "@/lib/bff-helpers";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const { id } = await context.params;
    const { compromisso } = getGrpcClients();
    const data = await callGrpc<{ id: number }, CompromissoResponse>(
      compromisso,
      "BuscarCompromissoPorId",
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
      descricao: String(body.descricao || "").trim(),
      valor_centavos: Number(body.valor_centavos),
      tipo_fluxo: body.tipo_fluxo,
      tipo_recorrencia: body.tipo_recorrencia,
    };
    if (body.tipo_recorrencia === "PARCELADO") {
      if (body.parcelas_totais) payload.parcelas_totais = Number(body.parcelas_totais);
      if (body.parcelas_restantes !== undefined && body.parcelas_restantes !== "") {
        payload.parcelas_restantes = Number(body.parcelas_restantes);
      }
    }
    if (body.dia_vencimento) payload.dia_vencimento = Number(body.dia_vencimento);
    if (body.categoria && String(body.categoria).trim()) {
      payload.categoria = String(body.categoria).trim();
    }

    const { compromisso } = getGrpcClients();
    const data = await callGrpc<typeof payload, CompromissoResponse>(
      compromisso,
      "AtualizarCompromisso",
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
    const { compromisso } = getGrpcClients();
    await callGrpc<{ id: number }, object>(
      compromisso,
      "DesativarCompromisso",
      { id: Number(id) },
      session.telegramId
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return grpcErrorResponse(err);
  }
}

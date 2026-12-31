import { NextRequest, NextResponse } from "next/server";
import { callGrpc, getGrpcClients } from "@/lib/grpc-client";
import { CompromissoResponse, ListarCompromissosResponse } from "@/lib/grpc-types";
import { grpcErrorResponse, requireSession } from "@/lib/bff-helpers";

export async function GET(req: NextRequest) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const sp = req.nextUrl.searchParams;
    const { compromisso } = getGrpcClients();

    if (sp.get("apenas_ativos") === "true") {
      const data = await callGrpc<object, ListarCompromissosResponse>(
        compromisso,
        "ListarCompromissosAtivos",
        {},
        session.telegramId
      );
      return NextResponse.json(data);
    }

    const payload: Record<string, unknown> = {
      incluir_inativos: sp.get("incluir_inativos") === "true",
    };
    if (sp.get("ativo") === "true") payload.ativo = true;
    if (sp.get("ativo") === "false") payload.ativo = false;

    const data = await callGrpc<typeof payload, ListarCompromissosResponse>(
      compromisso,
      "ListarCompromissos",
      payload,
      session.telegramId
    );
    return NextResponse.json(data);
  } catch (err) {
    return grpcErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await req.json();
    const idempotencyKey = req.headers.get("x-idempotency-key") || undefined;

    const payload: Record<string, unknown> = {
      descricao: String(body.descricao || "").trim(),
      valor_centavos: Number(body.valor_centavos),
      tipo_fluxo: body.tipo_fluxo,
      tipo_recorrencia: body.tipo_recorrencia,
    };
    // Spec rule: NEVER send parcelas_totais when INDEFINIDO
    if (body.tipo_recorrencia === "PARCELADO" && body.parcelas_totais) {
      payload.parcelas_totais = Number(body.parcelas_totais);
    }
    if (body.dia_vencimento) payload.dia_vencimento = Number(body.dia_vencimento);
    if (body.categoria && String(body.categoria).trim()) {
      payload.categoria = String(body.categoria).trim();
    }

    const { compromisso } = getGrpcClients();
    const data = await callGrpc<typeof payload, CompromissoResponse>(
      compromisso,
      "CriarCompromisso",
      payload,
      session.telegramId,
      idempotencyKey
    );
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return grpcErrorResponse(err);
  }
}

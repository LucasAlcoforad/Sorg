import { NextRequest, NextResponse } from "next/server";
import { callGrpc, getGrpcClients } from "@/lib/grpc-client";
import { LancamentoResponse, ListarLancamentosResponse } from "@/lib/grpc-types";
import { grpcErrorResponse, requireSession } from "@/lib/bff-helpers";

export async function GET(req: NextRequest) {
  const { session, errorResponse } = await requireSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const sp = req.nextUrl.searchParams;
    const { lancamento } = getGrpcClients();

    if (sp.get("escopo") === "hoje") {
      const data = await callGrpc<object, ListarLancamentosResponse>(
        lancamento,
        "ListarLancamentosHoje",
        {},
        session.telegramId
      );
      return NextResponse.json(data);
    }

    const reqPayload: Record<string, unknown> = {};
    if (sp.get("data_inicio")) reqPayload.data_inicio = sp.get("data_inicio");
    if (sp.get("data_fim")) reqPayload.data_fim = sp.get("data_fim");
    if (sp.get("tipo_fluxo")) reqPayload.tipo_fluxo = sp.get("tipo_fluxo");
    if (sp.get("frequencia")) reqPayload.frequencia = sp.get("frequencia");
    if (sp.get("categoria")) reqPayload.categoria = sp.get("categoria");
    if (sp.get("busca")) reqPayload.busca = sp.get("busca");
    if (sp.get("sem_categoria") === "true") reqPayload.sem_categoria = true;
    if (sp.get("page") !== null) reqPayload.page = Number(sp.get("page"));
    if (sp.get("size") !== null) reqPayload.size = Number(sp.get("size"));

    const data = await callGrpc<typeof reqPayload, ListarLancamentosResponse>(
      lancamento,
      "ListarLancamentosPorPeriodo",
      reqPayload,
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
      valor_centavos: Number(body.valor_centavos),
      tipo_fluxo: body.tipo_fluxo,
      frequencia: body.frequencia,
    };
    if (body.descricao && String(body.descricao).trim()) payload.descricao = String(body.descricao).trim();
    if (body.categoria && String(body.categoria).trim()) payload.categoria = String(body.categoria).trim();
    if (body.id_compromisso_origem) payload.id_compromisso_origem = Number(body.id_compromisso_origem);

    const { lancamento } = getGrpcClients();
    const data = await callGrpc<typeof payload, LancamentoResponse>(
      lancamento,
      "CriarLancamento",
      payload,
      session.telegramId,
      idempotencyKey
    );
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return grpcErrorResponse(err);
  }
}

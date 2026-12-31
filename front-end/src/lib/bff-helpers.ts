import { NextResponse } from "next/server";
import { getVerifiedSession } from "./session";
import { mapGrpcErrorToHttp } from "./grpc-client";

export async function requireSession() {
  const session = await getVerifiedSession();
  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json({ error: "Não autenticado" }, { status: 401 }),
    };
  }
  return { session, errorResponse: null };
}

export function grpcErrorResponse(err: unknown) {
  const mapped = mapGrpcErrorToHttp(err);
  return NextResponse.json({ error: mapped.message, code: mapped.code }, { status: mapped.status });
}

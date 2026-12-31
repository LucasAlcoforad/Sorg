import path from "path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

const PROTO_PATH = path.join(process.cwd(), "proto", "assistente_financeiro.proto");
const GRPC_DEADLINE_MS = 5000;

export interface GrpcClients {
  usuario: grpc.Client & Record<string, Function>;
  lancamento: grpc.Client & Record<string, Function>;
  compromisso: grpc.Client & Record<string, Function>;
  relatorio: grpc.Client & Record<string, Function>;
}

const globalForGrpc = globalThis as unknown as { __buckmeGrpcClients?: GrpcClients };

export function getGrpcClients(): GrpcClients {
  if (globalForGrpc.__buckmeGrpcClients) return globalForGrpc.__buckmeGrpcClients;

  const packageDef = protoLoader.loadSync(PROTO_PATH, {
    keepCase: true,
    longs: Number,
    enums: String,
    defaults: false, // Critical: omit optional fields instead of sending 0
    oneofs: true,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const loaded = grpc.loadPackageDefinition(packageDef) as any;
  const pkg = loaded.br.com.assistente.grpc;

  const host = process.env.GRPC_BACKEND_HOST || "localhost:9090";
  const creds =
    process.env.GRPC_USE_TLS === "true"
      ? grpc.credentials.createSsl()
      : grpc.credentials.createInsecure();

  const clients: GrpcClients = {
    usuario: new pkg.UsuarioGrpcService(host, creds),
    lancamento: new pkg.LancamentoGrpcService(host, creds),
    compromisso: new pkg.CompromissoGrpcService(host, creds),
    relatorio: new pkg.RelatorioGrpcService(host, creds),
  };

  globalForGrpc.__buckmeGrpcClients = clients;
  return clients;
}

export function buildGrpcMetadata(telegramId: number, idempotencyKey?: string): grpc.Metadata {
  const meta = new grpc.Metadata();
  const serviceToken = process.env.BOT_SERVICE_TOKEN || "";
  meta.set("x-service-token", serviceToken);
  meta.set("x-telegram-id", String(telegramId));
  if (idempotencyKey) {
    meta.set("x-idempotency-key", idempotencyKey);
  }
  return meta;
}

export function callGrpc<TReq extends object, TRes>(
  client: Record<string, Function>,
  method: string,
  request: TReq,
  telegramId: number,
  idempotencyKey?: string
): Promise<TRes> {
  return new Promise((resolve, reject) => {
    const metadata = buildGrpcMetadata(telegramId, idempotencyKey);
    const options = { deadline: Date.now() + GRPC_DEADLINE_MS };
    client[method](request, metadata, options, (err: grpc.ServiceError | null, res: TRes) => {
      if (err) return reject(err);
      resolve(res);
    });
  });
}

export function mapGrpcErrorToHttp(err: unknown): { status: number; message: string; code?: number } {
  const grpcErr = err as grpc.ServiceError | undefined;
  const code = grpcErr?.code;

  switch (code) {
    case grpc.status.NOT_FOUND:
      return { status: 404, message: grpcErr?.details || "Recurso não encontrado", code };
    case grpc.status.ALREADY_EXISTS:
      return { status: 409, message: grpcErr?.details || "Registro já existente", code };
    case grpc.status.INVALID_ARGUMENT:
      return { status: 400, message: grpcErr?.details || "Dados inválidos", code };
    case grpc.status.UNAUTHENTICATED:
      console.error("[BFF] gRPC UNAUTHENTICATED — verifique BOT_SERVICE_TOKEN");
      return { status: 502, message: "Erro interno de comunicação com o servidor.", code };
    case grpc.status.UNAVAILABLE:
    case grpc.status.DEADLINE_EXCEEDED:
      return { status: 503, message: "Serviço temporariamente indisponível. Tente novamente.", code };
    default:
      console.error("[BFF] gRPC unexpected error:", grpcErr?.message || err);
      return { status: 500, message: "Erro inesperado ao processar solicitação.", code };
  }
}

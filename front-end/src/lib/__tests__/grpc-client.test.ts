import { describe, it, expect, vi } from "vitest";
import * as grpc from "@grpc/grpc-js";
import { buildGrpcMetadata, callGrpc, mapGrpcErrorToHttp } from "../grpc-client";

describe("gRPC client utilities", () => {
  it("injects lowercase metadata with service token, telegramId and optional idempotency key", () => {
    process.env.BOT_SERVICE_TOKEN = "test-service-token";
    const meta = buildGrpcMetadata(12345, "uuid-abc");
    expect(meta.get("x-service-token")).toEqual(["test-service-token"]);
    expect(meta.get("x-telegram-id")).toEqual(["12345"]);
    expect(meta.get("x-idempotency-key")).toEqual(["uuid-abc"]);
  });

  it("calls gRPC method with deadline and resolves response", async () => {
    const mockClient = {
      ObterResumoDiario: vi.fn((_req, _meta, opts, cb) => {
        expect(opts.deadline).toBeGreaterThan(Date.now());
        cb(null, { saldo_total_centavos: 269000 });
      }),
    };
    const res = await callGrpc<object, { saldo_total_centavos: number }>(
      mockClient,
      "ObterResumoDiario",
      {},
      12345
    );
    expect(res.saldo_total_centavos).toBe(269000);
  });

  it("maps gRPC status codes to expected HTTP statuses", () => {
    expect(mapGrpcErrorToHttp({ code: grpc.status.NOT_FOUND }).status).toBe(404);
    expect(mapGrpcErrorToHttp({ code: grpc.status.ALREADY_EXISTS }).status).toBe(409);
    expect(mapGrpcErrorToHttp({ code: grpc.status.INVALID_ARGUMENT, details: "Campo inválido" })).toMatchObject({
      status: 400,
      message: "Campo inválido",
    });
    expect(mapGrpcErrorToHttp({ code: grpc.status.UNAUTHENTICATED }).status).toBe(502);
    expect(mapGrpcErrorToHttp({ code: grpc.status.UNAVAILABLE }).status).toBe(503);
    expect(mapGrpcErrorToHttp({ code: grpc.status.DEADLINE_EXCEEDED }).status).toBe(503);
  });
});

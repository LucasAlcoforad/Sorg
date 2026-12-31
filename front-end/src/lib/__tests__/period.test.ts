import { describe, it, expect } from "vitest";
import {
  getTodaySaoPaulo,
  resolvePeriodRange,
  shiftMonthKey,
  parseCockpitFilters,
  buildCockpitQuery,
  groupTransactionsByDay,
} from "../period";
import { LancamentoResponse } from "../grpc-types";

describe("America/Sao_Paulo timezone & month navigation", () => {
  it("keeps date in Brazil timezone even when UTC has already rolled to next day", () => {
    // 2026-12-30 22:30 BRT === 2026-12-31T01:30:00Z
    const lateEveningBrt = new Date("2026-12-31T01:30:00Z");
    expect(getTodaySaoPaulo(lateEveningBrt)).toBe("2026-12-30");
  });

  it("shifts month keys across year boundaries cleanly", () => {
    expect(shiftMonthKey("2026-01", -1)).toBe("2025-12");
    expect(shiftMonthKey("2026-12", 1)).toBe("2027-01");
  });

  it("resolves civil month and rolling window ranges accurately", () => {
    const dec = resolvePeriodRange(
      { preset: "este-mes", mes: "2026-12", inicio: "", fim: "" },
      "2026-12-18"
    );
    expect(dec.data_inicio).toBe("2026-12-01");
    expect(dec.data_fim).toBe("2026-12-31");
    expect(dec.label).toBe("Dezembro 2026");

    const febLeap = resolvePeriodRange(
      { preset: "mes", mes: "2024-02", inicio: "", fim: "" },
      "2026-12-18"
    );
    expect(febLeap.data_fim).toBe("2024-02-29");

    const r30 = resolvePeriodRange(
      { preset: "30d", mes: "2026-12", inicio: "", fim: "" },
      "2026-12-30"
    );
    expect(r30.data_inicio).toBe("2026-12-01");
    expect(r30.data_fim).toBe("2026-12-30");
  });
});

describe("URL filter parsing and serialization", () => {
  it("round-trips drill-down day, category, flow, and search filters", () => {
    const qs = "periodo=mes&mes=2026-11&dia=2026-11-14&cat=Alimentação&fluxo=SAIDA&q=padaria";
    const parsed = parseCockpitFilters(new URLSearchParams(qs), "2026-12-18");
    expect(parsed.preset).toBe("mes");
    expect(parsed.mes).toBe("2026-11");
    expect(parsed.dia).toBe("2026-11-14");
    expect(parsed.categoria).toBe("Alimentação");
    expect(parsed.fluxo).toBe("SAIDA");
    expect(parsed.busca).toBe("padaria");

    const rebuilt = buildCockpitQuery(parsed, "2026-12-18");
    const reparsed = parseCockpitFilters(new URLSearchParams(rebuilt), "2026-12-18");
    expect(reparsed).toEqual(parsed);
  });
});

describe("groupTransactionsByDay", () => {
  it("groups transactions in descending day order and computes signed daily subtotals", () => {
    const items: LancamentoResponse[] = [
      {
        id: 1,
        usuario_id: 10,
        tipo_fluxo: "SAIDA",
        frequencia: "DIARIO",
        valor_centavos: 2850,
        descricao: "Padaria",
        data_lancamento: "2026-12-18T08:30:00-03:00",
        categoria: "Alimentação",
      },
      {
        id: 2,
        usuario_id: 10,
        tipo_fluxo: "SAIDA",
        frequencia: "DIARIO",
        valor_centavos: 3300,
        descricao: "Café",
        data_lancamento: "2026-12-18T15:10:00-03:00",
      },
      {
        id: 3,
        usuario_id: 10,
        tipo_fluxo: "ENTRADA",
        frequencia: "MENSAL",
        valor_centavos: 21000,
        descricao: "Reembolso",
        data_lancamento: "2026-12-17T11:00:00-03:00",
        categoria: "Reembolso",
      },
    ];

    const groups = groupTransactionsByDay(items, "2026-12-18");
    expect(groups).toHaveLength(2);
    expect(groups[0].dateIso).toBe("2026-12-18");
    expect(groups[0].subtotalCentavos).toBe(-6150);
    expect(groups[0].heading).toContain("Hoje");
    expect(groups[1].dateIso).toBe("2026-12-17");
    expect(groups[1].subtotalCentavos).toBe(21000);
    expect(groups[1].heading).toContain("Ontem");
  });
});

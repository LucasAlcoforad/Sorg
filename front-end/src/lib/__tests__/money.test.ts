import { describe, it, expect } from "vitest";
import {
  reaisToCentavos,
  formatBRL,
  formatCompactBRL,
  centavosToInput,
  getQuotaHealth,
} from "../money";

describe("reaisToCentavos", () => {
  it("converts tricky float edge cases without precision loss", () => {
    expect(reaisToCentavos("19,99")).toBe(1999);
    expect(reaisToCentavos("19.99")).toBe(1999);
    expect(reaisToCentavos("1.250,50")).toBe(125050);
    expect(reaisToCentavos("R$ 35,50")).toBe(3550);
    expect(reaisToCentavos("-20,00")).toBe(-2000);
    expect(reaisToCentavos("−20,00")).toBe(-2000);
    expect(reaisToCentavos("0")).toBe(0);
    expect(reaisToCentavos("100")).toBe(10000);
    expect(reaisToCentavos("10,5")).toBe(1050);
  });

  it("rejects invalid inputs and >2 decimals", () => {
    expect(() => reaisToCentavos("")).toThrow();
    expect(() => reaisToCentavos("abc")).toThrow();
    expect(() => reaisToCentavos("10,123")).toThrow();
  });
});

describe("formatBRL, formatCompactBRL & centavosToInput", () => {
  it("formats positive, negative and signed values", () => {
    expect(formatBRL(3550)).toContain("35,50");
    expect(formatBRL(-2450).startsWith("-")).toBe(true);
    expect(formatBRL(12000, { signed: true }).startsWith("+")).toBe(true);
    expect(centavosToInput(125050)).toBe("1.250,50");
  });

  it("formats compact axis labels in BRL", () => {
    expect(formatCompactBRL(0)).toBe("R$ 0");
    expect(formatCompactBRL(750000)).toBe("R$ 7,5k");
    expect(formatCompactBRL(-300000)).toBe("-R$ 3k");
  });
});

describe("getQuotaHealth sober semaphore", () => {
  it("returns green for <= 75% usage", () => {
    const h = getQuotaHealth(12000, 8450, 3550);
    expect(h.state).toBe("green");
    expect(h.usedPercent).toBe(30);
    expect(h.label).toBe("Dentro da cota");
  });

  it("returns amber for 75% to 100% usage", () => {
    const h = getQuotaHealth(12000, 1800, 10200);
    expect(h.state).toBe("amber");
    expect(h.usedPercent).toBe(85);
    expect(h.label).toBe("Atenção à cota");
  });

  it("returns red when remaining balance is negative", () => {
    const h = getQuotaHealth(12000, -2450, 14450);
    expect(h.state).toBe("red");
    expect(h.label).toBe("Acima da cota");
  });
});

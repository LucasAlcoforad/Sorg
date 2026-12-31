/**
 * Exact monetary conversion between BRL strings ("1.250,50", "19,99", "-20,00")
 * and integer centavos (int64 in Protobuf). Never uses float * 100.
 */
export function reaisToCentavos(raw: string): number {
  const cleaned = raw.trim().replace(/^R\$\s*/i, "").replace(/\s+/g, "");
  if (!cleaned) throw new Error("Valor inválido");

  const negative = cleaned.startsWith("-") || cleaned.startsWith("−");
  const unsigned =
    negative || cleaned.startsWith("+") ? cleaned.slice(1) : cleaned;

  let intPart = "";
  let fracPart = "";

  const hasComma = unsigned.includes(",");
  const hasDot = unsigned.includes(".");

  if (hasComma) {
    // PT-BR format: dots are thousands, comma is decimal
    const parts = unsigned.split(",");
    if (parts.length !== 2) throw new Error("Valor inválido");
    intPart = parts[0].replace(/\./g, "");
    fracPart = parts[1];
  } else if (hasDot) {
    // Accept US decimal like "19.99" when single dot with 1-2 decimals, else thousands
    const parts = unsigned.split(".");
    if (parts.length === 2 && parts[1].length <= 2) {
      intPart = parts[0];
      fracPart = parts[1];
    } else {
      intPart = unsigned.replace(/\./g, "");
      fracPart = "";
    }
  } else {
    intPart = unsigned;
    fracPart = "";
  }

  if (!/^\d+$/.test(intPart) || (fracPart && !/^\d+$/.test(fracPart))) {
    throw new Error("Valor inválido");
  }
  if (fracPart.length > 2) {
    throw new Error("Use no máximo 2 casas decimais");
  }

  const paddedFrac = fracPart.padEnd(2, "0");
  const total = Number(intPart) * 100 + Number(paddedFrac);
  if (!Number.isSafeInteger(total)) throw new Error("Valor fora do limite");
  return negative && total !== 0 ? -total : total;
}

export function formatBRL(
  centavos: number | undefined | null,
  opts?: { signed?: boolean }
): string {
  const safe = Number.isFinite(centavos as number) ? Number(centavos) : 0;
  const value = safe / 100;
  const formatted = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Math.abs(value));

  if (safe < 0) return `-${formatted}`;
  if (opts?.signed && safe > 0) return `+${formatted}`;
  return formatted;
}

export function formatCompactBRL(centavos: number | undefined | null): string {
  const safe = Number.isFinite(centavos as number) ? Number(centavos) : 0;
  const reais = safe / 100;
  const abs = Math.abs(reais);
  const sign = reais < 0 ? "-" : "";

  if (abs >= 1_000_000) {
    const m = (abs / 1_000_000).toLocaleString("pt-BR", {
      maximumFractionDigits: 1,
    });
    return `${sign}R$ ${m}M`;
  }
  if (abs >= 1_000) {
    const k = (abs / 1_000).toLocaleString("pt-BR", {
      maximumFractionDigits: 1,
    });
    return `${sign}R$ ${k}k`;
  }
  return `${sign}R$ ${Math.round(abs).toLocaleString("pt-BR")}`;
}

export function centavosToInput(centavos: number | undefined | null): string {
  const safe = Number.isFinite(centavos as number) ? Number(centavos) : 0;
  const neg = safe < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(safe));
  const reais = Math.floor(abs / 100);
  const cents = String(abs % 100).padStart(2, "0");
  return `${neg}${reais.toLocaleString("pt-BR")},${cents}`;
}

export type QuotaSemaphore = "green" | "amber" | "red";

export interface QuotaHealth {
  state: QuotaSemaphore;
  usedPercent: number;
  barPercent: number;
  label: string;
  badge: string;
}

export function getQuotaHealth(
  cotaBaseCentavos: number | undefined = 0,
  saldoRestanteCentavos: number | undefined = 0,
  totalGastoHojeCentavos: number | undefined = 0
): QuotaHealth {
  const cota = Number.isFinite(cotaBaseCentavos) ? cotaBaseCentavos : 0;
  const restante = Number.isFinite(saldoRestanteCentavos)
    ? saldoRestanteCentavos
    : 0;
  const spent = Math.max(
    0,
    Number.isFinite(totalGastoHojeCentavos) ? totalGastoHojeCentavos : 0
  );
  let usedPercent = 0;

  if (cota <= 0) {
    usedPercent = restante < 0 ? 120 : 100;
  } else {
    usedPercent = Math.round(((cota - restante) / cota) * 100);
    if (usedPercent < 0 && spent === 0) usedPercent = 0;
  }

  const barPercent = Math.min(100, Math.max(0, usedPercent));

  if (restante < 0 || usedPercent > 100) {
    const pct = Math.max(usedPercent, 101);
    return {
      state: "red",
      usedPercent: pct,
      barPercent: 100,
      label: "Acima da cota",
      badge: `Acima da cota (${pct}%)`,
    };
  }

  if (usedPercent >= 75) {
    return {
      state: "amber",
      usedPercent,
      barPercent,
      label: "Atenção à cota",
      badge: `Atenção (${usedPercent}%)`,
    };
  }

  return {
    state: "green",
    usedPercent,
    barPercent,
    label: "Dentro da cota",
    badge: `Dentro da cota (${usedPercent}%)`,
  };
}

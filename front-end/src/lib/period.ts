import { LancamentoResponse } from "./grpc-types";

export const SORG_TIMEZONE = "America/Sao_Paulo";

export type PeriodPreset =
  | "este-mes"
  | "mes"
  | "30d"
  | "90d"
  | "6m"
  | "ano"
  | "custom";

export interface CockpitFilters {
  preset: PeriodPreset;
  mes: string; // "YYYY-MM" when navigating months
  inicio: string; // "YYYY-MM-DD" for custom
  fim: string; // "YYYY-MM-DD" for custom
  dia: string; // "YYYY-MM-DD" child drill-down filter from chart
  categoria: string; // category drill-down filter from donut/legend
  semCategoria: boolean;
  fluxo: "" | "ENTRADA" | "SAIDA";
  frequencia: "" | "DIARIO" | "MENSAL";
  busca: string;
  page: number;
}

const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const SHORT_MONTHS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

const WEEKDAYS = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

/**
 * Returns today's YYYY-MM-DD strictly in America/Sao_Paulo timezone
 * (preventing UTC rollover bugs between 21:00 and 23:59 BRT).
 */
export function getTodaySaoPaulo(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SORG_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function parseIsoParts(isoDate: string): {
  year: number;
  month: number;
  day: number;
} {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  return {
    year: y || 2026,
    month: m || 1,
    day: d || 1,
  };
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function lastDayOfMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const { year, month, day } = parseIsoParts(isoDate);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 1;
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}`;
}

export function formatMonthTitle(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const mIdx = (Number(mStr) || 1) - 1;
  return `${MONTH_NAMES[mIdx] ?? "Mês"} ${yStr}`;
}

export function formatShortDatePt(isoDate: string): string {
  const { month, day } = parseIsoParts(isoDate);
  return `${pad2(day)} ${SHORT_MONTHS[month - 1] ?? ""}`;
}

export function formatMonthYearShortPt(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const mIdx = (Number(mStr) || 1) - 1;
  const mon = SHORT_MONTHS[mIdx] ?? mStr;
  return `${mon.charAt(0).toUpperCase() + mon.slice(1)}/${yStr.slice(-2)}`;
}

export function formatDayGroupHeading(
  isoDate: string,
  todayIso?: string
): string {
  const { year, month, day } = parseIsoParts(isoDate);
  const dt = new Date(Date.UTC(year, month - 1, day));
  const weekday = WEEKDAYS[dt.getUTCDay()] ?? "";
  const monthName = (MONTH_NAMES[month - 1] ?? "").toLowerCase();
  const base = `${weekday}, ${pad2(day)} de ${monthName}`;
  if (todayIso && isoDate === todayIso) return `${base} · Hoje`;
  if (todayIso && isoDate === addDaysIso(todayIso, -1)) return `${base} · Ontem`;
  return base;
}

export function resolvePeriodRange(
  filters: Pick<CockpitFilters, "preset" | "mes" | "inicio" | "fim">,
  todayIso: string = getTodaySaoPaulo()
): { data_inicio: string; data_fim: string; label: string } {
  const currentMonthKey = todayIso.slice(0, 7);

  if (filters.preset === "custom" && filters.inicio && filters.fim) {
    return {
      data_inicio: filters.inicio,
      data_fim: filters.fim,
      label: `${formatShortDatePt(filters.inicio)} – ${formatShortDatePt(filters.fim)}`,
    };
  }

  if (filters.preset === "30d") {
    return {
      data_inicio: addDaysIso(todayIso, -29),
      data_fim: todayIso,
      label: "Últimos 30 dias",
    };
  }

  if (filters.preset === "90d") {
    return {
      data_inicio: addDaysIso(todayIso, -89),
      data_fim: todayIso,
      label: "Últimos 90 dias",
    };
  }

  if (filters.preset === "6m") {
    const startMonth = shiftMonthKey(currentMonthKey, -5);
    return {
      data_inicio: `${startMonth}-01`,
      data_fim: todayIso,
      label: "Últimos 6 meses",
    };
  }

  if (filters.preset === "ano") {
    const year = todayIso.slice(0, 4);
    return {
      data_inicio: `${year}-01-01`,
      data_fim: todayIso,
      label: `Ano ${year}`,
    };
  }

  // "este-mes" or "mes"
  const targetMonth =
    filters.preset === "mes" && /^\d{4}-\d{2}$/.test(filters.mes)
      ? filters.mes
      : currentMonthKey;
  const [yStr, mStr] = targetMonth.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = lastDayOfMonth(y, m);
  return {
    data_inicio: `${targetMonth}-01`,
    data_fim: `${targetMonth}-${pad2(lastDay)}`,
    label: formatMonthTitle(targetMonth),
  };
}

export function parseCockpitFilters(
  sp: URLSearchParams,
  todayIso: string = getTodaySaoPaulo()
): CockpitFilters {
  const currentMonth = todayIso.slice(0, 7);
  const rawPreset = sp.get("periodo") as PeriodPreset | null;
  const validPresets: PeriodPreset[] = [
    "este-mes",
    "mes",
    "30d",
    "90d",
    "6m",
    "ano",
    "custom",
  ];
  const mesParam = sp.get("mes") || currentMonth;
  let preset: PeriodPreset =
    rawPreset && validPresets.includes(rawPreset) ? rawPreset : "este-mes";

  if (!rawPreset && sp.get("mes") && sp.get("mes") !== currentMonth) {
    preset = "mes";
  }

  const fluxoRaw = sp.get("fluxo");
  const freqRaw = sp.get("freq");

  return {
    preset,
    mes: /^\d{4}-\d{2}$/.test(mesParam) ? mesParam : currentMonth,
    inicio: sp.get("inicio") || "",
    fim: sp.get("fim") || "",
    dia: sp.get("dia") || "",
    categoria: sp.get("cat") || "",
    semCategoria: sp.get("sem_cat") === "1" || sp.get("sem_cat") === "true",
    fluxo:
      fluxoRaw === "ENTRADA" || fluxoRaw === "SAIDA" ? fluxoRaw : "",
    frequencia:
      freqRaw === "DIARIO" || freqRaw === "MENSAL" ? freqRaw : "",
    busca: sp.get("q") || "",
    page: Math.max(0, Number(sp.get("page") || "0") || 0),
  };
}

export function buildCockpitQuery(
  filters: CockpitFilters,
  todayIso: string = getTodaySaoPaulo()
): string {
  const currentMonth = todayIso.slice(0, 7);
  const sp = new URLSearchParams();

  if (filters.preset !== "este-mes") {
    sp.set("periodo", filters.preset);
  }
  if (filters.preset === "mes" && filters.mes && filters.mes !== currentMonth) {
    sp.set("mes", filters.mes);
  }
  if (filters.preset === "custom") {
    if (filters.inicio) sp.set("inicio", filters.inicio);
    if (filters.fim) sp.set("fim", filters.fim);
  }
  if (filters.dia) sp.set("dia", filters.dia);
  if (filters.categoria && !filters.semCategoria) sp.set("cat", filters.categoria);
  if (filters.semCategoria) sp.set("sem_cat", "1");
  if (filters.fluxo) sp.set("fluxo", filters.fluxo);
  if (filters.frequencia) sp.set("freq", filters.frequencia);
  if (filters.busca.trim()) sp.set("q", filters.busca.trim());
  if (filters.page > 0) sp.set("page", String(filters.page));

  return sp.toString();
}

export interface DayTransactionGroup {
  dateIso: string; // "YYYY-MM-DD"
  heading: string;
  subtotalCentavos: number;
  items: LancamentoResponse[];
}

export function groupTransactionsByDay(
  items: LancamentoResponse[],
  todayIso: string = getTodaySaoPaulo()
): DayTransactionGroup[] {
  const map = new Map<string, LancamentoResponse[]>();

  for (const item of items) {
    const dateKey = (item.data_lancamento || todayIso).slice(0, 10);
    const list = map.get(dateKey);
    if (list) {
      list.push(item);
    } else {
      map.set(dateKey, [item]);
    }
  }

  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dateIso, groupItems]) => {
      const subtotalCentavos = groupItems.reduce((acc, it) => {
        const signed =
          it.tipo_fluxo === "ENTRADA" ? it.valor_centavos : -it.valor_centavos;
        return acc + signed;
      }, 0);

      return {
        dateIso,
        heading: formatDayGroupHeading(dateIso, todayIso),
        subtotalCentavos,
        items: groupItems,
      };
    });
}

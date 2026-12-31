"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AnalisePeriodoResponse,
  DiaAnaliseProto,
} from "@/lib/grpc-types";
import { formatBRL, formatCompactBRL } from "@/lib/money";
import {
  formatMonthYearShortPt,
  formatShortDatePt,
} from "@/lib/period";

export type ChartViewMode = "evolucao" | "fluxo" | "mensal";

interface Props {
  analise: AnalisePeriodoResponse | null;
  activeDay: string;
  onSelectDay: (isoDate: string) => void;
}

interface DailyPoint {
  data: string;
  dayLabel: string;
  saldo: number;
  entradas: number;
  saidas: number;
  fluxoLiquido: number;
  cotaInicial?: number;
  gastoDiario: number;
  estourouCota: boolean;
}

export function MainAnalyticsChart({
  analise,
  activeDay,
  onSelectDay,
}: Props) {
  const [view, setView] = useState<ChartViewMode>("evolucao");

  const dias: DiaAnaliseProto[] = analise?.dias ?? [];
  const dailyData: DailyPoint[] = dias.map((d) => ({
    data: d.data,
    dayLabel: d.data.slice(8, 10),
    saldo: d.saldo_total_fechamento_centavos ?? 0,
    entradas: d.entradas_centavos ?? 0,
    saidas: d.saidas_centavos ?? 0,
    fluxoLiquido: d.fluxo_liquido_centavos ?? 0,
    cotaInicial: d.cota_inicial_centavos,
    gastoDiario: d.gasto_diario_centavos ?? 0,
    estourouCota: Boolean(d.estourou_cota),
  }));

  const monthlyRaw = analise?.resumo_mensal ?? [];
  const monthlyData = (
    monthlyRaw.length > 0
      ? monthlyRaw
      : analise
        ? [
            {
              mes: (analise.data_inicio || "2026-12").slice(0, 7),
              entradas_centavos: analise.total_entradas_centavos,
              saidas_centavos: analise.total_saidas_centavos,
              fluxo_liquido_centavos: analise.fluxo_liquido_periodo_centavos,
            },
          ]
        : []
  ).map((m) => ({
    mes: m.mes,
    mesLabel: formatMonthYearShortPt(m.mes),
    entradas: m.entradas_centavos ?? 0,
    saidas: m.saidas_centavos ?? 0,
    liquido: m.fluxo_liquido_centavos ?? 0,
  }));

  const overQuotaDays = dailyData.filter((d) => d.estourouCota);

  function handleChartClick(state: unknown) {
    if (view === "mensal") return;
    const s = state as {
      activePayload?: Array<{ payload?: DailyPoint }>;
    } | null;
    const clickedIso = s?.activePayload?.[0]?.payload?.data;
    if (clickedIso) {
      onSelectDay(activeDay === clickedIso ? "" : clickedIso);
    }
  }

  return (
    <section className="flex flex-col justify-between rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
            {view === "evolucao"
              ? "Evolução do saldo"
              : view === "fluxo"
                ? "Entradas e saídas diárias"
                : "Comparativo mensal"}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">
            {view === "evolucao"
              ? "Saldo consolidado de fechamento diário em R$"
              : view === "fluxo"
                ? "Comparação diária de entradas e saídas (destaque nos dias acima da cota)"
                : "Evolução mês a mês de entradas, saídas e resultado líquido"}
          </p>
        </div>

        {/* View Switcher */}
        <div
          role="tablist"
          aria-label="Modo de visualização do gráfico"
          className="inline-flex rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
        >
          {(
            [
              ["evolucao", "Evolução"],
              ["fluxo", "Fluxo diário"],
              ["mensal", "Comparativo mensal"],
            ] as const
          ).map(([key, label]) => {
            const active = view === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setView(key)}
                className={`h-7 rounded-[4px] px-2.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-2xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="mt-4 h-[252px] w-full">
        {dailyData.length === 0 && view !== "mensal" ? (
          <div className="flex h-full items-center justify-center rounded-[8px] border border-dashed border-[var(--border-subtle)] text-xs text-[var(--text-tertiary)]">
            Nenhuma movimentação registrada neste período.
          </div>
        ) : view === "evolucao" ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={dailyData}
              onClick={handleChartClick}
              margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
              className="cursor-pointer"
            >
              <defs>
                <linearGradient id="sorgSaldoFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--accent-primary)"
                    stopOpacity={0.24}
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--accent-primary)"
                    stopOpacity={0.01}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="var(--chart-grid)"
                strokeDasharray="0"
              />
              <XAxis
                dataKey="dayLabel"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
                minTickGap={14}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={58}
                tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
                tickFormatter={(v: number) => formatCompactBRL(v)}
              />
              <Tooltip
                cursor={{
                  stroke: "var(--border-strong)",
                  strokeWidth: 1,
                }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0].payload as DailyPoint;
                  return (
                    <div className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 text-xs shadow-xl tabular-nums">
                      <div className="flex items-center justify-between gap-4 font-semibold text-[var(--text-primary)]">
                        <span>{formatShortDatePt(pt.data)}</span>
                        {pt.estourouCota && (
                          <span className="rounded-[4px] bg-[var(--fin-warning-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--fin-warning)]">
                            Acima da cota
                          </span>
                        )}
                      </div>
                      <div className="mt-2 space-y-1 text-[var(--text-secondary)]">
                        <div className="flex justify-between gap-5">
                          <span>Saldo fechamento</span>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {formatBRL(pt.saldo)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-5">
                          <span>Entradas</span>
                          <span className="text-[var(--fin-positive)]">
                            {formatBRL(pt.entradas)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-5">
                          <span>Saídas</span>
                          <span className="text-[var(--fin-negative)]">
                            {pt.saidas > 0
                              ? `-${formatBRL(pt.saidas)}`
                              : formatBRL(0)}
                          </span>
                        </div>
                        {pt.cotaInicial !== undefined && (
                          <div className="flex justify-between gap-5 border-t border-[var(--border-subtle)] pt-1 text-[11px] text-[var(--text-tertiary)]">
                            <span>Cota / Gasto diário</span>
                            <span>
                              {formatBRL(pt.cotaInicial)} /{" "}
                              {formatBRL(pt.gastoDiario)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="saldo"
                stroke="var(--accent-primary)"
                strokeWidth={2}
                fill="url(#sorgSaldoFill)"
                activeDot={{
                  r: 5,
                  fill: "var(--accent-primary)",
                  stroke: "var(--bg-surface)",
                  strokeWidth: 2,
                }}
                dot={(dotProps: unknown) => {
                  const p = dotProps as {
                    cx?: number;
                    cy?: number;
                    payload?: DailyPoint;
                  };
                  if (!p.cx || !p.cy || !p.payload) return <g key="empty" />;
                  const isSelected = activeDay === p.payload.data;
                  if (!p.payload.estourouCota && !isSelected) {
                    return <g key={p.payload.data} />;
                  }
                  return (
                    <circle
                      key={p.payload.data}
                      cx={p.cx}
                      cy={p.cy}
                      r={isSelected ? 5 : 3.5}
                      fill={
                        isSelected
                          ? "var(--accent-primary)"
                          : "var(--fin-warning)"
                      }
                      stroke="var(--bg-surface)"
                      strokeWidth={1.5}
                    />
                  );
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : view === "fluxo" ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={dailyData}
              onClick={handleChartClick}
              margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
              className="cursor-pointer"
            >
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis
                dataKey="dayLabel"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
                minTickGap={14}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={58}
                tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
                tickFormatter={(v: number) => formatCompactBRL(v)}
              />
              <Tooltip
                cursor={{ fill: "var(--bg-elevated)", opacity: 0.5 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0].payload as DailyPoint;
                  return (
                    <div className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 text-xs shadow-xl tabular-nums">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {formatShortDatePt(pt.data)}
                      </p>
                      <div className="mt-1.5 space-y-1 text-[var(--text-secondary)]">
                        <div className="flex justify-between gap-5">
                          <span>Entradas</span>
                          <span className="font-medium text-[var(--fin-positive)]">
                            +{formatBRL(pt.entradas)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-5">
                          <span>Saídas</span>
                          <span className="font-medium text-[var(--fin-negative)]">
                            -{formatBRL(pt.saidas)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-5 border-t border-[var(--border-subtle)] pt-1">
                          <span>Fluxo líquido</span>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {formatBRL(pt.fluxoLiquido, { signed: true })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="entradas"
                fill="var(--fin-positive)"
                radius={[3, 3, 0, 0]}
                maxBarSize={14}
              />
              <Bar dataKey="saidas" radius={[3, 3, 0, 0]} maxBarSize={14}>
                {dailyData.map((entry) => (
                  <Cell
                    key={entry.data}
                    fill={
                      entry.estourouCota
                        ? "var(--fin-negative)"
                        : "var(--text-tertiary)"
                    }
                    fillOpacity={
                      activeDay && activeDay !== entry.data ? 0.35 : 0.9
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={monthlyData}
              margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis
                dataKey="mesLabel"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={58}
                tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
                tickFormatter={(v: number) => formatCompactBRL(v)}
              />
              <Tooltip
                cursor={{ fill: "var(--bg-elevated)", opacity: 0.5 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0].payload as (typeof monthlyData)[number];
                  return (
                    <div className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 text-xs shadow-xl tabular-nums">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {pt.mesLabel}
                      </p>
                      <div className="mt-1.5 space-y-1 text-[var(--text-secondary)]">
                        <div className="flex justify-between gap-5">
                          <span>Entradas</span>
                          <span className="text-[var(--fin-positive)]">
                            {formatBRL(pt.entradas)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-5">
                          <span>Saídas</span>
                          <span className="text-[var(--fin-negative)]">
                            {formatBRL(pt.saidas)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-5 border-t border-[var(--border-subtle)] pt-1">
                          <span>Resultado</span>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {formatBRL(pt.liquido, { signed: true })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="entradas"
                fill="var(--fin-positive)"
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
              />
              <Bar
                dataKey="saidas"
                fill="var(--chart-other)"
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
              />
              <Line
                type="monotone"
                dataKey="liquido"
                stroke="var(--accent-primary)"
                strokeWidth={2}
                dot={{ r: 3.5, fill: "var(--accent-primary)" }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Footer Legend & Cross-filter Hint */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5 text-[11px] text-[var(--text-tertiary)]">
        <div className="flex flex-wrap items-center gap-3.5">
          {view === "evolucao" ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3 rounded-full bg-[var(--accent-primary)]" />
                Saldo realizado
              </span>
              {overQuotaDays.length > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--fin-warning)]" />
                  Dia acima da cota ({overQuotaDays.length})
                </span>
              )}
            </>
          ) : view === "fluxo" ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[2px] bg-[var(--fin-positive)]" />
                Entradas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[2px] bg-[var(--text-tertiary)]" />
                Saídas regulares
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[2px] bg-[var(--fin-negative)]" />
                Acima da cota
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[2px] bg-[var(--fin-positive)]" />
                Entradas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[2px] bg-[var(--chart-other)]" />
                Saídas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3 bg-[var(--accent-primary)]" />
                Resultado líquido
              </span>
            </>
          )}
        </div>

        {view !== "mensal" && (
          <span>
            {activeDay
              ? `Filtrando dia ${formatShortDatePt(activeDay)} (clique para limpar)`
              : "Clique em um dia para filtrar o extrato"}
          </span>
        )}
      </div>
    </section>
  );
}

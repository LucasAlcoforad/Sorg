"use client";

import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import {
  AnalisePeriodoResponse,
  FonteCategoriaProto,
} from "@/lib/grpc-types";
import { formatBRL } from "@/lib/money";

interface Props {
  analise: AnalisePeriodoResponse | null;
  activeCategory: string;
  semCategoriaActive: boolean;
  onSelectCategory: (category: string) => void;
  onToggleSemCategoria: () => void;
}

interface DonutSlice {
  name: string;
  rawCategory: string;
  value: number;
  count: number;
  percentLabel: string;
  colorVar: string;
  isUncategorized: boolean;
  isOtherGroup: boolean;
}

const SERIES_VARS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

function buildSlices(items: FonteCategoriaProto[]): DonutSlice[] {
  const sorted = [...items]
    .filter((i) => (i.total_centavos || 0) > 0)
    .sort((a, b) => b.total_centavos - a.total_centavos);

  const totalSum = sorted.reduce((acc, i) => acc + i.total_centavos, 0) || 1;

  // Separate uncategorized so it always receives the dedicated amber hint if present
  const uncatIdx = sorted.findIndex(
    (i) =>
      !i.categoria ||
      i.categoria.trim().toLowerCase() === "sem categoria"
  );
  const uncatItem = uncatIdx >= 0 ? sorted[uncatIdx] : null;
  const named = sorted.filter((_, idx) => idx !== uncatIdx);

  const topNamed = named.slice(0, 5);
  const restNamed = named.slice(5);

  const slices: DonutSlice[] = topNamed.map((item, idx) => ({
    name: item.categoria || "Categoria",
    rawCategory: item.categoria || "",
    value: item.total_centavos,
    count: item.quantidade,
    percentLabel:
      item.percentual ||
      `${((item.total_centavos / totalSum) * 100).toFixed(1).replace(".", ",")}%`,
    colorVar: SERIES_VARS[idx % SERIES_VARS.length],
    isUncategorized: false,
    isOtherGroup: false,
  }));

  if (uncatItem) {
    slices.push({
      name: "Sem categoria",
      rawCategory: "Sem categoria",
      value: uncatItem.total_centavos,
      count: uncatItem.quantidade,
      percentLabel:
        uncatItem.percentual ||
        `${((uncatItem.total_centavos / totalSum) * 100).toFixed(1).replace(".", ",")}%`,
      colorVar: "var(--chart-uncat)",
      isUncategorized: true,
      isOtherGroup: false,
    });
  }

  if (restNamed.length > 0) {
    const restTotal = restNamed.reduce((acc, i) => acc + i.total_centavos, 0);
    const restCount = restNamed.reduce((acc, i) => acc + i.quantidade, 0);
    slices.push({
      name: "Outras",
      rawCategory: "",
      value: restTotal,
      count: restCount,
      percentLabel: `${((restTotal / totalSum) * 100).toFixed(1).replace(".", ",")}%`,
      colorVar: "var(--chart-other)",
      isUncategorized: false,
      isOtherGroup: true,
    });
  }

  return slices;
}

export function CategoryDonutPanel({
  analise,
  activeCategory,
  semCategoriaActive,
  onSelectCategory,
  onToggleSemCategoria,
}: Props) {
  const [mode, setMode] = useState<"SAIDA" | "ENTRADA">("SAIDA");
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  const rawItems =
    mode === "SAIDA"
      ? (analise?.fontes_saida ?? [])
      : (analise?.fontes_entrada ?? []);

  const slices = buildSlices(rawItems);
  const totalPeriod =
    mode === "SAIDA"
      ? (analise?.total_saidas_centavos ?? 0)
      : (analise?.total_entradas_centavos ?? 0);

  const fixedValue =
    mode === "SAIDA"
      ? (analise?.saidas_mensais_centavos ?? 0)
      : (analise?.entradas_mensais_centavos ?? 0);
  const variableValue =
    mode === "SAIDA"
      ? (analise?.saidas_diarias_centavos ?? 0)
      : (analise?.entradas_diarias_centavos ?? 0);
  const structureSum = Math.max(1, fixedValue + variableValue);
  const fixedPct = Math.round((fixedValue / structureSum) * 100);
  const variablePct = Math.max(0, 100 - fixedPct);

  function isSliceActive(slice: DonutSlice): boolean {
    if (slice.isUncategorized) return semCategoriaActive;
    if (slice.isOtherGroup || !slice.rawCategory) return false;
    return activeCategory.toLowerCase() === slice.rawCategory.toLowerCase();
  }

  function handleSliceActivate(slice: DonutSlice) {
    if (slice.isOtherGroup) return;
    if (slice.isUncategorized) {
      onToggleSemCategoria();
      return;
    }
    const already =
      activeCategory.toLowerCase() === slice.rawCategory.toLowerCase();
    onSelectCategory(already ? "" : slice.rawCategory);
  }

  const hasAnyFilter = Boolean(activeCategory) || semCategoriaActive;

  const focusedSlice =
    slices.find((s) => s.name === hoveredName) ??
    slices.find((s) => isSliceActive(s)) ??
    null;

  return (
    <section className="flex flex-col justify-between rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
            Distribuição
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">
            Por categoria no período
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Tipo de distribuição"
          className="inline-flex rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
        >
          {(
            [
              ["SAIDA", "Saídas"],
              ["ENTRADA", "Entradas"],
            ] as const
          ).map(([key, label]) => {
            const active = mode === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(key)}
                className={`h-7 rounded-[4px] px-2.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Copilot-Money-style Donut + Clickable Sorted Legend */}
      {slices.length === 0 ? (
        <div className="my-6 flex h-48 items-center justify-center rounded-[8px] border border-dashed border-[var(--border-subtle)] text-xs text-[var(--text-tertiary)]">
          Nenhuma categoria de {mode === "SAIDA" ? "saída" : "entrada"} no
          período.
        </div>
      ) : (
        <div className="mt-4 grid items-center gap-4 sm:grid-cols-12">
          {/* Ring Chart with Dynamic Center Readout */}
          <div className="relative mx-auto h-[196px] w-[196px] sm:col-span-5">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={86}
                  paddingAngle={slices.length > 1 ? 2.5 : 0}
                  stroke="none"
                  onMouseEnter={(_, idx) =>
                    setHoveredName(slices[idx]?.name ?? null)
                  }
                  onMouseLeave={() => setHoveredName(null)}
                  onClick={(_, idx) => {
                    const s = slices[idx];
                    if (s) handleSliceActivate(s);
                  }}
                  className="cursor-pointer outline-none"
                >
                  {slices.map((s) => {
                    const selected = isSliceActive(s);
                    const dimmed = hasAnyFilter && !selected;
                    return (
                      <Cell
                        key={s.name}
                        fill={s.colorVar}
                        fillOpacity={dimmed ? 0.28 : 1}
                      />
                    );
                  })}
                </Pie>
              </PieChart>
            </ResponsiveContainer>

            {/* Center Dynamic Readout */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
              <span className="max-w-[108px] truncate text-[11px] text-[var(--text-tertiary)]">
                {focusedSlice
                  ? focusedSlice.name
                  : mode === "SAIDA"
                    ? "Total de saídas"
                    : "Total de entradas"}
              </span>
              <span className="mt-0.5 text-lg font-semibold tracking-[-0.02em] text-[var(--text-primary)] tabular-nums">
                {formatBRL(focusedSlice ? focusedSlice.value : totalPeriod)}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                {focusedSlice
                  ? `${focusedSlice.percentLabel} · ${focusedSlice.count} lanç.`
                  : `${rawItems.length} ${rawItems.length === 1 ? "categoria" : "categorias"}`}
              </span>
            </div>
          </div>

          {/* Clickable Sorted Legend */}
          <div className="space-y-1 sm:col-span-7">
            {slices.map((s) => {
              const selected = isSliceActive(s);
              return (
                <button
                  key={s.name}
                  type="button"
                  disabled={s.isOtherGroup}
                  onMouseEnter={() => setHoveredName(s.name)}
                  onMouseLeave={() => setHoveredName(null)}
                  onClick={() => handleSliceActivate(s)}
                  className={`flex w-full items-center justify-between gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-xs transition-colors ${
                    selected
                      ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : s.isOtherGroup
                        ? "cursor-default text-[var(--text-secondary)]"
                        : "hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: s.colorVar }}
                    />
                    <span
                      className={`truncate font-medium ${
                        s.isUncategorized && !selected
                          ? "text-[var(--fin-warning)]"
                          : selected
                            ? "text-[var(--accent-text)]"
                            : "text-[var(--text-primary)]"
                      }`}
                    >
                      {s.name}
                    </span>
                  </span>

                  <span className="flex shrink-0 items-center gap-3 tabular-nums">
                    <span className="text-[11px] text-[var(--text-tertiary)]">
                      {s.percentLabel}
                    </span>
                    <span className="w-[84px] text-right font-semibold text-[var(--text-primary)]">
                      {formatBRL(s.value)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Fixed/Monthly vs Variable/Daily Proportional Bar */}
      <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
          <span>
            <span className="text-[var(--text-secondary)]">Fixo e mensal </span>
            <strong className="font-semibold text-[var(--text-primary)]">
              {formatBRL(fixedValue)} ({fixedPct}%)
            </strong>
          </span>
          <span>
            <span className="text-[var(--text-secondary)]">
              Variável e diário{" "}
            </span>
            <strong className="font-semibold text-[var(--text-primary)]">
              {formatBRL(variableValue)} ({variablePct}%)
            </strong>
          </span>
        </div>

        <div
          aria-hidden="true"
          className="mt-2 flex h-1.5 w-full gap-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]"
        >
          <div
            className="h-full rounded-full bg-[var(--chart-1)]"
            style={{ width: `${fixedPct}%` }}
          />
          <div
            className="h-full rounded-full bg-[var(--chart-2)]"
            style={{ width: `${variablePct}%` }}
          />
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--text-tertiary)]">
          <span>Recorrências e lançamentos mensais</span>
          <span>Consumo controlado pela cota</span>
        </div>
      </div>
    </section>
  );
}

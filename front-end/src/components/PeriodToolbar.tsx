"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  CockpitFilters,
  formatMonthTitle,
  formatShortDatePt,
  getTodaySaoPaulo,
  PeriodPreset,
  shiftMonthKey,
} from "@/lib/period";

interface Props {
  filters: CockpitFilters;
  rangeLabel: string;
  dataReferencia?: string;
  onUpdate: (patch: Partial<CockpitFilters>) => void;
}

const PRESETS: { key: PeriodPreset; label: string }[] = [
  { key: "este-mes", label: "Este mês" },
  { key: "30d", label: "30d" },
  { key: "90d", label: "90d" },
  { key: "6m", label: "6m" },
  { key: "ano", label: "Ano" },
  { key: "custom", label: "Custom" },
];

export function PeriodToolbar({
  filters,
  rangeLabel,
  dataReferencia,
  onUpdate,
}: Props) {
  const todayIso = getTodaySaoPaulo();
  const currentMonthKey = todayIso.slice(0, 7);
  const activeMonthKey =
    filters.preset === "mes" ? filters.mes : currentMonthKey;

  const isMonthMode =
    filters.preset === "este-mes" || filters.preset === "mes";

  const title = isMonthMode ? formatMonthTitle(activeMonthKey) : rangeLabel;

  function handleStepMonth(delta: number) {
    const nextMonth = shiftMonthKey(activeMonthKey, delta);
    if (nextMonth === currentMonthKey) {
      onUpdate({ preset: "este-mes", mes: currentMonthKey, dia: "", page: 0 });
    } else {
      onUpdate({ preset: "mes", mes: nextMonth, dia: "", page: 0 });
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleStepMonth(-1)}
              aria-label="Mês anterior"
              className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <h1 className="min-w-[168px] text-center font-serif-editorial text-2xl font-medium tracking-[-0.02em] text-[var(--text-primary)] sm:min-w-[190px] sm:text-[28px]">
              {title}
            </h1>

            <button
              type="button"
              onClick={() => handleStepMonth(1)}
              aria-label="Próximo mês"
              className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <span className="hidden text-xs text-[var(--text-tertiary)] sm:inline">
            {dataReferencia
              ? `Posição em ${formatShortDatePt(dataReferencia)}`
              : "America/Sao_Paulo"}
          </span>
        </div>

        {/* Ghost Presets Toolbar */}
        <div
          role="group"
          aria-label="Janelas de período"
          className="flex flex-wrap items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
        >
          {PRESETS.map((p) => {
            const active = filters.preset === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() =>
                  onUpdate({
                    preset: p.key,
                    ...(p.key === "este-mes" ? { mes: currentMonthKey } : {}),
                    dia: "",
                    page: 0,
                  })
                }
                className={`h-7 rounded-[4px] px-2.5 text-xs font-medium transition-colors ${
                  active
                    ? "border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {filters.preset === "custom" && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs">
          <span className="font-medium text-[var(--text-secondary)]">
            Intervalo personalizado:
          </span>
          <input
            type="date"
            aria-label="Data inicial"
            value={filters.inicio}
            onChange={(e) =>
              onUpdate({ inicio: e.target.value, dia: "", page: 0 })
            }
            className="h-8 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-2.5 text-xs text-[var(--text-primary)] tabular-nums"
          />
          <span className="text-[var(--text-tertiary)]">até</span>
          <input
            type="date"
            aria-label="Data final"
            value={filters.fim}
            onChange={(e) =>
              onUpdate({ fim: e.target.value, dia: "", page: 0 })
            }
            className="h-8 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-2.5 text-xs text-[var(--text-primary)] tabular-nums"
          />
        </div>
      )}
    </div>
  );
}

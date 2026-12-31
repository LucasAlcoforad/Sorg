"use client";

import {
  AnalisePeriodoResponse,
  ResumoDiarioResponse,
} from "@/lib/grpc-types";
import { formatBRL, getQuotaHealth } from "@/lib/money";

interface Props {
  resumo: ResumoDiarioResponse;
  analise: AnalisePeriodoResponse | null;
}

function buildSparklinePoints(values: number[], width = 200, height = 30): {
  line: string;
  area: string;
} {
  if (!values.length) {
    return {
      line: `0,${height - 4} ${width},${height - 4}`,
      area: `0,${height} 0,${height - 4} ${width},${height - 4} ${width},${height}`,
    };
  }
  if (values.length === 1) {
    const y = Math.round(height / 2);
    return {
      line: `0,${y} ${width},${y}`,
      area: `0,${height} 0,${y} ${width},${y} ${width},${height}`,
    };
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);

  const coords = values.map((v, i) => {
    const x = Math.round((i / (values.length - 1)) * width);
    const y = Math.round(height - 4 - ((v - min) / span) * (height - 8));
    return `${x},${y}`;
  });

  const line = coords.join(" ");
  const area = `0,${height} ${line} ${width},${height}`;
  return { line, area };
}

export function KpiStrip({ resumo, analise }: Props) {
  const quota = getQuotaHealth(
    resumo.cota_diaria_base_centavos,
    resumo.saldo_diario_restante_hoje_centavos,
    resumo.total_gasto_hoje_centavos
  );

  const saldoTotal = resumo.saldo_total_centavos || 0;
  const saldoLivre = resumo.saldo_livre_centavos || 0;
  const provisao = Math.abs(resumo.total_provisionado_saidas_centavos || 0);
  const projecao = resumo.saldo_projetado_fim_mes_centavos || 0;

  const baseSum = Math.max(1, Math.max(0, saldoLivre) + provisao);
  const livrePct = Math.min(
    100,
    Math.max(0, Math.round((Math.max(0, saldoLivre) / baseSum) * 100))
  );
  const provPct = Math.max(0, 100 - livrePct);

  const entradas = analise?.total_entradas_centavos ?? 0;
  const saidas = analise?.total_saidas_centavos ?? 0;
  const fluxoLiquido = analise?.fluxo_liquido_periodo_centavos ?? 0;
  const diasPrejuizo = analise?.total_dias_prejuizo ?? 0;

  const retentionPct =
    entradas > 0 ? Math.round((fluxoLiquido / entradas) * 1000) / 10 : 0;
  const saidasOverEntradasPct =
    entradas > 0 ? Math.round((saidas / entradas) * 100) : null;

  const dias = analise?.dias ?? [];
  const inSpark = buildSparklinePoints(
    dias.map((d) => d.entradas_centavos || 0)
  );
  const outSpark = buildSparklinePoints(
    dias.map((d) => d.saidas_centavos || 0)
  );

  const statusColor =
    quota.state === "red"
      ? "var(--fin-negative)"
      : quota.state === "amber"
        ? "var(--fin-warning)"
        : "var(--fin-positive)";
  const statusBg =
    quota.state === "red"
      ? "var(--fin-negative-soft)"
      : quota.state === "amber"
        ? "var(--fin-warning-soft)"
        : "var(--fin-positive-soft)";

  const hasDeficit =
    (resumo.deficit_mensal_centavos ?? 0) > 0 || projecao < 0;

  return (
    <section
      aria-label="Indicadores patrimoniais e fluxo do período"
      className="overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      <div className="grid divide-y divide-[var(--border-subtle)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Column 1 (Hero Patrimonial — ~39% / 5 cols) */}
        <div className="relative flex flex-col justify-between p-5 lg:col-span-5">
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[2px] bg-[var(--accent-primary)]"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Saldo livre
              </span>
              <span
                className="rounded-[4px] px-2 py-0.5 text-[11px] font-medium"
                style={{ color: statusColor, backgroundColor: statusBg }}
              >
                {quota.label}
              </span>
            </div>
            {hasDeficit && (
              <span className="rounded-[4px] bg-[var(--fin-negative-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--fin-negative)]">
                Déficit projetado
              </span>
            )}
          </div>

          <p className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] tabular-nums sm:text-[38px] sm:leading-[42px]">
            {formatBRL(saldoLivre)}
          </p>

          {/* Composition Bar: Livre + Provisão = Saldo Total */}
          <div
            aria-hidden="true"
            className="mt-3.5 flex h-1.5 w-full gap-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]"
          >
            <div
              className="h-full rounded-full bg-[var(--accent-primary)]"
              style={{ width: `${Math.max(4, livrePct)}%` }}
            />
            {provPct > 0 && (
              <div
                className="h-full rounded-full bg-[var(--fin-warning)]"
                style={{ width: `${provPct}%` }}
              />
            )}
          </div>

          {/* Mobile Quota Pill inside Hero (Board 05) */}
          <div className="mt-3 flex items-center justify-between rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs sm:hidden">
            <span className="flex items-center gap-2 text-[var(--text-secondary)]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: statusColor }}
              />
              <span>
                Cota hoje:{" "}
                <strong className="font-semibold text-[var(--text-primary)] tabular-nums">
                  {formatBRL(resumo.saldo_diario_restante_hoje_centavos)}{" "}
                  restante
                </strong>
              </span>
            </span>
            <span className="text-[11px] text-[var(--text-tertiary)] tabular-nums">
              de {formatBRL(resumo.cota_diaria_base_centavos)}
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-3 gap-2 text-xs tabular-nums">
            <div>
              <span className="block text-[11px] text-[var(--text-tertiary)]">
                Saldo total
              </span>
              <span className="font-semibold text-[var(--text-primary)]">
                {formatBRL(saldoTotal)}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--text-tertiary)]">
                Provisão pendente
              </span>
              <span className="font-semibold text-[var(--fin-warning)]">
                {provisao > 0 ? `-${formatBRL(provisao)}` : formatBRL(0)}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--text-tertiary)]">
                Projeção fim do mês
              </span>
              <span
                className={`font-semibold ${
                  projecao >= 0
                    ? "text-[var(--fin-positive)]"
                    : "text-[var(--fin-negative)]"
                }`}
              >
                {formatBRL(projecao)}
              </span>
            </div>
          </div>
        </div>

        {/* Columns 2, 3, 4: Fluxo do Período (~61% / 7 cols) */}
        <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:col-span-7">
          {/* Entradas */}
          <div className="flex flex-col justify-between p-5">
            <div>
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Entradas
              </span>
              <p className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] tabular-nums">
                {formatBRL(entradas)}
              </p>
            </div>

            <svg
              viewBox="0 0 200 32"
              className="mt-3 h-8 w-full overflow-visible"
              aria-hidden="true"
            >
              <polygon
                points={inSpark.area}
                fill="var(--fin-positive)"
                fillOpacity="0.14"
              />
              <polyline
                fill="none"
                stroke="var(--fin-positive)"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={inSpark.line}
              />
            </svg>

            <p className="mt-2 text-xs text-[var(--text-secondary)] tabular-nums">
              {resumo.receitas_previstas_mes_centavos > 0
                ? `Previsto restante: ${formatBRL(resumo.receitas_previstas_mes_centavos)}`
                : `Variáveis no período: ${formatBRL(analise?.entradas_diarias_centavos ?? 0)}`}
            </p>
          </div>

          {/* Saídas */}
          <div className="flex flex-col justify-between p-5">
            <div>
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Saídas
              </span>
              <p className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] tabular-nums">
                {formatBRL(saidas)}
              </p>
            </div>

            <svg
              viewBox="0 0 200 32"
              className="mt-3 h-8 w-full overflow-visible"
              aria-hidden="true"
            >
              <polygon
                points={outSpark.area}
                fill="var(--accent-primary)"
                fillOpacity="0.14"
              />
              <polyline
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={outSpark.line}
              />
            </svg>

            <p className="mt-2 text-xs text-[var(--text-secondary)] tabular-nums">
              {saidasOverEntradasPct !== null
                ? `${saidasOverEntradasPct}% das entradas do período`
                : `Variáveis: ${formatBRL(analise?.saidas_diarias_centavos ?? 0)}`}
            </p>
          </div>

          {/* Resultado Líquido */}
          <div className="flex flex-col justify-between p-5">
            <div>
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Resultado líquido
              </span>
              <p
                className={`mt-1.5 text-2xl font-semibold tracking-[-0.025em] tabular-nums ${
                  fluxoLiquido >= 0
                    ? "text-[var(--fin-positive)]"
                    : "text-[var(--fin-negative)]"
                }`}
              >
                {formatBRL(fluxoLiquido, { signed: true })}
              </p>
            </div>

            <div className="mt-3">
              <div className="flex items-center justify-between text-[11px] tabular-nums">
                <span className="text-[var(--text-tertiary)]">
                  Taxa de retenção
                </span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {retentionPct.toLocaleString("pt-BR", {
                    maximumFractionDigits: 1,
                  })}
                  %
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(100, Math.max(0, retentionPct))}%`,
                    backgroundColor:
                      fluxoLiquido >= 0
                        ? "var(--fin-positive)"
                        : "var(--fin-negative)",
                  }}
                />
              </div>
            </div>

            <p className="mt-2 text-xs text-[var(--text-tertiary)] tabular-nums">
              {diasPrejuizo > 0
                ? `${diasPrejuizo} ${diasPrejuizo === 1 ? "dia acima" : "dias acima"} da cota diária`
                : "Nenhum dia acima da cota"}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

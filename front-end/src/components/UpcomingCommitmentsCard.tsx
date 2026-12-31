"use client";

import Link from "next/link";
import {
  CompromissoResponse,
  ResumoDiarioResponse,
} from "@/lib/grpc-types";
import { formatBRL } from "@/lib/money";
import { formatMonthYearShortPt, getTodaySaoPaulo } from "@/lib/period";

interface Props {
  compromissos: CompromissoResponse[];
  resumo: ResumoDiarioResponse | null;
}

export function UpcomingCommitmentsCard({ compromissos, resumo }: Props) {
  const currentMonthBadge = formatMonthYearShortPt(
    (resumo?.data_referencia || getTodaySaoPaulo()).slice(0, 7)
  );

  const pendingOutflows = compromissos
    .filter(
      (c) => c.ativo && !c.liquidado_no_mes_atual && c.tipo_fluxo === "SAIDA"
    )
    .sort((a, b) => (a.dia_vencimento ?? 1) - (b.dia_vencimento ?? 1));

  const pendingInflows = compromissos
    .filter(
      (c) => c.ativo && !c.liquidado_no_mes_atual && c.tipo_fluxo === "ENTRADA"
    )
    .sort((a, b) => (a.dia_vencimento ?? 1) - (b.dia_vencimento ?? 1));

  const displayedOutflows = pendingOutflows.slice(0, 5);
  const restOutflows = pendingOutflows.slice(5);
  const restOutflowsSum = restOutflows.reduce(
    (acc, c) => acc + c.valor_centavos,
    0
  );

  const totalProvisioned = Math.abs(
    resumo?.total_provisionado_saidas_centavos ??
      pendingOutflows.reduce((acc, c) => acc + c.valor_centavos, 0)
  );

  return (
    <section
      aria-label="Próximos vencimentos do mês"
      className="flex flex-col justify-between rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              Próximos vencimentos
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">
              Compromissos pendentes que compõem a provisão do saldo livre
            </p>
          </div>
          <span className="shrink-0 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            {currentMonthBadge}
          </span>
        </div>

        {pendingOutflows.length === 0 && pendingInflows.length === 0 ? (
          <div className="mt-6 rounded-[8px] border border-dashed border-[var(--border-subtle)] px-4 py-8 text-center text-xs text-[var(--text-tertiary)]">
            Nenhum compromisso pendente para o restante deste mês.
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[var(--border-subtle)]">
            {displayedOutflows.map((c) => {
              const isParcelado =
                c.tipo_recorrencia === "PARCELADO" &&
                Boolean(c.parcelas_totais);
              const pct =
                isParcelado && c.parcela_atual && c.parcelas_totais
                  ? Math.min(
                      100,
                      Math.round((c.parcela_atual / c.parcelas_totais) * 100)
                    )
                  : null;

              return (
                <div key={c.id} className="py-3 first:pt-1">
                  <div className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 h-8 w-[3px] shrink-0 rounded-full"
                      style={{
                        backgroundColor: isParcelado
                          ? "var(--accent-primary)"
                          : "var(--fin-warning)",
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                          {c.descricao}
                        </p>
                        <span className="shrink-0 text-[13px] font-semibold text-[var(--text-primary)] tabular-nums">
                          {formatBRL(c.valor_centavos)}
                        </span>
                      </div>

                      <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-[var(--text-tertiary)] tabular-nums">
                        <span>
                          {isParcelado
                            ? `Parcelado ${c.parcela_atual ?? 1}/${c.parcelas_totais}`
                            : "Fixo"}{" "}
                          · dia {c.dia_vencimento ?? 1}
                        </span>
                        {isParcelado &&
                          c.valor_total_restante_centavos !== undefined && (
                            <span>
                              Restam{" "}
                              {formatBRL(c.valor_total_restante_centavos)}
                            </span>
                          )}
                      </div>

                      {pct !== null && (
                        <div className="mt-1.5 h-1 w-32 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                          <div
                            className="h-full rounded-full bg-[var(--accent-primary)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {restOutflows.length > 0 && (
              <div className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <p className="font-medium text-[var(--text-secondary)]">
                    Outros provisionados ({restOutflows.length})
                  </p>
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    Demais recorrências do mês
                  </p>
                </div>
                <span className="font-semibold text-[var(--text-secondary)] tabular-nums">
                  {formatBRL(restOutflowsSum)}
                </span>
              </div>
            )}

            {pendingInflows.slice(0, 2).map((c) => (
              <div key={c.id} className="py-2.5">
                <div className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 h-7 w-[3px] shrink-0 rounded-full bg-[var(--fin-positive)]"
                  />
                  <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                        {c.descricao}
                      </p>
                      <p className="text-[11px] text-[var(--text-tertiary)]">
                        Entrada prevista · dia {c.dia_vencimento ?? 1}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-[var(--fin-positive)] tabular-nums">
                      +{formatBRL(c.valor_centavos)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 space-y-2.5 pt-2">
        <div className="flex items-center justify-between rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs tabular-nums">
          <span className="font-medium text-[var(--text-secondary)]">
            Total provisionado
          </span>
          <span className="text-sm font-semibold text-[var(--fin-warning)]">
            {totalProvisioned > 0
              ? `-${formatBRL(totalProvisioned)}`
              : formatBRL(0)}
          </span>
        </div>

        <Link
          href="/compromissos"
          className="flex h-9 w-full items-center justify-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
        >
          Gerenciar compromissos
        </Link>
      </div>
    </section>
  );
}

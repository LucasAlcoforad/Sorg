"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ApiErrorBanner } from "@/components/ApiErrorBanner";
import { CompromissoDrawer } from "@/components/CompromissoDrawer";
import { LancamentoDrawer } from "@/components/LancamentoDrawer";
import {
  CompromissoResponse,
  ResumoDiarioResponse,
} from "@/lib/grpc-types";
import { formatBRL } from "@/lib/money";
import { formatMonthTitle, getTodaySaoPaulo } from "@/lib/period";

type FilterTab =
  | "todos"
  | "pendentes"
  | "liquidados"
  | "parcelados"
  | "entradas"
  | "inativos";

export default function CompromissosPage() {
  const router = useRouter();
  const [session, setSession] = useState<{
    nome: string;
    username?: string;
  } | null>(null);
  const [resumo, setResumo] = useState<ResumoDiarioResponse | null>(null);
  const [allItems, setAllItems] = useState<CompromissoResponse[]>([]);
  const [tab, setTab] = useState<FilterTab>("todos");
  const [busca, setBusca] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CompromissoResponse | null>(
    null
  );
  const [quickLaunchOpen, setQuickLaunchOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sessRes, resResumo, compRes] = await Promise.all([
        fetch("/api/auth/session"),
        fetch("/api/resumo"),
        fetch("/api/compromissos?incluir_inativos=true"),
      ]);

      if (sessRes.status === 401 || compRes.status === 401) {
        router.replace("/login");
        return;
      }
      const sessData = await sessRes.json();
      if (compRes.status === 404 || resResumo.status === 404) {
        if (sessData?.selfRegistrationEnabled) {
          router.replace("/onboarding");
        } else {
          await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
          router.replace("/acesso-restrito");
        }
        return;
      }
      if (!compRes.ok) {
        const b = await compRes.json().catch(() => ({}));
        throw new Error(b.error || "Erro ao carregar compromissos");
      }

      setSession(sessData.session);
      if (resResumo.ok) setResumo(await resResumo.json());
      const d = await compRes.json();
      setAllItems(d.compromissos || []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleDeactivate(id: number) {
    if (
      !confirm(
        "Desativar este compromisso? Os lançamentos já liquidados permanecem intactos no extrato."
      )
    ) {
      return;
    }
    const res = await fetch(`/api/compromissos/${id}`, { method: "DELETE" });
    if (res.ok) loadData();
  }

  const activeItems = useMemo(
    () =>
      [...allItems]
        .filter((i) => i.ativo)
        .sort((a, b) => (a.dia_vencimento ?? 1) - (b.dia_vencimento ?? 1)),
    [allItems]
  );

  const inactiveItems = useMemo(
    () => allItems.filter((i) => !i.ativo),
    [allItems]
  );

  // Continuous Summary Metrics (Board 04)
  const activeOutflows = activeItems.filter((i) => i.tipo_fluxo === "SAIDA");
  const totalOutflowsMonth = activeOutflows.reduce(
    (acc, i) => acc + i.valor_centavos,
    0
  );
  const pendingOutflows = activeOutflows.filter(
    (i) => !i.liquidado_no_mes_atual
  );
  const totalPendingOutflows = pendingOutflows.reduce(
    (acc, i) => acc + i.valor_centavos,
    0
  );
  const expectedInflows = activeItems.filter(
    (i) => i.tipo_fluxo === "ENTRADA" && !i.liquidado_no_mes_atual
  );
  const totalExpectedInflows = expectedInflows.reduce(
    (acc, i) => acc + i.valor_centavos,
    0
  );
  const activeInstallments = activeOutflows.filter(
    (i) => i.tipo_recorrencia === "PARCELADO"
  );
  const totalRemainingInstallmentDebt = activeInstallments.reduce(
    (acc, i) =>
      acc +
      (i.valor_total_restante_centavos ??
        i.valor_centavos * (i.parcelas_restantes ?? 0)),
    0
  );

  // Tab Counts
  const counts = {
    todos: activeItems.length,
    pendentes: activeItems.filter((i) => !i.liquidado_no_mes_atual).length,
    liquidados: activeItems.filter((i) => i.liquidado_no_mes_atual).length,
    parcelados: activeItems.filter((i) => i.tipo_recorrencia === "PARCELADO")
      .length,
    entradas: activeItems.filter((i) => i.tipo_fluxo === "ENTRADA").length,
    inativos: inactiveItems.length,
  };

  const filteredRows = useMemo(() => {
    let base = tab === "inativos" ? inactiveItems : activeItems;
    if (tab === "pendentes") {
      base = base.filter((i) => !i.liquidado_no_mes_atual);
    } else if (tab === "liquidados") {
      base = base.filter((i) => i.liquidado_no_mes_atual);
    } else if (tab === "parcelados") {
      base = base.filter((i) => i.tipo_recorrencia === "PARCELADO");
    } else if (tab === "entradas") {
      base = base.filter((i) => i.tipo_fluxo === "ENTRADA");
    }

    const q = busca.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (i) =>
        i.descricao.toLowerCase().includes(q) ||
        (i.categoria && i.categoria.toLowerCase().includes(q))
    );
  }, [tab, activeItems, inactiveItems, busca]);

  // Payoff Projection Milestones (Board 04 Bottom Timeline)
  const payoffMilestones = useMemo(() => {
    const byMonth = new Map<
      string,
      { names: string[]; monthlyFreed: number }
    >();
    for (const item of activeInstallments) {
      const monthKey = item.data_termino_prevista
        ? item.data_termino_prevista.slice(0, 7)
        : "";
      if (!monthKey) continue;
      const existing = byMonth.get(monthKey);
      if (existing) {
        existing.names.push(item.descricao);
        existing.monthlyFreed += item.valor_centavos;
      } else {
        byMonth.set(monthKey, {
          names: [item.descricao],
          monthlyFreed: item.valor_centavos,
        });
      }
    }
    return Array.from(byMonth.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(0, 3)
      .map(([monthKey, info]) => ({
        monthKey,
        label: formatMonthTitle(monthKey),
        names: info.names.join(" e "),
        monthlyFreed: info.monthlyFreed,
      }));
  }, [activeInstallments]);

  const totalMonthlyInInstallments = activeInstallments.reduce(
    (acc, i) => acc + i.valor_centavos,
    0
  );
  const currentMonthLabel = formatMonthTitle(getTodaySaoPaulo().slice(0, 7));

  return (
    <AppShell
      userName={session?.nome}
      userHandle={session?.username}
      resumo={resumo}
      onQuickAdd={() => setQuickLaunchOpen(true)}
    >
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-serif-editorial text-2xl font-medium tracking-[-0.02em] text-[var(--text-primary)] sm:text-[28px]">
              Compromissos
            </h1>
            <p className="mt-1 text-xs text-[var(--text-tertiary)]">
              Recorrências fixas, parcelamentos ativos e entradas previstas —
              liquidação automática no dia de vencimento
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setDrawerOpen(true);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[var(--accent-primary)] px-4 text-[13px] font-semibold text-[var(--accent-on-solid)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-4 w-4" />
            Novo compromisso
          </button>
        </div>

        {error && <ApiErrorBanner message={error} onRetry={loadData} />}

        {/* Continuous Summary Strip (4 columns with internal dividers) */}
        <section
          aria-label="Resumo de compromissos"
          className="overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        >
          <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            <div className="p-4 sm:p-5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Saídas fixas e parceladas
              </span>
              <p className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] tabular-nums">
                {formatBRL(totalOutflowsMonth)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-tertiary)] tabular-nums">
                {activeOutflows.length}{" "}
                {activeOutflows.length === 1
                  ? "compromisso ativo"
                  : "compromissos ativos"}
              </p>
            </div>

            <div className="p-4 sm:p-5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Pendente de liquidação
              </span>
              <p className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-[var(--fin-warning)] tabular-nums">
                {formatBRL(totalPendingOutflows)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-tertiary)] tabular-nums">
                {pendingOutflows.length} a vencer neste mês · reservado no Saldo
                livre
              </p>
            </div>

            <div className="p-4 sm:p-5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Entradas previstas
              </span>
              <p className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-[var(--fin-positive)] tabular-nums">
                {formatBRL(totalExpectedInflows)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-tertiary)] tabular-nums">
                {expectedInflows.length > 0
                  ? `${expectedInflows.length} ${expectedInflows.length === 1 ? "receita prevista" : "receitas previstas"} no mês`
                  : "Nenhuma receita pendente no mês"}
              </p>
            </div>

            <div className="p-4 sm:p-5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Saldo restante em parcelas
              </span>
              <p className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] tabular-nums">
                {formatBRL(totalRemainingInstallmentDebt)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-tertiary)] tabular-nums">
                {activeInstallments.length}{" "}
                {activeInstallments.length === 1
                  ? "parcelamento ativo"
                  : "parcelamentos ativos"}
              </p>
            </div>
          </div>
        </section>

        {/* Filter Tabs + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filtrar compromissos"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                ["todos", `Todos (${counts.todos})`],
                ["pendentes", `Pendentes (${counts.pendentes})`],
                ["liquidados", `Liquidados (${counts.liquidados})`],
                ["parcelados", `Parcelados (${counts.parcelados})`],
                ["entradas", `Entradas (${counts.entradas})`],
                ...(counts.inativos > 0
                  ? ([["inativos", `Inativos (${counts.inativos})`]] as const)
                  : []),
              ] as const
            ).map(([key, label]) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(key)}
                  className={`h-8 rounded-[6px] border px-3 text-xs font-medium tabular-nums transition-colors ${
                    active
                      ? "border-[var(--accent-primary)]/50 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[var(--text-tertiary)]" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar compromisso…"
              aria-label="Buscar compromisso"
              className="h-8 w-56 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] pr-3 pl-8 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
        </div>

        {/* High-Density Structured Table (Board 04) */}
        <div className="overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                  <th className="px-4 py-3 font-medium">Descrição</th>
                  <th className="px-3 py-3 font-medium">Tipo</th>
                  <th className="px-3 py-3 font-medium">Vencimento</th>
                  <th className="px-3 py-3 font-medium">
                    Parcelas e saldo restante
                  </th>
                  <th className="px-3 py-3 font-medium">Término</th>
                  <th className="px-3 py-3 text-right font-medium">Valor</th>
                  <th className="px-3 py-3 text-center font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="p-6">
                      <div className="h-24 animate-pulse rounded-[8px] bg-[var(--bg-elevated)]" />
                    </td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-12 text-center text-xs text-[var(--text-tertiary)]"
                    >
                      Nenhum compromisso encontrado para este filtro.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((c) => {
                    const isEntrada = c.tipo_fluxo === "ENTRADA";
                    const isParcelado = c.tipo_recorrencia === "PARCELADO";
                    const pct =
                      isParcelado && c.parcela_atual && c.parcelas_totais
                        ? Math.min(
                            100,
                            Math.round(
                              (c.parcela_atual / c.parcelas_totais) * 100
                            )
                          )
                        : null;

                    const barColor = !c.ativo
                      ? "var(--text-tertiary)"
                      : isEntrada
                        ? "var(--fin-positive)"
                        : c.liquidado_no_mes_atual
                          ? "var(--fin-positive)"
                          : isParcelado
                            ? "var(--accent-primary)"
                            : "var(--fin-warning)";

                    return (
                      <tr
                        key={c.id}
                        className="transition-colors hover:bg-[var(--bg-elevated)]/45"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              aria-hidden="true"
                              className="h-7 w-[3px] shrink-0 rounded-full"
                              style={{ backgroundColor: barColor }}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                                {c.descricao}
                              </p>
                              <p className="text-[11px] text-[var(--text-tertiary)]">
                                {c.categoria ||
                                  (isEntrada ? "Receita" : "Geral")}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3 text-[var(--text-secondary)]">
                          {isEntrada
                            ? isParcelado
                              ? "Entrada parcelada"
                              : "Entrada fixa"
                            : isParcelado
                              ? "Parcelado"
                              : "Fixo"}
                        </td>

                        <td className="px-3 py-3 font-medium text-[var(--text-primary)] tabular-nums">
                          Dia {c.dia_vencimento ?? 1}
                        </td>

                        <td className="px-3 py-3 tabular-nums">
                          {isParcelado && c.parcelas_totais ? (
                            <div className="max-w-[190px]">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-[var(--text-primary)]">
                                  {c.parcela_atual ?? 1} de {c.parcelas_totais}
                                </span>
                                {c.valor_total_restante_centavos !==
                                  undefined && (
                                  <span className="text-[var(--text-tertiary)]">
                                    Restam{" "}
                                    {formatBRL(c.valor_total_restante_centavos)}
                                  </span>
                                )}
                              </div>
                              {pct !== null && (
                                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                                  <div
                                    className="h-full rounded-full bg-[var(--accent-primary)]"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-[var(--text-tertiary)]">
                              —
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-3 text-[var(--text-secondary)] tabular-nums">
                          {isParcelado && c.data_termino_prevista
                            ? formatMonthTitle(
                                c.data_termino_prevista.slice(0, 7)
                              )
                            : "Mensal"}
                        </td>

                        <td
                          className={`px-3 py-3 text-right text-[13px] font-semibold tabular-nums ${
                            isEntrada
                              ? "text-[var(--fin-positive)]"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {formatBRL(
                            isEntrada ? c.valor_centavos : -c.valor_centavos,
                            { signed: isEntrada }
                          )}
                        </td>

                        <td className="px-3 py-3 text-center">
                          {!c.ativo ? (
                            <span className="inline-block rounded-[5px] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-tertiary)]">
                              Inativo
                            </span>
                          ) : c.liquidado_no_mes_atual ? (
                            <span className="inline-block rounded-[5px] bg-[var(--fin-positive-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--fin-positive)]">
                              Liquidado
                            </span>
                          ) : isEntrada ? (
                            <span className="inline-block rounded-[5px] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-text)]">
                              Previsto
                            </span>
                          ) : (
                            <span className="inline-block rounded-[5px] bg-[var(--fin-warning-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--fin-warning)]">
                              Pendente
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right">
                          {c.ativo ? (
                            <div className="inline-flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItem(c);
                                  setDrawerOpen(true);
                                }}
                                className="h-7 rounded-[5px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)]"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeactivate(c.id)}
                                className="text-xs font-medium text-[var(--text-tertiary)] transition-colors hover:text-[var(--fin-negative)]"
                              >
                                Desativar
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[var(--text-tertiary)]">
                              Arquivado
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payoff Projection Timeline (Board 04 Bottom Panel) */}
        {payoffMilestones.length > 0 && (
          <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Projeção de quitação de parcelas
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">
              Liberação gradual de fluxo de caixa conforme o encerramento dos
              parcelamentos ativos
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {/* Baseline Today */}
              <div className="relative border-t-2 border-[var(--accent-primary)] pt-3">
                <span className="absolute -top-[5px] left-0 h-2 w-2 rounded-full bg-[var(--accent-primary)]" />
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  {currentMonthLabel} (atual)
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)] tabular-nums">
                  {formatBRL(totalMonthlyInInstallments)} por mês em parcelas
                </p>
              </div>

              {payoffMilestones.slice(0, 2).map((m) => (
                <div
                  key={m.monthKey}
                  className="relative border-t-2 border-[var(--fin-positive)]/60 pt-3"
                >
                  <span className="absolute -top-[5px] left-0 h-2 w-2 rounded-full bg-[var(--fin-positive)]" />
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {m.label}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)] tabular-nums">
                    {m.names} quitados (+{formatBRL(m.monthlyFreed)}/mês livres)
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <CompromissoDrawer
        open={drawerOpen}
        initial={editingItem}
        onClose={() => setDrawerOpen(false)}
        onSaved={loadData}
        onDeactivate={handleDeactivate}
      />

      <LancamentoDrawer
        open={quickLaunchOpen}
        resumo={resumo}
        onClose={() => setQuickLaunchOpen(false)}
        onSaved={loadData}
      />
    </AppShell>
  );
}

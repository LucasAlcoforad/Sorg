"use client";

import { useEffect, useState } from "react";
import { Check, Pencil, Search, Trash2, X } from "lucide-react";
import {
  LancamentoResponse,
  ListarLancamentosResponse,
} from "@/lib/grpc-types";
import { formatBRL } from "@/lib/money";
import {
  CockpitFilters,
  formatShortDatePt,
  groupTransactionsByDay,
} from "@/lib/period";

const INLINE_QUICK_CATS = [
  "Alimentação",
  "Moradia",
  "Transporte",
  "Saúde",
  "Lazer",
  "Outras",
];

interface Props {
  data: ListarLancamentosResponse | null;
  loading: boolean;
  filters: CockpitFilters;
  knownCategories: string[];
  uncategorizedCountHint?: number;
  onUpdateFilters: (patch: Partial<CockpitFilters>) => void;
  onResetChildFilters: () => void;
  onEdit: (item: LancamentoResponse) => void;
  onDelete: (id: number) => Promise<void>;
  onMutated: () => void;
}

export function StatementSection({
  data,
  loading,
  filters,
  knownCategories,
  uncategorizedCountHint,
  onUpdateFilters,
  onResetChildFilters,
  onEdit,
  onDelete,
  onMutated,
}: Props) {
  const [searchInput, setSearchInput] = useState(filters.busca);
  const [categorizingId, setCategorizingId] = useState<number | null>(null);
  const [inlineCustomCat, setInlineCustomCat] = useState("");
  const [inlineSaving, setInlineSaving] = useState(false);

  useEffect(() => {
    setSearchInput(filters.busca);
  }, [filters.busca]);

  // Debounce search query -> URL
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === filters.busca.trim()) return;
    const timer = window.setTimeout(() => {
      onUpdateFilters({ busca: trimmed, page: 0 });
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchInput, filters.busca, onUpdateFilters]);

  const quickCatOptions = Array.from(
    new Set([
      ...INLINE_QUICK_CATS,
      ...knownCategories.filter(
        (c) => c && c.toLowerCase() !== "sem categoria"
      ),
    ])
  ).slice(0, 7);

  async function assignCategoryInline(
    item: LancamentoResponse,
    chosenCat: string
  ) {
    const clean = chosenCat.trim();
    if (!clean) return;
    setInlineSaving(true);
    try {
      const res = await fetch(`/api/lancamentos/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          valor_centavos: item.valor_centavos,
          tipo_fluxo: item.tipo_fluxo,
          frequencia: item.frequencia,
          descricao: item.descricao || undefined,
          categoria: clean,
        }),
      });
      if (res.ok) {
        setCategorizingId(null);
        setInlineCustomCat("");
        onMutated();
      }
    } finally {
      setInlineSaving(false);
    }
  }

  const items = data?.lancamentos ?? [];
  const groups = groupTransactionsByDay(items);

  const hasChildFilters = Boolean(
    filters.dia ||
      filters.categoria ||
      filters.semCategoria ||
      filters.fluxo ||
      filters.frequencia ||
      filters.busca.trim()
  );

  const totalCount = data?.total_count ?? 0;
  const currentPage = data?.page ?? filters.page;
  const totalPages = Math.max(1, data?.total_pages ?? 1);

  return (
    <section
      aria-label="Extrato do período"
      className="flex flex-col justify-between rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
    >
      <div>
        {/* Toolbar Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
              Extrato
            </h2>
            <span className="text-xs text-[var(--text-tertiary)] tabular-nums">
              {totalCount}{" "}
              {totalCount === 1
                ? "lançamento no período"
                : "lançamentos no período"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--text-tertiary)]" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Buscar lançamento…"
                aria-label="Buscar lançamento por descrição"
                className="h-8 w-44 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-input)] pr-2.5 pl-8 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)] sm:w-52"
              />
            </div>

            {/* Ghost Filter: Fluxo */}
            <select
              aria-label="Filtrar por fluxo"
              value={filters.fluxo}
              onChange={(e) =>
                onUpdateFilters({
                  fluxo: e.target.value as CockpitFilters["fluxo"],
                  page: 0,
                })
              }
              className={`h-8 rounded-[6px] border px-2.5 text-xs font-medium outline-none transition-colors ${
                filters.fluxo
                  ? "border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <option value="">Fluxo</option>
              <option value="SAIDA">Saídas</option>
              <option value="ENTRADA">Entradas</option>
            </select>

            {/* Ghost Filter: Frequência */}
            <select
              aria-label="Filtrar por frequência"
              value={filters.frequencia}
              onChange={(e) =>
                onUpdateFilters({
                  frequencia: e.target.value as CockpitFilters["frequencia"],
                  page: 0,
                })
              }
              className={`h-8 rounded-[6px] border px-2.5 text-xs font-medium outline-none transition-colors ${
                filters.frequencia
                  ? "border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <option value="">Frequência</option>
              <option value="DIARIO">Variável (diário)</option>
              <option value="MENSAL">Estrutural (mensal)</option>
            </select>

            {/* Ghost Filter: Sem categoria */}
            <button
              type="button"
              onClick={() =>
                onUpdateFilters({
                  semCategoria: !filters.semCategoria,
                  categoria: !filters.semCategoria ? "" : filters.categoria,
                  page: 0,
                })
              }
              className={`h-8 rounded-[6px] border px-2.5 text-xs font-medium tabular-nums transition-colors ${
                filters.semCategoria
                  ? "border-[var(--fin-warning)] bg-[var(--fin-warning-soft)] text-[var(--fin-warning)]"
                  : uncategorizedCountHint && uncategorizedCountHint > 0
                    ? "border-[var(--fin-warning)]/40 bg-[var(--fin-warning-soft)]/60 text-[var(--fin-warning)] hover:border-[var(--fin-warning)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Sem cat.
              {uncategorizedCountHint && uncategorizedCountHint > 0
                ? ` (${uncategorizedCountHint})`
                : ""}
            </button>
          </div>
        </div>

        {/* Active Filter Chips (URL-synced) */}
        {hasChildFilters && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
            <span className="text-[var(--text-tertiary)]">Filtros ativos:</span>

            {filters.dia && (
              <button
                type="button"
                onClick={() => onUpdateFilters({ dia: "", page: 0 })}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-2.5 py-1 font-medium text-[var(--accent-text)]"
              >
                <span>Dia: {formatShortDatePt(filters.dia)}</span>
                <X className="h-3 w-3" />
              </button>
            )}

            {filters.categoria && !filters.semCategoria && (
              <button
                type="button"
                onClick={() => onUpdateFilters({ categoria: "", page: 0 })}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-2.5 py-1 font-medium text-[var(--accent-text)]"
              >
                <span>Categoria: {filters.categoria}</span>
                <X className="h-3 w-3" />
              </button>
            )}

            {filters.semCategoria && (
              <button
                type="button"
                onClick={() => onUpdateFilters({ semCategoria: false, page: 0 })}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--fin-warning)]/40 bg-[var(--fin-warning-soft)] px-2.5 py-1 font-medium text-[var(--fin-warning)]"
              >
                <span>Sem categoria</span>
                <X className="h-3 w-3" />
              </button>
            )}

            {filters.fluxo && (
              <button
                type="button"
                onClick={() => onUpdateFilters({ fluxo: "", page: 0 })}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-2.5 py-1 font-medium text-[var(--accent-text)]"
              >
                <span>
                  Fluxo: {filters.fluxo === "SAIDA" ? "Saídas" : "Entradas"}
                </span>
                <X className="h-3 w-3" />
              </button>
            )}

            {filters.frequencia && (
              <button
                type="button"
                onClick={() => onUpdateFilters({ frequencia: "", page: 0 })}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-2.5 py-1 font-medium text-[var(--accent-text)]"
              >
                <span>
                  Frequência:{" "}
                  {filters.frequencia === "DIARIO" ? "Variável" : "Mensal"}
                </span>
                <X className="h-3 w-3" />
              </button>
            )}

            {filters.busca.trim() && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  onUpdateFilters({ busca: "", page: 0 });
                }}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-2.5 py-1 font-medium text-[var(--accent-text)]"
              >
                <span>Busca: &ldquo;{filters.busca.trim()}&rdquo;</span>
                <X className="h-3 w-3" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                onResetChildFilters();
              }}
              className="ml-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
            >
              Limpar filtros
            </button>
          </div>
        )}

        {/* Day-Grouped Ledger */}
        <div className="mt-4">
          {loading && !data ? (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="h-10 animate-pulse rounded-[6px] bg-[var(--bg-elevated)]"
                />
              ))}
            </div>
          ) : groups.length === 0 ? (
            <div className="rounded-[8px] border border-dashed border-[var(--border-subtle)] px-4 py-10 text-center text-xs text-[var(--text-tertiary)]">
              <p className="font-medium text-[var(--text-secondary)]">
                Nenhum lançamento encontrado com esses critérios.
              </p>
              {hasChildFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    onResetChildFilters();
                  }}
                  className="mt-2 font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  Limpar filtros ativos
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {groups.map((group) => (
                <div key={group.dateIso}>
                  {/* Day Group Header + Daily Subtotal */}
                  <div className="flex items-center justify-between rounded-[6px] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs">
                    <span className="font-medium text-[var(--text-secondary)]">
                      {group.heading}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                      {formatBRL(group.subtotalCentavos, {
                        signed: group.subtotalCentavos > 0,
                      })}
                    </span>
                  </div>

                  {/* Transactions inside Day */}
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {group.items.map((item) => {
                      const isEntrada = item.tipo_fluxo === "ENTRADA";
                      const hasCat = Boolean(item.categoria?.trim());
                      const isFilteredCat =
                        hasCat &&
                        filters.categoria &&
                        filters.categoria.toLowerCase() ===
                          item.categoria!.trim().toLowerCase();
                      const isInlineOpen = categorizingId === item.id;

                      return (
                        <div
                          key={item.id}
                          className={`group px-3 py-2.5 transition-colors ${
                            isFilteredCat
                              ? "bg-[var(--accent-soft)]/35"
                              : "hover:bg-[var(--bg-elevated)]/45"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            {/* Left: Dot + Title */}
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{
                                  backgroundColor: isEntrada
                                    ? "var(--fin-positive)"
                                    : hasCat
                                      ? "var(--chart-2)"
                                      : "var(--fin-warning)",
                                }}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                                  {item.descricao ||
                                    item.categoria ||
                                    (isEntrada
                                      ? "Entrada registrada"
                                      : "Saída registrada")}
                                </p>
                              </div>
                            </div>

                            {/* Right: Category / Inline Categorizer + Frequency + Value + Actions */}
                            <div className="flex items-center gap-3">
                              {hasCat ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateFilters({
                                      categoria: isFilteredCat
                                        ? ""
                                        : item.categoria!.trim(),
                                      semCategoria: false,
                                      page: 0,
                                    })
                                  }
                                  title="Filtrar por esta categoria"
                                  className={`rounded-[5px] border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                    isFilteredCat
                                      ? "border-[var(--accent-primary)]/50 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                                      : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                                  }`}
                                >
                                  {item.categoria}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCategorizingId(
                                      isInlineOpen ? null : item.id
                                    );
                                    setInlineCustomCat("");
                                  }}
                                  className="rounded-[5px] border border-[var(--fin-warning)]/45 bg-[var(--fin-warning-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--fin-warning)] transition-colors hover:border-[var(--fin-warning)]"
                                >
                                  + Categorizar
                                </button>
                              )}

                              <span className="hidden w-18 text-left text-[11px] text-[var(--text-tertiary)] sm:inline-block">
                                {item.id_compromisso_origem
                                  ? "Recorrente"
                                  : item.frequencia === "DIARIO"
                                    ? "Variável"
                                    : "Mensal"}
                              </span>

                              <span
                                className={`min-w-[92px] text-right text-[13px] font-semibold tabular-nums ${
                                  isEntrada
                                    ? "text-[var(--fin-positive)]"
                                    : "text-[var(--text-primary)]"
                                }`}
                              >
                                {formatBRL(
                                  isEntrada
                                    ? item.valor_centavos
                                    : -item.valor_centavos,
                                  { signed: isEntrada }
                                )}
                              </span>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onEdit(item)}
                                  aria-label="Editar lançamento"
                                  className="flex h-7 w-7 items-center justify-center rounded-[5px] text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDelete(item.id)}
                                  aria-label="Excluir lançamento"
                                  className="flex h-7 w-7 items-center justify-center rounded-[5px] text-[var(--text-tertiary)] transition-colors hover:bg-[var(--fin-negative-soft)] hover:text-[var(--fin-negative)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Inline Quick Categorization Bar (without opening full drawer) */}
                          {isInlineOpen && (
                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-2">
                              <span className="mr-1 text-[11px] font-medium text-[var(--text-secondary)]">
                                Atribuir:
                              </span>
                              {quickCatOptions.map((cat) => (
                                <button
                                  key={cat}
                                  type="button"
                                  disabled={inlineSaving}
                                  onClick={() =>
                                    assignCategoryInline(item, cat)
                                  }
                                  className="h-7 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:opacity-50"
                                >
                                  {cat}
                                </button>
                              ))}

                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  assignCategoryInline(item, inlineCustomCat);
                                }}
                                className="flex items-center gap-1"
                              >
                                <input
                                  type="text"
                                  maxLength={100}
                                  value={inlineCustomCat}
                                  onChange={(e) =>
                                    setInlineCustomCat(e.target.value)
                                  }
                                  placeholder="Outra…"
                                  aria-label="Nova categoria personalizada"
                                  className="h-7 w-28 rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-2 text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                                />
                                <button
                                  type="submit"
                                  disabled={
                                    inlineSaving || !inlineCustomCat.trim()
                                  }
                                  aria-label="Confirmar categoria"
                                  className="flex h-7 w-7 items-center justify-center rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-on-solid)] disabled:opacity-40"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                              </form>

                              <button
                                type="button"
                                onClick={() => setCategorizingId(null)}
                                aria-label="Cancelar categorização"
                                className="ml-auto flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pagination Footer */}
      <div className="mt-5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
        <span className="text-[var(--text-tertiary)] tabular-nums">
          Exibindo {items.length} de {totalCount} lançamentos
          {totalPages > 1 ? ` · Página ${currentPage + 1} de ${totalPages}` : ""}
        </span>

        {totalPages > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 0}
              onClick={() =>
                onUpdateFilters({ page: Math.max(0, currentPage - 1) })
              }
              className="h-8 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] disabled:opacity-40"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={currentPage + 1 >= totalPages}
              onClick={() => onUpdateFilters({ page: currentPage + 1 })}
              className="h-8 rounded-[6px] border border-[var(--accent-primary)]/50 bg-[var(--accent-soft)] px-3 text-xs font-medium text-[var(--accent-text)] transition-colors hover:border-[var(--accent-primary)] disabled:opacity-40"
            >
              Próxima
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

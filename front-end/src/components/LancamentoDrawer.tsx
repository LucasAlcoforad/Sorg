"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  Frequencia,
  LancamentoResponse,
  ResumoDiarioResponse,
  TipoFluxo,
} from "@/lib/grpc-types";
import { centavosToInput, formatBRL, reaisToCentavos } from "@/lib/money";

const DEFAULT_CATEGORIES = [
  "Alimentação",
  "Moradia",
  "Transporte",
  "Saúde",
  "Lazer",
  "Salário",
  "Outras",
];

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  initial?: LancamentoResponse | null;
  resumo?: ResumoDiarioResponse | null;
  knownCategories?: string[];
}

export function LancamentoDrawer({
  open,
  onClose,
  onSaved,
  initial,
  resumo,
  knownCategories = [],
}: Props) {
  const isEdit = Boolean(initial);
  const [tipoFluxo, setTipoFluxo] = useState<TipoFluxo>("SAIDA");
  const [frequencia, setFrequencia] = useState<Frequencia>("DIARIO");
  const [valorStr, setValorStr] = useState("");
  const [categoria, setCategoria] = useState("");
  const [customCategoryOpen, setCustomCategoryOpen] = useState(false);
  const [descricao, setDescricao] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTipoFluxo(initial?.tipo_fluxo ?? "SAIDA");
    setFrequencia(initial?.frequencia ?? "DIARIO");
    setValorStr(initial ? centavosToInput(initial.valor_centavos) : "");
    setCategoria(initial?.categoria ?? "");
    setCustomCategoryOpen(
      Boolean(
        initial?.categoria &&
          !DEFAULT_CATEGORIES.some(
            (c) => c.toLowerCase() === initial.categoria?.toLowerCase()
          )
      )
    );
    setDescricao(initial?.descricao ?? "");
    setError(null);
  }, [open, initial]);

  useEffect(() => {
    if (!open) return;
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const mergedCategories = Array.from(
    new Set([
      ...DEFAULT_CATEGORIES,
      ...knownCategories.filter(
        (c) => c && c.toLowerCase() !== "sem categoria"
      ),
    ])
  ).slice(0, 9);

  let parsedCentavos: number | null = null;
  if (valorStr.trim()) {
    try {
      const c = reaisToCentavos(valorStr);
      if (c > 0) parsedCentavos = c;
    } catch {
      parsedCentavos = null;
    }
  }

  // Real-time impact preview (Board 03)
  let previewSaldoLivre: number | null = null;
  let previewCotaHoje: number | null = null;
  if (!isEdit && resumo && parsedCentavos !== null) {
    const delta = tipoFluxo === "SAIDA" ? -parsedCentavos : parsedCentavos;
    previewSaldoLivre = resumo.saldo_livre_centavos + delta;
    if (frequencia === "DIARIO") {
      previewCotaHoje = resumo.saldo_diario_restante_hoje_centavos + delta;
    } else {
      const days = Math.max(1, resumo.dias_restantes_mes || 1);
      previewCotaHoje =
        resumo.saldo_diario_restante_hoje_centavos + Math.round(delta / days);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    let valorCentavos: number;
    try {
      valorCentavos = reaisToCentavos(valorStr);
      if (valorCentavos <= 0) throw new Error("Informe um valor maior que zero");
    } catch (err) {
      setError((err as Error).message);
      return;
    }

    setSaving(true);
    try {
      const url = isEdit
        ? `/api/lancamentos/${initial!.id}`
        : "/api/lancamentos";
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (!isEdit && typeof crypto !== "undefined" && crypto.randomUUID) {
        headers["x-idempotency-key"] = crypto.randomUUID();
      }

      const res = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers,
        body: JSON.stringify({
          valor_centavos: valorCentavos,
          tipo_fluxo: tipoFluxo,
          frequencia,
          categoria: categoria.trim() || undefined,
          descricao: descricao.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar lançamento");

      onSaved();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      style={{ backgroundColor: "var(--bg-scrim)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-lancamento-title"
        className="flex h-full w-full max-w-[460px] flex-col justify-between overflow-y-auto overscroll-contain border-l border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl"
      >
        <div>
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h2
                id="drawer-lancamento-title"
                className="text-lg font-semibold tracking-[-0.015em] text-[var(--text-primary)]"
              >
                {isEdit ? "Editar lançamento" : "Novo lançamento"}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">
                Pressione Esc para fechar ou N para abrir de qualquer tela
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel"
              className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form
            id="sorg-lancamento-form"
            onSubmit={handleSubmit}
            className="mt-5 space-y-5"
          >
            {/* Segmented Flow */}
            <div className="grid grid-cols-2 gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
              <button
                type="button"
                onClick={() => setTipoFluxo("SAIDA")}
                className={`h-9 rounded-[4px] text-xs font-medium transition-colors ${
                  tipoFluxo === "SAIDA"
                    ? "border border-[var(--fin-negative)]/40 bg-[var(--fin-negative-soft)] text-[var(--fin-negative)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Saída
              </button>
              <button
                type="button"
                onClick={() => setTipoFluxo("ENTRADA")}
                className={`h-9 rounded-[4px] text-xs font-medium transition-colors ${
                  tipoFluxo === "ENTRADA"
                    ? "border border-[var(--fin-positive)]/40 bg-[var(--fin-positive-soft)] text-[var(--fin-positive)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Entrada
              </button>
            </div>

            {/* Valor */}
            <div>
              <label
                htmlFor="lancamento-valor"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Valor
              </label>
              <div className="mt-1.5 flex h-12 items-center rounded-[6px] border border-[var(--accent-primary)] bg-[var(--bg-input)] px-3.5">
                <span className="mr-2 text-sm font-medium text-[var(--text-tertiary)]">
                  R$
                </span>
                <input
                  id="lancamento-valor"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  required
                  autoFocus
                  value={valorStr}
                  onChange={(e) => setValorStr(e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-transparent text-2xl font-semibold text-[var(--text-primary)] tabular-nums outline-none placeholder:text-[var(--text-tertiary)]/50"
                />
                <span className="ml-2 text-[11px] font-medium text-[var(--text-tertiary)]">
                  BRL
                </span>
              </div>
            </div>

            {/* Real-time Impact Preview (Board 03) */}
            {!isEdit &&
              resumo &&
              previewSaldoLivre !== null &&
              previewCotaHoje !== null && (
                <div
                  aria-live="polite"
                  className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs"
                >
                  <p className="font-medium text-[var(--text-secondary)]">
                    Impacto imediato no cockpit
                  </p>
                  <div className="mt-2.5 space-y-1.5 tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-tertiary)]">
                        Saldo livre
                      </span>
                      <span>
                        <span className="text-[var(--text-secondary)]">
                          {formatBRL(resumo.saldo_livre_centavos)}
                        </span>
                        <span className="mx-1.5 text-[var(--text-tertiary)]">
                          para
                        </span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {formatBRL(previewSaldoLivre)}
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-tertiary)]">
                        Cota de hoje
                      </span>
                      <span>
                        <span className="text-[var(--text-secondary)]">
                          {formatBRL(
                            resumo.saldo_diario_restante_hoje_centavos
                          )}
                        </span>
                        <span className="mx-1.5 text-[var(--text-tertiary)]">
                          para
                        </span>
                        <span
                          className={`font-semibold ${
                            previewCotaHoje < 0
                              ? "text-[var(--fin-negative)]"
                              : "text-[var(--fin-positive)]"
                          }`}
                        >
                          {formatBRL(previewCotaHoje)}
                        </span>
                      </span>
                    </div>
                  </div>
                  {previewCotaHoje < 0 && (
                    <div className="mt-2.5 rounded-[6px] border border-[var(--fin-warning)]/30 bg-[var(--fin-warning-soft)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--fin-warning)]">
                      Este lançamento ultrapassa a cota diária de{" "}
                      {formatBRL(resumo.cota_diaria_base_centavos)}.
                    </div>
                  )}
                </div>
              )}

            {/* Descrição */}
            <div>
              <label
                htmlFor="lancamento-descricao"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Descrição
              </label>
              <input
                id="lancamento-descricao"
                type="text"
                maxLength={255}
                autoComplete="off"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Ex.: Supermercado, Almoço, Consultoria…"
                className="mt-1.5 h-10 w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            {/* Categoria */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Categoria
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {mergedCategories.map((cat) => {
                  const active =
                    categoria.trim().toLowerCase() === cat.toLowerCase();
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setCategoria(active ? "" : cat);
                        setCustomCategoryOpen(false);
                      }}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium transition-colors ${
                        active
                          ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: active
                            ? "var(--accent-primary)"
                            : "var(--text-tertiary)",
                        }}
                      />
                      {cat}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setCustomCategoryOpen((v) => !v)}
                  className="inline-flex h-8 items-center rounded-[6px] border border-dashed border-[var(--border-strong)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]"
                >
                  + Nova categoria
                </button>
              </div>
              {customCategoryOpen && (
                <input
                  type="text"
                  maxLength={100}
                  autoComplete="off"
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value)}
                  placeholder="Digite o nome da categoria…"
                  className="mt-2 h-9 w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                />
              )}
            </div>

            {/* Frequência (DIARIO vs MENSAL) */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Frequência e impacto na cota
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
                <button
                  type="button"
                  onClick={() => setFrequencia("DIARIO")}
                  className={`rounded-[4px] px-2.5 py-2 text-left transition-colors ${
                    frequencia === "DIARIO"
                      ? "border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <div className="text-xs font-semibold">Variável · Diário</div>
                  <div className="text-[11px] opacity-80">
                    Impacta 100% na cota de hoje
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setFrequencia("MENSAL")}
                  className={`rounded-[4px] px-2.5 py-2 text-left transition-colors ${
                    frequencia === "MENSAL"
                      ? "border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <div className="text-xs font-semibold">Estrutural · Mensal</div>
                  <div className="text-[11px] opacity-80">
                    Rateia a cota no restante do mês
                  </div>
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-[6px] border border-[var(--fin-negative)]/40 bg-[var(--fin-negative-soft)] px-3 py-2.5 text-xs font-medium text-[var(--fin-negative)]"
              >
                {error}
              </div>
            )}
          </form>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="sorg-lancamento-form"
            disabled={saving}
            className="h-10 flex-1 rounded-[6px] bg-[var(--accent-primary)] px-5 text-[13px] font-semibold text-[var(--accent-on-solid)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            {saving
              ? "Salvando…"
              : isEdit
                ? "Salvar alterações"
                : "Salvar lançamento"}
          </button>
        </div>
      </aside>
    </div>
  );
}

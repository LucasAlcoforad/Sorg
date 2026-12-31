"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  CompromissoResponse,
  TipoFluxo,
  TipoRecorrencia,
} from "@/lib/grpc-types";
import { centavosToInput, formatBRL, reaisToCentavos } from "@/lib/money";
import {
  formatMonthTitle,
  getTodaySaoPaulo,
  shiftMonthKey,
} from "@/lib/period";

const COMMITMENT_CATEGORIES = [
  "Moradia",
  "Alimentação",
  "Transporte",
  "Saúde",
  "Equipamento",
  "Receita",
  "Outras",
];

interface Props {
  open: boolean;
  initial?: CompromissoResponse | null;
  onClose: () => void;
  onSaved: () => void;
  onDeactivate?: (id: number) => Promise<void>;
}

export function CompromissoDrawer({
  open,
  initial,
  onClose,
  onSaved,
  onDeactivate,
}: Props) {
  const isEdit = Boolean(initial);
  const [tipoFluxo, setTipoFluxo] = useState<TipoFluxo>("SAIDA");
  const [tipoRec, setTipoRec] = useState<TipoRecorrencia>("INDEFINIDO");
  const [descricao, setDescricao] = useState("");
  const [valorStr, setValorStr] = useState("");
  const [diaVencimento, setDiaVencimento] = useState("10");
  const [parcelasTotais, setParcelasTotais] = useState("10");
  const [parcelasRestantes, setParcelasRestantes] = useState("");
  const [categoria, setCategoria] = useState("");
  const [customCat, setCustomCat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTipoFluxo(initial?.tipo_fluxo ?? "SAIDA");
    setTipoRec(initial?.tipo_recorrencia ?? "INDEFINIDO");
    setDescricao(initial?.descricao ?? "");
    setValorStr(initial ? centavosToInput(initial.valor_centavos) : "");
    setDiaVencimento(String(initial?.dia_vencimento ?? 10));
    setParcelasTotais(
      initial?.parcelas_totais ? String(initial.parcelas_totais) : "10"
    );
    setParcelasRestantes(
      initial?.parcelas_restantes !== undefined
        ? String(initial.parcelas_restantes)
        : ""
    );
    setCategoria(initial?.categoria ?? "");
    setCustomCat(
      Boolean(
        initial?.categoria &&
          !COMMITMENT_CATEGORIES.some(
            (c) => c.toLowerCase() === initial.categoria?.toLowerCase()
          )
      )
    );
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

  let valorCentavosPreview: number | null = null;
  if (valorStr.trim()) {
    try {
      const c = reaisToCentavos(valorStr);
      if (c > 0) valorCentavosPreview = c;
    } catch {
      valorCentavosPreview = null;
    }
  }

  const totalNum = Math.max(1, Number(parcelasTotais) || 0);
  const restNum = isEdit
    ? parcelasRestantes !== ""
      ? Math.max(0, Number(parcelasRestantes) || 0)
      : initial?.parcelas_restantes ?? totalNum
    : totalNum;

  const currentMonth = getTodaySaoPaulo().slice(0, 7);
  const finishMonthKey =
    restNum > 0 ? shiftMonthKey(currentMonth, Math.max(0, restNum - 1)) : currentMonth;
  const remainingTotalCentavos =
    valorCentavosPreview !== null ? valorCentavosPreview * restNum : null;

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

    const diaNum = Number(diaVencimento);
    if (!Number.isInteger(diaNum) || diaNum < 1 || diaNum > 31) {
      setError("Informe um dia de vencimento entre 1 e 31");
      return;
    }

    setSaving(true);
    try {
      const url = isEdit
        ? `/api/compromissos/${initial!.id}`
        : "/api/compromissos";
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (!isEdit && typeof crypto !== "undefined" && crypto.randomUUID) {
        headers["x-idempotency-key"] = crypto.randomUUID();
      }

      const payload: Record<string, unknown> = {
        descricao: descricao.trim(),
        valor_centavos: valorCentavos,
        tipo_fluxo: tipoFluxo,
        tipo_recorrencia: tipoRec,
        dia_vencimento: diaNum,
        categoria: categoria.trim() || undefined,
      };

      // Strictly omit parcelas_totais when INDEFINIDO (per ESPECIFICACAO-FRONTEND.md §2.3)
      if (tipoRec === "PARCELADO") {
        payload.parcelas_totais = Number(parcelasTotais);
        if (isEdit && parcelasRestantes !== "") {
          payload.parcelas_restantes = Number(parcelasRestantes);
        }
      }

      const res = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar compromisso");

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
        aria-labelledby="drawer-compromisso-title"
        className="flex h-full w-full max-w-[460px] flex-col justify-between overflow-y-auto overscroll-contain border-l border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl"
      >
        <div>
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h2
                id="drawer-compromisso-title"
                className="text-lg font-semibold tracking-[-0.015em] text-[var(--text-primary)]"
              >
                {isEdit ? "Editar compromisso" : "Novo compromisso"}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">
                Liquidação automática no dia de vencimento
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
            id="sorg-compromisso-form"
            onSubmit={handleSubmit}
            className="mt-5 space-y-4"
          >
            {/* Tipo de fluxo */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Tipo de fluxo
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
                <button
                  type="button"
                  onClick={() => setTipoFluxo("SAIDA")}
                  className={`h-9 rounded-[4px] text-xs font-medium transition-colors ${
                    tipoFluxo === "SAIDA"
                      ? "border border-[var(--fin-negative)]/40 bg-[var(--fin-negative-soft)] text-[var(--fin-negative)]"
                      : "text-[var(--text-secondary)]"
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
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  Entrada
                </button>
              </div>
            </div>

            {/* Recorrência */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Recorrência
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
                <button
                  type="button"
                  onClick={() => setTipoRec("INDEFINIDO")}
                  className={`h-9 rounded-[4px] text-xs font-medium transition-colors ${
                    tipoRec === "INDEFINIDO"
                      ? "border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  Fixo mensal
                </button>
                <button
                  type="button"
                  onClick={() => setTipoRec("PARCELADO")}
                  className={`h-9 rounded-[4px] text-xs font-medium transition-colors ${
                    tipoRec === "PARCELADO"
                      ? "border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  Parcelado
                </button>
              </div>
            </div>

            {tipoRec === "PARCELADO" && (
              <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="comp-parcelas-totais"
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Parcelas totais
                    </label>
                    <input
                      id="comp-parcelas-totais"
                      type="number"
                      min={1}
                      required
                      value={parcelasTotais}
                      onChange={(e) => setParcelasTotais(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-primary)] tabular-nums outline-none focus:border-[var(--accent-primary)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="comp-parcelas-restantes"
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Parcelas restantes
                    </label>
                    <input
                      id="comp-parcelas-restantes"
                      type="number"
                      min={0}
                      disabled={!isEdit}
                      value={
                        isEdit ? parcelasRestantes : parcelasTotais
                      }
                      onChange={(e) => setParcelasRestantes(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-primary)] tabular-nums outline-none focus:border-[var(--accent-primary)] disabled:opacity-60"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-[6px] border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--accent-text)] tabular-nums">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                  <span>
                    Término previsto: {formatMonthTitle(finishMonthKey)}
                    {remainingTotalCentavos !== null
                      ? ` · Restam ${formatBRL(remainingTotalCentavos)}`
                      : ""}
                  </span>
                </div>
              </div>
            )}

            {/* Descrição */}
            <div>
              <label
                htmlFor="comp-descricao"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Descrição
              </label>
              <input
                id="comp-descricao"
                type="text"
                required
                maxLength={255}
                autoComplete="off"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Ex.: Aluguel, Notebook trabalho, Plano de saúde…"
                className="mt-1.5 h-10 w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            {/* Valor & Dia de vencimento */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="comp-valor"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Valor mensal (R$)
                </label>
                <div className="mt-1.5 flex h-10 items-center rounded-[6px] border border-[var(--accent-primary)] bg-[var(--bg-input)] px-3">
                  <span className="mr-1.5 text-xs text-[var(--text-tertiary)]">
                    R$
                  </span>
                  <input
                    id="comp-valor"
                    type="text"
                    inputMode="decimal"
                    required
                    autoComplete="off"
                    value={valorStr}
                    onChange={(e) => setValorStr(e.target.value)}
                    placeholder="0,00"
                    className="w-full bg-transparent text-sm font-semibold text-[var(--text-primary)] tabular-nums outline-none"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="comp-vencimento"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Dia de vencimento
                </label>
                <div className="mt-1.5 flex h-10 items-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3">
                  <input
                    id="comp-vencimento"
                    type="number"
                    min={1}
                    max={31}
                    required
                    value={diaVencimento}
                    onChange={(e) => setDiaVencimento(e.target.value)}
                    className="w-full bg-transparent text-sm font-medium text-[var(--text-primary)] tabular-nums outline-none"
                  />
                  <span className="ml-1.5 shrink-0 text-[11px] text-[var(--text-tertiary)]">
                    todo mês
                  </span>
                </div>
              </div>
            </div>
            <p className="-mt-2 text-[11px] text-[var(--text-tertiary)]">
              1 a 31 · liquidação automática no vencimento
            </p>

            {/* Categoria */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Categoria
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {COMMITMENT_CATEGORIES.map((cat) => {
                  const active =
                    categoria.trim().toLowerCase() === cat.toLowerCase();
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setCategoria(active ? "" : cat);
                        setCustomCat(false);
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
                  onClick={() => setCustomCat((v) => !v)}
                  className="inline-flex h-8 items-center rounded-[6px] border border-dashed border-[var(--border-strong)] px-2.5 text-xs font-medium text-[var(--text-secondary)]"
                >
                  + Outra
                </button>
              </div>
              {customCat && (
                <input
                  type="text"
                  maxLength={100}
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value)}
                  placeholder="Digite a categoria…"
                  className="mt-2 h-9 w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                />
              )}
            </div>

            {valorCentavosPreview !== null && (
              <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">
                    {tipoFluxo === "SAIDA"
                      ? "Provisão mensal no Saldo livre"
                      : "Entrada prevista mensal"}
                  </span>
                  <span
                    className={`font-semibold tabular-nums ${
                      tipoFluxo === "SAIDA"
                        ? "text-[var(--fin-warning)]"
                        : "text-[var(--fin-positive)]"
                    }`}
                  >
                    {tipoFluxo === "SAIDA"
                      ? `-${formatBRL(valorCentavosPreview)} / mês`
                      : `+${formatBRL(valorCentavosPreview)} / mês`}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                  {tipoFluxo === "SAIDA"
                    ? "Reservado automaticamente no Saldo livre antes do dia de vencimento."
                    : "Pelo Princípio da Prudência, entra no Saldo total apenas após a liquidação."}
                </p>
              </div>
            )}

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

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          {isEdit && initial?.ativo && onDeactivate ? (
            <button
              type="button"
              onClick={async () => {
                await onDeactivate(initial.id);
                onClose();
              }}
              className="text-left text-xs text-[var(--fin-negative)] hover:underline"
              title="Mantém lançamentos passados intactos"
            >
              <span className="block font-semibold">Desativar</span>
              <span className="block text-[10px] text-[var(--text-tertiary)]">
                Mantém histórico
              </span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="sorg-compromisso-form"
              disabled={saving}
              className="h-10 rounded-[6px] bg-[var(--accent-primary)] px-5 text-[13px] font-semibold text-[var(--accent-on-solid)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {saving ? "Salvando…" : "Salvar compromisso"}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

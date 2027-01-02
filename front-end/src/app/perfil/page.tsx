"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ApiErrorBanner } from "@/components/ApiErrorBanner";
import { LancamentoDrawer } from "@/components/LancamentoDrawer";
import { useSorgTheme } from "@/components/ThemeToggle";
import { ResumoDiarioResponse, UsuarioResponse } from "@/lib/grpc-types";
import { centavosToInput, formatBRL, reaisToCentavos } from "@/lib/money";

export default function PerfilPage() {
  const router = useRouter();
  const { theme, setTheme } = useSorgTheme();

  const [session, setSession] = useState<{
    nome: string;
    username?: string;
  } | null>(null);
  const [usuario, setUsuario] = useState<UsuarioResponse | null>(null);
  const [resumo, setResumo] = useState<ResumoDiarioResponse | null>(null);

  const [nome, setNome] = useState("");
  const [novoSaldoStr, setNovoSaldoStr] = useState("");
  const [motivo, setMotivo] = useState("");

  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingNome, setSavingNome] = useState(false);
  const [savingSaldo, setSavingSaldo] = useState(false);
  const [quickLaunchOpen, setQuickLaunchOpen] = useState(false);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [sessRes, uRes, resResumo] = await Promise.all([
        fetch("/api/auth/session"),
        fetch("/api/usuario"),
        fetch("/api/resumo"),
      ]);
      if (sessRes.status === 401 || uRes.status === 401) {
        router.replace("/login");
        return;
      }
      const s = await sessRes.json();
      if (uRes.status === 404) {
        if (s?.selfRegistrationEnabled) {
          router.replace("/onboarding");
        } else {
          await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
          router.replace("/acesso-restrito");
        }
        return;
      }
      if (!uRes.ok) {
        const b = await uRes.json().catch(() => ({}));
        throw new Error(b.error || "Erro ao carregar perfil");
      }

      const u = (await uRes.json()) as UsuarioResponse;
      setSession(s.session);
      setUsuario(u);
      setNome(u.nome);
      setNovoSaldoStr(centavosToInput(u.saldo_total_centavos));
      if (resResumo.ok) {
        setResumo(await resResumo.json());
      }
    } catch (err) {
      setError((err as Error).message);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleUpdateName(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setError(null);
    setSavingNome(true);
    try {
      const res = await fetch("/api/usuario", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: nome.trim() }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Erro ao atualizar nome");
      setUsuario(d);
      setMsg("Nome de exibição atualizado.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingNome(false);
    }
  }

  async function handleAdjustBalance(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setError(null);
    let novoCentavos: number;
    try {
      novoCentavos = reaisToCentavos(novoSaldoStr);
    } catch (err) {
      setError((err as Error).message);
      return;
    }

    setSavingSaldo(true);
    try {
      const res = await fetch("/api/usuario/ajustar-saldo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          novo_saldo_total_centavos: novoCentavos,
          motivo: motivo.trim() || undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Erro ao ajustar saldo");
      setUsuario(d.usuario);
      setMotivo("");
      setMsg(
        'Saldo conciliado com sucesso. Lançamento MENSAL registrado em "Ajuste de Saldo".'
      );
      loadData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingSaldo(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  const displayName = usuario?.nome || session?.nome || "Usuário";
  const initials =
    displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("") || "SG";

  let parsedNewSaldo: number | null = null;
  if (novoSaldoStr.trim()) {
    try {
      parsedNewSaldo = reaisToCentavos(novoSaldoStr);
    } catch {
      parsedNewSaldo = null;
    }
  }

  const currentTotal = usuario?.saldo_total_centavos ?? 0;
  const currentFree =
    resumo?.saldo_livre_centavos ?? usuario?.saldo_total_centavos ?? 0;
  const deltaCentavos =
    parsedNewSaldo !== null ? parsedNewSaldo - currentTotal : 0;
  const estimatedNewFree = currentFree + deltaCentavos;

  return (
    <AppShell
      userName={displayName}
      userHandle={session?.username}
      resumo={resumo}
      onQuickAdd={() => setQuickLaunchOpen(true)}
    >
      <div className="space-y-5">
        <div>
          <h1 className="font-serif-editorial text-2xl font-medium tracking-[-0.02em] text-[var(--text-primary)] sm:text-[28px]">
            Perfil e ajuste de saldo
          </h1>
          <p className="mt-1 text-xs text-[var(--text-tertiary)]">
            Gerencie sua identidade Telegram, preferências de tema e conciliação
            manual do saldo total.
          </p>
        </div>

        {error && <ApiErrorBanner message={error} onRetry={loadData} />}

        {msg && (
          <div
            role="status"
            className="rounded-[10px] border border-[var(--fin-positive)]/40 bg-[var(--fin-positive-soft)] px-4 py-3 text-xs font-medium text-[var(--fin-positive)]"
          >
            {msg}
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Column (6 cols): Telegram Identity + Profile Form + Appearance & Session */}
          <div className="space-y-5 lg:col-span-6">
            {/* Telegram Identity Card */}
            <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[var(--accent-primary)]/50 bg-[var(--accent-soft)] text-base font-semibold text-[var(--accent-text)]">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      {displayName}
                    </h2>
                    <span className="inline-flex items-center gap-1.5 rounded-[5px] bg-[var(--fin-positive-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--fin-positive)]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--fin-positive)]" />
                      Telegram verificado
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {session?.username
                      ? `@${session.username}`
                      : "Conta vinculada via Telegram"}
                  </p>

                  {usuario && (
                    <div className="mt-3 flex items-center justify-between rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs tabular-nums">
                      <span className="text-[var(--text-tertiary)]">
                        ID Telegram (somente leitura)
                      </span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {usuario.id_telegram}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Profile Name Form */}
            <form
              onSubmit={handleUpdateName}
              className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
            >
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Dados do perfil
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">
                  Atualize o nome de exibição usado na interface e nos
                  relatórios.
                </p>
              </div>

              <div>
                <label
                  htmlFor="perfil-nome"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Nome de exibição
                </label>
                <input
                  id="perfil-nome"
                  type="text"
                  required
                  maxLength={255}
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-[var(--text-tertiary)]">
                  Altera apenas o nome exibido, sem afetar saldos ou histórico.
                </span>
                <button
                  type="submit"
                  disabled={savingNome}
                  className="h-9 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] disabled:opacity-50"
                >
                  {savingNome ? "Salvando…" : "Salvar nome"}
                </button>
              </div>
            </form>

            {/* Appearance & Session */}
            <section className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                Aparência e sessão
              </h2>

              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Tema da interface
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-tertiary)]">
                    Ardósia Mineral (escuro) ou Papel Calandrado (claro).
                  </p>
                </div>

                <div className="inline-flex rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
                  <button
                    type="button"
                    onClick={() => setTheme("dark")}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-[4px] px-3 text-xs font-medium transition-colors ${
                      theme === "dark"
                        ? "border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5" />
                    Escuro
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme("light")}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-[4px] px-3 text-xs font-medium transition-colors ${
                      theme === "light"
                        ? "border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5" />
                    Claro
                  </button>
                </div>
              </div>

              <div className="border-b border-[var(--border-subtle)] pb-4">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Sessão ativa
                  </p>
                  <span className="rounded-[4px] bg-[var(--fin-positive-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--fin-positive)]">
                    Autenticada
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                  Cookie HttpOnly assinado · Validação HMAC-SHA256 · Fuso{" "}
                  {resumo?.fuso_horario || "America/Sao_Paulo"}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Encerrar sessão neste navegador
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-tertiary)]">
                    Remove o cookie local sem alterar dados da conta.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="h-9 rounded-[6px] border border-[var(--fin-negative)]/50 bg-[var(--fin-negative-soft)] px-4 text-xs font-semibold text-[var(--fin-negative)] transition-colors hover:border-[var(--fin-negative)]"
                >
                  Sair da conta
                </button>
              </div>
            </section>
          </div>

          {/* Right Column (6 cols): Ajustar Saldo Total (Board 08) */}
          <div className="lg:col-span-6">
            <form
              onSubmit={handleAdjustBalance}
              className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
            >
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Ajuste de saldo total
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">
                  Concilie o valor real em conta com o saldo consolidado do
                  Sorg.
                </p>
              </div>

              <div className="grid grid-cols-2 divide-x divide-[var(--border-subtle)] rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 tabular-nums">
                <div className="pr-3">
                  <span className="block text-[11px] text-[var(--text-tertiary)]">
                    Saldo total atual
                  </span>
                  <span className="mt-0.5 block text-lg font-semibold text-[var(--text-primary)]">
                    {formatBRL(currentTotal)}
                  </span>
                </div>
                <div className="pl-3">
                  <span className="block text-[11px] text-[var(--text-tertiary)]">
                    Saldo livre atual (após provisão)
                  </span>
                  <span className="mt-0.5 block text-lg font-semibold text-[var(--accent-primary)]">
                    {formatBRL(currentFree)}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="ajuste-novo-saldo"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Novo saldo total (R$)
                </label>
                <div className="mt-1.5 flex h-12 items-center rounded-[6px] border border-[var(--accent-primary)] bg-[var(--bg-input)] px-3.5">
                  <span className="mr-2 text-sm font-medium text-[var(--text-tertiary)]">
                    R$
                  </span>
                  <input
                    id="ajuste-novo-saldo"
                    type="text"
                    inputMode="decimal"
                    required
                    value={novoSaldoStr}
                    onChange={(e) => setNovoSaldoStr(e.target.value)}
                    className="w-full bg-transparent text-xl font-semibold text-[var(--text-primary)] tabular-nums outline-none"
                  />
                  <span className="ml-2 text-[11px] font-medium text-[var(--text-tertiary)]">
                    BRL
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="ajuste-motivo"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Motivo (opcional)
                </label>
                <input
                  id="ajuste-motivo"
                  type="text"
                  maxLength={255}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: Conciliação extrato bancário"
                  className="mt-1.5 h-10 w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                />
              </div>

              {parsedNewSaldo !== null && (
                <div className="flex items-center justify-between rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs tabular-nums">
                  <div>
                    <span className="block text-[11px] text-[var(--text-tertiary)]">
                      Diferença calculada
                    </span>
                    <span
                      className={`mt-0.5 block text-sm font-semibold ${
                        deltaCentavos > 0
                          ? "text-[var(--fin-positive)]"
                          : deltaCentavos < 0
                            ? "text-[var(--fin-negative)]"
                            : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {formatBRL(deltaCentavos, { signed: true })}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[11px] text-[var(--text-tertiary)]">
                      Novo saldo livre estimado
                    </span>
                    <span className="mt-0.5 block text-sm font-semibold text-[var(--text-primary)]">
                      {formatBRL(estimatedNewFree)}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs text-[var(--text-secondary)]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]" />
                <span>
                  Registra automaticamente um lançamento MENSAL na categoria
                  &ldquo;Ajuste de Saldo&rdquo;.
                </span>
              </div>

              <button
                type="submit"
                disabled={savingSaldo}
                className="h-11 w-full rounded-[6px] bg-[var(--accent-primary)] text-[13px] font-semibold text-[var(--accent-on-solid)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {savingSaldo ? "Aplicando ajuste…" : "Aplicar ajuste de saldo"}
              </button>
            </form>
          </div>
        </div>
      </div>

      <LancamentoDrawer
        open={quickLaunchOpen}
        resumo={resumo}
        onClose={() => setQuickLaunchOpen(false)}
        onSaved={loadData}
      />
    </AppShell>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SorgMark } from "@/components/SorgMark";
import { formatBRL, reaisToCentavos } from "@/lib/money";

export default function OnboardingPage() {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [username, setUsername] = useState<string | undefined>(undefined);
  const [saldoStr, setSaldoStr] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json().catch(() => null))
      .then((d) => {
        if (!d?.selfRegistrationEnabled) {
          router.replace("/acesso-restrito");
          return;
        }
        if (!d?.authenticated) {
          router.replace("/login");
          return;
        }
        if (d.session?.nome) setNome(d.session.nome);
        if (d.session?.username) setUsername(d.session.username);
        setAllowed(true);
      })
      .catch(() => {
        router.replace("/acesso-restrito");
      });
  }, [router]);

  if (!allowed) {
    return <div className="min-h-screen bg-[var(--bg-canvas)]" />;
  }

  let parsedSaldo = 0;
  if (saldoStr.trim()) {
    try {
      parsedSaldo = reaisToCentavos(saldoStr);
    } catch {
      parsedSaldo = 0;
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    let saldoCentavos: number | undefined;
    if (saldoStr.trim()) {
      try {
        saldoCentavos = reaisToCentavos(saldoStr);
      } catch (err) {
        setError((err as Error).message);
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/usuario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: nome.trim(),
          ...(saldoCentavos !== undefined
            ? { saldo_total_centavos: saldoCentavos }
            : {}),
        }),
      });
      const data = await res.json();
      if (res.status === 409) {
        router.replace("/");
        return;
      }
      if (!res.ok) throw new Error(data.error || "Erro ao criar conta");
      router.replace("/");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSwitchAccount() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Minimal Topbar (Board 07) */}
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-[60px] max-w-[1380px] items-center justify-between px-4 sm:px-8">
          <SorgMark />
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--fin-positive)]/35 bg-[var(--fin-positive-soft)] px-3 py-1 text-xs font-medium text-[var(--fin-positive)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--fin-positive)]" />
            {username ? `@${username}` : "Conta"} · Telegram verificado
          </span>
        </div>
      </header>

      <main className="mx-auto my-auto w-full max-w-[540px] px-4 py-10">
        <p className="mb-3 text-center text-xs font-medium text-[var(--accent-primary)]">
          Primeiro acesso
        </p>

        <div className="relative overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[2px] bg-[var(--accent-primary)]"
          />

          <h1 className="font-serif-editorial text-[28px] font-medium tracking-[-0.02em] text-[var(--text-primary)]">
            Configuração inicial
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Defina seu nome de exibição e o saldo total atual em conta para
            calibrar o Cockpit.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="onboarding-nome"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Nome
              </label>
              <input
                id="onboarding-nome"
                type="text"
                required
                maxLength={255}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Seu nome"
                className="mt-1.5 h-10 w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3.5 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />
              <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                Sincronizado do seu perfil Telegram
              </p>
            </div>

            <div>
              <label
                htmlFor="onboarding-saldo"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Saldo total atual (R$)
              </label>
              <div className="mt-1.5 flex h-14 items-center rounded-[8px] border border-[var(--accent-primary)] bg-[var(--bg-input)] px-4">
                <span className="mr-2.5 text-base font-medium text-[var(--text-tertiary)]">
                  R$
                </span>
                <input
                  id="onboarding-saldo"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={saldoStr}
                  onChange={(e) => setSaldoStr(e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-transparent text-2xl font-semibold text-[var(--text-primary)] tabular-nums outline-none placeholder:text-[var(--text-tertiary)]/50"
                />
                <span className="ml-2 text-xs font-medium text-[var(--text-tertiary)]">
                  BRL
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                Considere apenas o dinheiro disponível hoje. Compromissos
                futuros serão descontados à parte.
              </p>
            </div>

            {/* Princípio da Prudência Diagram Box (Board 07) */}
            <div className="rounded-[8px] border border-[var(--border-subtle)] border-l-2 border-l-[var(--accent-primary)] bg-[var(--bg-elevated)] p-4">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Como funciona o Princípio da Prudência
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                O Sorg separa automaticamente o dinheiro comprometido com contas
                fixas e parcelas do valor livre para uso no dia a dia:
              </p>

              <div className="mt-3 grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1.5 text-center text-[11px] tabular-nums">
                <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-2">
                  <span className="block text-[10px] text-[var(--text-tertiary)]">
                    Saldo total
                  </span>
                  <strong className="font-semibold text-[var(--text-primary)]">
                    {formatBRL(parsedSaldo)}
                  </strong>
                </div>
                <span className="font-semibold text-[var(--text-tertiary)]">
                  −
                </span>
                <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-2">
                  <span className="block text-[10px] text-[var(--text-tertiary)]">
                    Provisões
                  </span>
                  <strong className="font-semibold text-[var(--fin-warning)]">
                    Compromissos
                  </strong>
                </div>
                <span className="font-semibold text-[var(--text-tertiary)]">
                  =
                </span>
                <div className="rounded-[6px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-2 py-2">
                  <span className="block text-[10px] text-[var(--accent-text)]">
                    Saldo livre
                  </span>
                  <strong className="font-semibold text-[var(--text-primary)]">
                    Base da cota
                  </strong>
                </div>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-[6px] border border-[var(--fin-negative)]/40 bg-[var(--fin-negative-soft)] p-3 text-xs font-medium text-[var(--fin-negative)]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="h-11 w-full rounded-[6px] bg-[var(--accent-primary)] text-[13px] font-semibold text-[var(--accent-on-solid)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {saving ? "Criando conta…" : "Criar conta e abrir Cockpit"}
            </button>

            <p className="text-center text-[11px] text-[var(--text-tertiary)]">
              Você poderá ajustar seu saldo e cadastrar compromissos depois.
            </p>
          </form>
        </div>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={handleSwitchAccount}
            className="text-xs text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:underline"
          >
            {username ? `Não é @${username}? ` : ""}Sair e trocar conta
          </button>
        </div>
      </main>
    </div>
  );
}

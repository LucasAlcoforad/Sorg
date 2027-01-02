"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { SorgMark } from "@/components/SorgMark";

declare global {
  interface Window {
    onTelegramAuth?: (user: Record<string, unknown>) => void;
  }
}

export default function LoginPage() {
  const router = useRouter();
  const widgetRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [devBypass, setDevBypass] = useState(false);
  const [selfRegistrationEnabled, setSelfRegistrationEnabled] = useState(false);
  const [devUserId, setDevUserId] = useState("");

  const botUsername = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || "";

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d) => {
        if (d?.authenticated) router.replace("/");
        if (d?.devBypassEnabled) setDevBypass(true);
        if (d?.selfRegistrationEnabled) setSelfRegistrationEnabled(true);
      })
      .catch(() => {});
  }, [router]);

  async function handleDevLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/dev-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telegramId: Number(devUserId) }),
      });
      const data = await res.json();
      if (res.status === 403 && data?.code === "USER_NOT_REGISTERED") {
        router.replace("/acesso-restrito");
        return;
      }
      if (!res.ok) throw new Error(data.error || "Falha no login local");
      router.replace(data.needsOnboarding ? "/onboarding" : "/");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    window.onTelegramAuth = async (user) => {
      setError(null);
      setLoading(true);
      try {
        const res = await fetch("/api/auth/telegram", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(user),
        });
        const data = await res.json();
        if (res.status === 403 && data?.code === "USER_NOT_REGISTERED") {
          router.replace("/acesso-restrito");
          return;
        }
        if (!res.ok)
          throw new Error(data.error || "Falha na autenticação Telegram");
        router.replace(data.needsOnboarding ? "/onboarding" : "/");
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    };

    if (widgetRef.current && botUsername) {
      widgetRef.current.innerHTML = "";
      const script = document.createElement("script");
      script.src = "https://telegram.org/js/telegram-widget.js?22";
      script.async = true;
      script.setAttribute("data-telegram-login", botUsername);
      script.setAttribute("data-size", "large");
      script.setAttribute("data-radius", "6");
      script.setAttribute("data-onauth", "onTelegramAuth(user)");
      script.setAttribute("data-request-access", "write");
      widgetRef.current.appendChild(script);
    }

    return () => {
      delete window.onTelegramAuth;
    };
  }, [botUsername, router]);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:grid lg:grid-cols-12">
      {/* Left Editorial Positioning Panel (Board 06 — 7 cols) */}
      <section className="relative flex flex-col justify-between overflow-hidden border-b border-[var(--border-subtle)] px-6 py-10 sm:px-12 lg:col-span-7 lg:border-r lg:border-b-0 lg:px-16 lg:py-14">
        {/* Subtle technical chart background motif */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 320"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-64 w-full opacity-25"
          preserveAspectRatio="none"
        >
          <line
            x1="0"
            y1="80"
            x2="800"
            y2="80"
            stroke="var(--border-subtle)"
            strokeWidth="1"
          />
          <line
            x1="0"
            y1="160"
            x2="800"
            y2="160"
            stroke="var(--border-subtle)"
            strokeWidth="1"
          />
          <line
            x1="0"
            y1="240"
            x2="800"
            y2="240"
            stroke="var(--border-subtle)"
            strokeWidth="1"
          />
          <polyline
            fill="none"
            stroke="var(--accent-primary)"
            strokeWidth="1.5"
            points="0,280 140,250 260,185 410,198 530,118 670,136 800,64"
          />
          <circle
            cx="530"
            cy="118"
            r="4"
            fill="var(--bg-canvas)"
            stroke="var(--accent-primary)"
            strokeWidth="1.5"
          />
        </svg>

        <div className="relative">
          <SorgMark size={26} />
        </div>

        <div className="relative my-12 max-w-xl lg:my-0">
          <h1 className="font-serif-editorial text-3xl leading-[1.18] font-medium tracking-[-0.02em] text-[var(--text-primary)] sm:text-[40px]">
            Clareza patrimonial e disciplina diária, sem ruído.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
            Acompanhe saldo livre, provisões futuras, cota diária e extrato
            consolidado em um único terminal financeiro conectado ao seu
            Telegram.
          </p>

          <div className="mt-9 space-y-5">
            <div className="border-l-2 border-[var(--accent-primary)] pl-4">
              <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                Sincronizado via Telegram
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Registre gastos e receitas no bot e visualize o impacto
                instantâneo no cockpit web.
              </p>
            </div>

            <div className="border-l-2 border-[var(--fin-positive)] pl-4">
              <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                Saldo livre pelo Princípio da Prudência
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Separação automática entre saldo total, provisões futuras do mês
                e saldo livre disponível.
              </p>
            </div>

            <div className="border-l-2 border-[var(--fin-warning)] pl-4">
              <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                Análises e extrato em tempo real
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Evolução diária do caixa, distribuição por categoria e
                categorização inline em um só lugar.
              </p>
            </div>
          </div>
        </div>

        <p className="relative text-xs text-[var(--text-tertiary)]">
          Sorg Financial Cockpit · Sessão segura sem senha
        </p>
      </section>

      {/* Right Authentication Card (Board 06 — 5 cols) */}
      <section className="flex items-center justify-center px-6 py-12 lg:col-span-5 lg:px-12">
        <div className="w-full max-w-[420px]">
          <div className="relative overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 sm:p-8">
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-[2px] bg-[var(--accent-primary)]"
            />

            <h2 className="text-xl font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
              Acessar sua conta
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              Entre com sua conta Telegram vinculada ao bot para abrir seu
              cockpit financeiro.
            </p>

            {/* Official Telegram Login Widget Mount */}
            <div className="mt-6 flex min-h-[54px] flex-col items-center justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              {botUsername ? (
                <div ref={widgetRef} />
              ) : (
                <p className="text-center text-xs text-[var(--fin-warning)]">
                  Configure{" "}
                  <code className="rounded bg-[var(--bg-subtle)] px-1 py-0.5">
                    NEXT_PUBLIC_TELEGRAM_BOT_USERNAME
                  </code>{" "}
                  no arquivo <code>.env</code> para renderizar o Telegram Login
                  Widget.
                </p>
              )}
              {loading && (
                <p className="mt-2 text-xs text-[var(--accent-primary)]">
                  Verificando assinatura criptográfica…
                </p>
              )}
            </div>

            {devBypass && (
              <form
                onSubmit={handleDevLogin}
                className="mt-4 space-y-2.5 rounded-[8px] border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] p-3.5"
              >
                <p className="text-xs font-semibold text-[var(--accent-text)]">
                  Acesso local de desenvolvimento
                </p>
                <input
                  type="number"
                  min={1}
                  required
                  value={devUserId}
                  onChange={(e) => setDevUserId(e.target.value)}
                  placeholder="ID Telegram no banco (id_telegram)"
                  aria-label="ID Telegram para login local"
                  className="h-9 w-full rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-primary)] tabular-nums outline-none focus:border-[var(--accent-primary)]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="h-9 w-full rounded-[6px] bg-[var(--accent-primary)] text-xs font-semibold text-[var(--accent-on-solid)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {loading ? "Entrando…" : "Entrar com ID local"}
                </button>
              </form>
            )}

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-[6px] border border-[var(--fin-negative)]/40 bg-[var(--fin-negative-soft)] p-3 text-xs font-medium text-[var(--fin-negative)]"
              >
                {error}
              </div>
            )}

            {/* Security Transparency Box */}
            <div className="mt-5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <ShieldCheck className="h-4 w-4 text-[var(--fin-positive)]" />
                <span>Autenticação verificada no servidor</span>
              </div>
              <ul className="mt-2.5 space-y-1.5 text-[11px] text-[var(--text-secondary)]">
                <li>
                  • Assinatura criptográfica HMAC-SHA256 validada pelo BFF
                </li>
                <li>
                  • Sessão isolada em cookie HttpOnly com expiração em 24 horas
                </li>
                <li>
                  • Nenhuma senha armazenada e nenhum segredo exposto no
                  navegador
                </li>
              </ul>
            </div>

            {/* Access Policy Hint */}
            <div className="mt-3.5 rounded-[8px] border border-[var(--accent-primary)]/35 bg-[var(--accent-soft)] p-3.5 text-[11px]">
              {selfRegistrationEnabled ? (
                <>
                  <p className="font-semibold text-[var(--accent-text)]">
                    Primeiro acesso?
                  </p>
                  <p className="mt-0.5 leading-relaxed text-[var(--text-secondary)]">
                    Após entrar com o Telegram, você será direcionado
                    automaticamente para a configuração inicial do saldo.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-semibold text-[var(--accent-text)]">
                    Acesso restrito
                  </p>
                  <p className="mt-0.5 leading-relaxed text-[var(--text-secondary)]">
                    Apenas contas Telegram previamente cadastradas pelo
                    moderador do sistema possuem acesso ao cockpit.
                  </p>
                </>
              )}
            </div>
          </div>

          {botUsername && (
            <p className="mt-4 text-center text-[11px] text-[var(--text-tertiary)]">
              Vinculado ao bot @{botUsername}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

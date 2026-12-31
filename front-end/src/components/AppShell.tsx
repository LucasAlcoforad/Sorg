"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { SorgMark } from "./SorgMark";
import { ThemeToggle } from "./ThemeToggle";
import { ResumoDiarioResponse } from "@/lib/grpc-types";
import { formatBRL, getQuotaHealth } from "@/lib/money";

interface Props {
  children: React.ReactNode;
  userName?: string;
  userHandle?: string;
  resumo?: ResumoDiarioResponse | null;
  onQuickAdd?: () => void;
}

const NAV_ITEMS = [
  { href: "/", label: "Cockpit" },
  { href: "/compromissos", label: "Compromissos" },
];

export function AppShell({
  children,
  userName = "Conta",
  resumo: externalResumo,
  onQuickAdd,
}: Props) {
  const pathname = usePathname();
  const [internalResumo, setInternalResumo] =
    useState<ResumoDiarioResponse | null>(null);
  const [quotaOpen, setQuotaOpen] = useState(false);

  const resumo = externalResumo !== undefined ? externalResumo : internalResumo;

  useEffect(() => {
    if (externalResumo !== undefined) return;
    let active = true;
    fetch("/api/resumo")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setInternalResumo(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [externalResumo]);

  // Global keyboard shortcut "N" for quick transaction launch
  useEffect(() => {
    if (!onQuickAdd) return;
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key.toLowerCase() !== "n" ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      onQuickAdd?.();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onQuickAdd]);

  const initials =
    userName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("") || "SG";

  const firstName = userName.split(" ")[0] || "Conta";

  const quota = resumo
    ? getQuotaHealth(
        resumo.cota_diaria_base_centavos,
        resumo.saldo_diario_restante_hoje_centavos,
        resumo.total_gasto_hoje_centavos
      )
    : null;

  const dotColor =
    quota?.state === "red"
      ? "var(--fin-negative)"
      : quota?.state === "amber"
        ? "var(--fin-warning)"
        : "var(--fin-positive)";

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Topbar Horizontal — Sorg 01 */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          {/* Left: Brand + Primary Navigation */}
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="rounded-[6px] py-1 transition-opacity hover:opacity-90"
            >
              <SorgMark />
            </Link>

            <span
              aria-hidden="true"
              className="hidden h-5 w-px bg-[var(--border-subtle)] md:block"
            />

            <nav
              aria-label="Navegação principal"
              className="hidden items-center gap-1 md:flex"
            >
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex h-[60px] items-center px-3 text-[13px] font-medium transition-colors ${
                      active
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {item.label}
                    {active && (
                      <span className="absolute inset-x-3 bottom-0 h-[2px] rounded-t-full bg-[var(--accent-primary)]" />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: Discrete Daily Quota Widget + Quick Launch + Theme + Account */}
          <div className="flex items-center gap-2.5">
            {resumo && quota && (
              <div className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => setQuotaOpen((v) => !v)}
                  aria-expanded={quotaOpen}
                  aria-label="Detalhes da cota diária de hoje"
                  className="flex h-[34px] items-center gap-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs transition-colors hover:border-[var(--border-strong)]"
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                  <span className="text-[var(--text-secondary)]">
                    Cota hoje
                  </span>
                  <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                    {formatBRL(resumo.saldo_diario_restante_hoje_centavos)}
                  </span>
                  <span className="hidden text-[var(--text-tertiary)] tabular-nums lg:inline">
                    de {formatBRL(resumo.cota_diaria_base_centavos)}
                  </span>
                  <span className="hidden h-1 w-12 overflow-hidden rounded-full bg-[var(--bg-subtle)] md:inline-block">
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${Math.max(6, 100 - quota.barPercent)}%`,
                        backgroundColor: dotColor,
                      }}
                    />
                  </span>
                </button>

                {quotaOpen && (
                  <div className="absolute top-11 right-0 z-40 w-72 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3.5 text-xs shadow-xl">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--text-primary)]">
                        Cota diária de hoje
                      </span>
                      <span
                        className="rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium"
                        style={{
                          color: dotColor,
                          backgroundColor:
                            quota.state === "red"
                              ? "var(--fin-negative-soft)"
                              : quota.state === "amber"
                                ? "var(--fin-warning-soft)"
                                : "var(--fin-positive-soft)",
                        }}
                      >
                        {quota.label}
                      </span>
                    </div>
                    <div className="mt-3 space-y-1.5 border-t border-[var(--border-subtle)] pt-2.5 text-[var(--text-secondary)] tabular-nums">
                      <div className="flex justify-between">
                        <span>Cota base de abertura</span>
                        <span className="font-medium text-[var(--text-primary)]">
                          {formatBRL(resumo.cota_diaria_base_centavos)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Gasto diário hoje</span>
                        <span className="font-medium text-[var(--fin-negative)]">
                          -{formatBRL(resumo.total_gasto_hoje_centavos)}
                        </span>
                      </div>
                      {resumo.total_ganho_hoje_centavos > 0 && (
                        <div className="flex justify-between">
                          <span>Entradas diárias hoje</span>
                          <span className="font-medium text-[var(--fin-positive)]">
                            +{formatBRL(resumo.total_ganho_hoje_centavos)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-[var(--border-subtle)] pt-1.5">
                        <span>Disponível hoje</span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {formatBRL(
                            resumo.saldo_diario_restante_hoje_centavos
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between text-[11px] text-[var(--text-tertiary)]">
                        <span>Ciclo restante</span>
                        <span>{resumo.dias_restantes_mes} dias no mês</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {onQuickAdd && (
              <button
                type="button"
                onClick={onQuickAdd}
                className="hidden h-[34px] items-center gap-2 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] md:inline-flex"
              >
                <Plus className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span>Lançar</span>
                <kbd className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-sans text-[10px] font-medium text-[var(--text-tertiary)]">
                  N
                </kbd>
              </button>
            )}

            <ThemeToggle />

            <Link
              href="/perfil"
              aria-current={pathname === "/perfil" ? "page" : undefined}
              aria-label="Perfil e ajuste de saldo"
              className={`flex items-center gap-2 rounded-[6px] px-2 py-1 text-xs transition-colors ${
                pathname === "/perfil"
                  ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--accent-primary)]/50 bg-[var(--accent-soft)] text-[11px] font-semibold text-[var(--accent-text)]">
                {initials}
              </span>
              <span className="hidden font-medium lg:inline">{firstName}</span>
            </Link>
          </div>
        </div>

        {/* Mobile Segmented Navigation (Board 05) */}
        <div className="border-t border-[var(--border-subtle)] px-4 py-2 md:hidden">
          <nav
            aria-label="Navegação mobile"
            className="grid grid-cols-2 gap-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
          >
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-9 items-center justify-center rounded-[4px] text-xs font-medium transition-colors ${
                    active
                      ? "border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Container (100% width utilization up to 1344px inner) */}
      <main className="mx-auto max-w-[1380px] px-4 pt-5 pb-24 sm:px-6 lg:px-10 lg:pt-6 lg:pb-12">
        {children}
      </main>

      {/* Mobile Fixed Bottom Action Bar (Board 05 — >= 44px touch target) */}
      {onQuickAdd && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-3 backdrop-blur-md md:hidden">
          <button
            type="button"
            onClick={onQuickAdd}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--accent-primary)] text-sm font-semibold text-[var(--accent-on-solid)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-4 w-4" />
            Novo lançamento
          </button>
        </div>
      )}
    </div>
  );
}

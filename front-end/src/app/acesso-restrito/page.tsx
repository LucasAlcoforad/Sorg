import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { SorgMark } from "@/components/SorgMark";

export default function AcessoRestritoPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Minimal Topbar (Board 10) */}
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-[60px] max-w-[1380px] items-center justify-between px-4 sm:px-8">
          <SorgMark />
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--fin-warning)]/45 bg-[var(--fin-warning-soft)] px-3.5 py-1 text-xs font-medium text-[var(--fin-warning)]">
            <span className="h-[7px] w-[7px] rounded-full bg-[var(--fin-warning)]" />
            Acesso restrito
          </span>
        </div>
      </header>

      <main className="mx-auto my-auto w-full max-w-[520px] px-4 py-10">
        <p className="mb-3 text-center text-xs font-medium text-[var(--fin-warning)]">
          Conta não vinculada
        </p>

        <div className="relative overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 sm:p-9">
          <span
            aria-hidden="true"
            className="absolute inset-x-6 top-0 h-[2px] bg-[var(--fin-warning)]"
          />

          <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-[var(--fin-warning)]/40 bg-[var(--fin-warning-soft)] text-[var(--fin-warning)]">
            <ShieldAlert className="h-[22px] w-[22px]" strokeWidth={1.8} />
          </div>

          <h1 className="font-serif-editorial mt-5 text-[28px] leading-[1.2] font-medium tracking-[-0.02em] text-[var(--text-primary)]">
            Cadastro não realizado
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            Não encontramos um cadastro vinculado ao seu ID do Telegram. Favor
            contactar o moderador do sistema para liberar seu acesso.
          </p>

          <hr className="my-6 border-[var(--border-subtle)]" />

          <Link
            href="/login"
            className="flex h-11 w-full items-center justify-center rounded-[6px] bg-[var(--accent-primary)] text-[13px] font-semibold text-[var(--accent-on-solid)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            Voltar para o login
          </Link>
        </div>

        <p className="mt-6 text-center text-xs text-[var(--text-tertiary)]">
          Sorg Financial Cockpit · Acesso exclusivo para contas cadastradas
        </p>
      </main>
    </div>
  );
}

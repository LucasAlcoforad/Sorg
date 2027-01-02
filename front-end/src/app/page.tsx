"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ApiErrorBanner } from "@/components/ApiErrorBanner";
import { PeriodToolbar } from "@/components/PeriodToolbar";
import { KpiStrip } from "@/components/KpiStrip";
import { MainAnalyticsChart } from "@/components/MainAnalyticsChart";
import { CategoryDonutPanel } from "@/components/CategoryDonutPanel";
import { StatementSection } from "@/components/StatementSection";
import { UpcomingCommitmentsCard } from "@/components/UpcomingCommitmentsCard";
import { LancamentoDrawer } from "@/components/LancamentoDrawer";
import {
  AnalisePeriodoResponse,
  CompromissoResponse,
  LancamentoResponse,
  ListarLancamentosResponse,
  ResumoDiarioResponse,
} from "@/lib/grpc-types";
import {
  buildCockpitQuery,
  CockpitFilters,
  getTodaySaoPaulo,
  parseCockpitFilters,
  resolvePeriodRange,
} from "@/lib/period";

function CockpitContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const todayIso = useMemo(() => getTodaySaoPaulo(), []);

  const filters = useMemo(
    () =>
      parseCockpitFilters(
        new URLSearchParams(searchParams.toString()),
        todayIso
      ),
    [searchParams, todayIso]
  );

  const periodRange = useMemo(
    () => resolvePeriodRange(filters, todayIso),
    [filters, todayIso]
  );

  const [session, setSession] = useState<{
    nome: string;
    username?: string;
  } | null>(null);
  const [resumo, setResumo] = useState<ResumoDiarioResponse | null>(null);
  const [analise, setAnalise] = useState<AnalisePeriodoResponse | null>(null);
  const [extrato, setExtrato] = useState<ListarLancamentosResponse | null>(
    null
  );
  const [compromissos, setCompromissos] = useState<CompromissoResponse[]>([]);

  const [loadingCore, setLoadingCore] = useState(true);
  const [loadingStatement, setLoadingStatement] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<LancamentoResponse | null>(
    null
  );

  const updateFilters = useCallback(
    (patch: Partial<CockpitFilters>) => {
      const next: CockpitFilters = { ...filters, ...patch };
      const qs = buildCockpitQuery(next, todayIso);
      router.replace(qs ? `/?${qs}` : "/", { scroll: false });
    },
    [filters, router, todayIso]
  );

  const resetChildFilters = useCallback(() => {
    updateFilters({
      dia: "",
      categoria: "",
      semCategoria: false,
      fluxo: "",
      frequencia: "",
      busca: "",
      page: 0,
    });
  }, [updateFilters]);

  // 1. Load Core Cockpit state: Session + Daily Summary + Period Analytics + Active Commitments
  const loadCoreData = useCallback(async () => {
    if (filters.preset === "custom" && (!filters.inicio || !filters.fim)) {
      return;
    }

    setLoadingCore(true);
    setError(null);
    try {
      const anaQs = new URLSearchParams({
        data_inicio: periodRange.data_inicio,
        data_fim: periodRange.data_fim,
      });

      const [sessRes, resResumo, resAnalise, resComp] = await Promise.all([
        fetch("/api/auth/session"),
        fetch("/api/resumo"),
        fetch(`/api/analises?${anaQs.toString()}`),
        fetch("/api/compromissos?ativo=true&incluir_inativos=false"),
      ]);

      if (sessRes.status === 401 || resResumo.status === 401) {
        router.replace("/login");
        return;
      }
      const sessData = await sessRes.json();
      if (resResumo.status === 404) {
        if (sessData?.selfRegistrationEnabled) {
          router.replace("/onboarding");
        } else {
          await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
          router.replace("/acesso-restrito");
        }
        return;
      }
      if (!resResumo.ok) {
        const errBody = await resResumo.json().catch(() => ({}));
        throw new Error(
          errBody.error || "Não foi possível carregar os dados do cockpit."
        );
      }

      setSession(sessData.session);
      setResumo(await resResumo.json());

      if (resAnalise.ok) {
        setAnalise(await resAnalise.json());
      }
      if (resComp.ok) {
        const compData = await resComp.json();
        setCompromissos(compData.compromissos || []);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingCore(false);
    }
  }, [
    filters.preset,
    filters.inicio,
    filters.fim,
    periodRange.data_inicio,
    periodRange.data_fim,
    router,
  ]);

  // 2. Load Cross-Filtered Statement
  const loadStatementData = useCallback(async () => {
    if (filters.preset === "custom" && (!filters.inicio || !filters.fim)) {
      return;
    }

    setLoadingStatement(true);
    try {
      const qs = new URLSearchParams();
      const start = filters.dia || periodRange.data_inicio;
      const end = filters.dia || periodRange.data_fim;
      qs.set("data_inicio", start);
      qs.set("data_fim", end);

      if (filters.fluxo) qs.set("tipo_fluxo", filters.fluxo);
      if (filters.frequencia) qs.set("frequencia", filters.frequencia);
      if (filters.semCategoria) {
        qs.set("sem_categoria", "true");
      } else if (filters.categoria) {
        qs.set("categoria", filters.categoria);
      }
      if (filters.busca.trim()) qs.set("busca", filters.busca.trim());
      qs.set("page", String(filters.page));
      qs.set("size", "20");

      const res = await fetch(`/api/lancamentos?${qs.toString()}`);
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (res.ok) {
        setExtrato(await res.json());
      }
    } finally {
      setLoadingStatement(false);
    }
  }, [
    filters.preset,
    filters.inicio,
    filters.fim,
    filters.dia,
    filters.fluxo,
    filters.frequencia,
    filters.semCategoria,
    filters.categoria,
    filters.busca,
    filters.page,
    periodRange.data_inicio,
    periodRange.data_fim,
    router,
  ]);

  const reloadAll = useCallback(() => {
    loadCoreData();
    loadStatementData();
  }, [loadCoreData, loadStatementData]);

  useEffect(() => {
    loadCoreData();
  }, [loadCoreData]);

  useEffect(() => {
    loadStatementData();
  }, [loadStatementData]);

  async function handleDeleteLancamento(id: number) {
    if (
      !confirm(
        "Excluir este lançamento? Os saldos serão recalculados automaticamente."
      )
    ) {
      return;
    }
    const res = await fetch(`/api/lancamentos/${id}`, { method: "DELETE" });
    if (res.ok) reloadAll();
  }

  const knownCategories = useMemo(() => {
    const names: string[] = [];
    for (const f of analise?.fontes_saida ?? []) {
      if (f.categoria) names.push(f.categoria);
    }
    for (const f of analise?.fontes_entrada ?? []) {
      if (f.categoria) names.push(f.categoria);
    }
    return Array.from(new Set(names));
  }, [analise]);

  const uncategorizedCountHint = useMemo(() => {
    let count = 0;
    for (const f of analise?.fontes_saida ?? []) {
      if (!f.categoria || f.categoria.toLowerCase() === "sem categoria") {
        count += f.quantidade || 0;
      }
    }
    for (const f of analise?.fontes_entrada ?? []) {
      if (!f.categoria || f.categoria.toLowerCase() === "sem categoria") {
        count += f.quantidade || 0;
      }
    }
    return count;
  }, [analise]);

  return (
    <AppShell
      userName={session?.nome}
      userHandle={session?.username}
      resumo={resumo}
      onQuickAdd={() => {
        setEditingItem(null);
        setDrawerOpen(true);
      }}
    >
      <div className="space-y-4">
        {/* 1. Global Period Bar */}
        <PeriodToolbar
          filters={filters}
          rangeLabel={periodRange.label}
          dataReferencia={resumo?.data_referencia}
          onUpdate={updateFilters}
        />

        {error && <ApiErrorBanner message={error} onRetry={reloadAll} />}

        {/* 2. Continuous Patrimonial & Flow KPI Strip */}
        {loadingCore && !resumo ? (
          <div className="h-40 animate-pulse rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
        ) : (
          resumo && <KpiStrip resumo={resumo} analise={analise} />
        )}

        {/* 3. Dual Analytical Stage (7/12 Main Multi-View Chart + 5/12 Copilot Donut) */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <MainAnalyticsChart
              analise={analise}
              activeDay={filters.dia}
              onSelectDay={(isoDate) =>
                updateFilters({ dia: isoDate, page: 0 })
              }
            />
          </div>
          <div className="lg:col-span-5">
            <CategoryDonutPanel
              analise={analise}
              activeCategory={filters.categoria}
              semCategoriaActive={filters.semCategoria}
              onSelectCategory={(cat) =>
                updateFilters({
                  categoria: cat,
                  semCategoria: false,
                  page: 0,
                })
              }
              onToggleSemCategoria={() =>
                updateFilters({
                  semCategoria: !filters.semCategoria,
                  categoria: "",
                  page: 0,
                })
              }
            />
          </div>
        </div>

        {/* 4. Operational Base (8/12 Day-Grouped Statement + 4/12 Upcoming Commitments) */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <StatementSection
              data={extrato}
              loading={loadingStatement}
              filters={filters}
              knownCategories={knownCategories}
              uncategorizedCountHint={uncategorizedCountHint}
              onUpdateFilters={updateFilters}
              onResetChildFilters={resetChildFilters}
              onEdit={(item) => {
                setEditingItem(item);
                setDrawerOpen(true);
              }}
              onDelete={handleDeleteLancamento}
              onMutated={reloadAll}
            />
          </div>
          <div className="lg:col-span-4">
            <UpcomingCommitmentsCard
              compromissos={compromissos}
              resumo={resumo}
            />
          </div>
        </div>
      </div>

      <LancamentoDrawer
        open={drawerOpen}
        initial={editingItem}
        resumo={resumo}
        knownCategories={knownCategories}
        onClose={() => setDrawerOpen(false)}
        onSaved={reloadAll}
      />
    </AppShell>
  );
}

export default function CockpitPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg-canvas)] px-4 py-8 lg:px-10">
          <div className="mx-auto max-w-[1380px] space-y-4">
            <div className="h-12 animate-pulse rounded-[10px] bg-[var(--bg-surface)]" />
            <div className="h-40 animate-pulse rounded-[10px] bg-[var(--bg-surface)]" />
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="h-80 animate-pulse rounded-[10px] bg-[var(--bg-surface)] lg:col-span-7" />
              <div className="h-80 animate-pulse rounded-[10px] bg-[var(--bg-surface)] lg:col-span-5" />
            </div>
          </div>
        </div>
      }
    >
      <CockpitContent />
    </Suspense>
  );
}

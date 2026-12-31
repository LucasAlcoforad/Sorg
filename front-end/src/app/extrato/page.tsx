import { redirect } from "next/navigation";

export default async function ExtratoRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const qs = new URLSearchParams();

  if (typeof sp.data_inicio === "string" && typeof sp.data_fim === "string") {
    qs.set("periodo", "custom");
    qs.set("inicio", sp.data_inicio);
    qs.set("fim", sp.data_fim);
  }
  if (typeof sp.categoria === "string" && sp.categoria) {
    qs.set("cat", sp.categoria);
  }
  if (sp.sem_categoria === "true" || sp.sem_categoria === "1") {
    qs.set("sem_cat", "1");
  }
  if (sp.tipo_fluxo === "ENTRADA" || sp.tipo_fluxo === "SAIDA") {
    qs.set("fluxo", sp.tipo_fluxo);
  }
  if (sp.frequencia === "DIARIO" || sp.frequencia === "MENSAL") {
    qs.set("freq", sp.frequencia);
  }
  if (typeof sp.busca === "string" && sp.busca) {
    qs.set("q", sp.busca);
  }

  const target = qs.toString();
  redirect(target ? `/?${target}` : "/");
}

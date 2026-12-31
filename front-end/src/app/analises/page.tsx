import { redirect } from "next/navigation";

export default async function AnalisesRedirectPage({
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

  const target = qs.toString();
  redirect(target ? `/?${target}` : "/");
}

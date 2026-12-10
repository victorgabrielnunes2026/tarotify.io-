import "server-only";
import { db, configured } from "./supabase/server";
import { catalog } from "./catalog";
import type { Service } from "./types";
export async function getServices(): Promise<Service[]> {
  if (!configured()) return catalog;
  const client = await db();
  const { data, error } = await client
    .from("services")
    .select("*")
    .eq("active", true)
    .order("price_cents");
  if (error)
    throw new Error("Não foi possível carregar os serviços. Tente novamente.");
  return data as Service[];
}
export async function getService(slug: string) {
  return (await getServices()).find((s) => s.slug === slug);
}

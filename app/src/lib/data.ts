import "server-only";
import { configured } from "./supabase/server";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { catalog } from "./catalog";
import type { Service } from "./types";
export function publicClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}
// Per-render deduplication of public data; never shares sessions or customer data.
export const getServices = cache(async (): Promise<Service[]> => {
  if (!configured()) return catalog.filter((s) => s.active);
  const client = publicClient();
  const { data, error } = await client
    .from("services")
    .select("*")
    .eq("active", true)
    .order("price_cents");
  if (error)
    throw new Error("Não foi possível carregar os serviços. Tente novamente.");
  return data as Service[];
});
export async function getService(slug: string) {
  return (await getServices()).find((s) => s.slug === slug);
}
export type Contacts = {
  contact_email: string;
  instagram_url: string;
  tiktok_url: string;
  whatsapp: string;
};
const defaults: Contacts = {
  contact_email: "tarotify7@gmail.com",
  instagram_url: "https://www.instagram.com/tarotify__/",
  tiktok_url: "",
  whatsapp: "",
};
export const getContacts = cache(async (): Promise<Contacts> => {
  if (!configured()) return defaults;
  const { data, error } = await publicClient()
    .from("site_settings")
    .select("contact_email,instagram_url,tiktok_url,whatsapp")
    .single();
  if (error?.code === "PGRST205" || error?.code === "42P01") return defaults;
  if (error || !data) throw new Error("Não foi possível carregar os contatos.");
  return data;
});

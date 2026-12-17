import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
export function configured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
export async function db() {
  if (!configured())
    throw new Error(
      "A contratação está em configuração. Entre em contato por e-mail ou redes sociais.",
    );
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll(items) {
          try {
            items.forEach(({ name, value, options }) =>
              jar.set(name, value, options),
            );
          } catch {
            /* Server Components cannot write cookies. Proxy refreshes them. */
          }
        },
      },
    },
  );
}
export async function session() {
  const client = await db();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user)
    throw new Error("Entre na sua conta para continuar.");
  return { client, user: data.user };
}
export async function admin() {
  const s = await session();
  const { data, error } = await s.client.rpc("is_admin");
  if (error || !data) throw new Error("Acesso restrito à administração.");
  return s;
}
export async function pageSession(adminOnly = false, loginPath = "/entrar") {
  if (!configured()) return null;
  try {
    return adminOnly ? await admin() : await session();
  } catch {
    redirect(loginPath);
  }
}

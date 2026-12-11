import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;

loadEnvConfig(process.cwd(), false);
const required = ["NEXT_PUBLIC_APP_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) throw new Error(`Configure antes de publicar: ${missing.join(", ")}. Consulte docs/CLOUDFLARE.md.`);
for (const name of required.slice(0, 2)) {
  const url = new URL(process.env[name]);
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash)
    throw new Error(`${name} deve ser uma origem HTTPS sem caminho, credenciais ou parâmetros.`);
}
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!key.startsWith("sb_publishable_")) {
  let role;
  try { role = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role; } catch { /* invalid key */ }
  if (role !== "anon") throw new Error("Use somente a chave publishable (ou anon legada), nunca secret/service_role.");
}
const unsafe = Object.keys(process.env).filter((name) => name.startsWith("NEXT_PUBLIC_") && /SECRET|PASSWORD|SERVICE_ROLE|PRIVATE|TOKEN/.test(name));
if (unsafe.length) throw new Error(`Variáveis privadas com prefixo público: ${unsafe.join(", ")}. Remova-as antes de publicar.`);
console.log("Configuração pública de publicação validada. Nenhum valor de credencial foi exibido.");

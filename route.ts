import { NextResponse } from "next/server";
import { db } from "@/lib/supabase/server";
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const client = await db();
  if (code) {
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) {
      const next =
        url.searchParams.get("next") === "/entrar?recuperar=1"
          ? "/entrar?recuperar=1"
          : "/conta";
      return NextResponse.redirect(new URL(next, url.origin));
    }
  }
  return NextResponse.redirect(new URL("/entrar?erro=confirmacao", url.origin));
}

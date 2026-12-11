import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/supabase/server";
import { checkOrigin } from "@/lib/security";
const schema = z.object({
  mode: z.enum(["login", "signup", "reset", "password", "logout"]),
  email: z.email().optional(),
  password: z.string().min(10).max(128).optional(),
});
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const raw = await request.text();
    if (raw.length > 2000) throw new Error("Solicitação inválida.");
    const parsed = schema.safeParse(JSON.parse(raw));
    if (!parsed.success)
      throw new Error(
        "Use um e-mail válido e uma senha com pelo menos 10 caracteres.",
      );
    const a = parsed.data;
    const client = await db();
    const base = process.env.NEXT_PUBLIC_APP_URL || "https://tarotify.site";
    if (a.mode === "logout") {
      const { error } = await client.auth.signOut();
      if (error)
        throw new Error("Não foi possível encerrar a sessão. Tente novamente.");
      return NextResponse.json({ ok: true });
    }
    if (a.mode === "password") {
      const { data } = await client.auth.getUser();
      if (!data.user || !a.password)
        throw new Error("Abra o link de recuperação enviado ao seu e-mail.");
      const { error } = await client.auth.updateUser({ password: a.password });
      if (error) throw new Error("Não foi possível atualizar a senha.");
      return NextResponse.json({ ok: true, message: "Senha atualizada." });
    }
    if (!a.email) throw new Error("Informe seu e-mail.");
    if (a.mode === "reset") {
      await client.auth.resetPasswordForEmail(a.email, {
        redirectTo: `${base}/auth/callback?next=/entrar?recuperar=1`,
      });
      return NextResponse.json({
        message:
          "Se houver uma conta, enviaremos as instruções ao e-mail informado.",
      });
    }
    if (!a.password) throw new Error("Informe sua senha.");
    const result =
      a.mode === "signup"
        ? await client.auth.signUp({
            email: a.email,
            password: a.password,
            options: { emailRedirectTo: `${base}/auth/callback` },
          })
        : await client.auth.signInWithPassword({
            email: a.email,
            password: a.password,
          });
    if (result.error)
      throw new Error(
        a.mode === "login"
          ? "E-mail ou senha inválidos, ou confirmação de e-mail pendente."
          : "Não foi possível criar a conta. Verifique os dados ou recupere o acesso.",
      );
    return NextResponse.json({
      ok: Boolean(result.data.session),
      message: result.data.session
        ? "Acesso confirmado."
        : "Confira seu e-mail para confirmar a conta.",
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Falha ao autenticar." },
      { status: 400 },
    );
  }
}

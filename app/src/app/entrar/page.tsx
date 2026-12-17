export const dynamic = "force-dynamic";
import { AuthForm } from "@/components/auth-form";
import { SetupNotice } from "@/components/setup-notice";
import { configured } from "@/lib/supabase/server";
export const metadata = {
  title: "Acessar minha conta",
  robots: { index: false, follow: false },
};
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{
    recuperar?: string;
    erro?: string;
    consulta?: string;
    horario?: string;
  }>;
}) {
  if (!configured()) return <SetupNotice />;
  const q = await searchParams;
  return (
    <div className="container content-page">
      <span className="eyebrow">UM ESPAÇO SÓ SEU</span>
      <h1>
        Suas consultas,
        <br />
        <em>com privacidade.</em>
      </h1>
      {q.erro && (
        <p role="alert">
          O link de confirmação é inválido ou expirou. Solicite um novo acesso.
        </p>
      )}
      <AuthForm
        recovery={q.recuperar === "1"}
        destination={
          typeof q.consulta === "string" &&
          /^[a-z0-9-]{1,100}$/.test(q.consulta)
            ? "/contratar/" +
              q.consulta +
              (typeof q.horario === "string" &&
              /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(q.horario)
                ? "?" + new URLSearchParams({ horario: q.horario })
                : "")
            : "/conta"
        }
      />
    </div>
  );
}

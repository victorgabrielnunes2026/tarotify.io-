import Link from "next/link";
import { admin } from "@/lib/supabase/server";
import { getContacts } from "@/lib/data";
import { mercadoPagoReady } from "@/lib/mercadopago";
type ServiceCheck = {
  id: string;
  name: string;
  active: boolean;
  normal_valid: boolean;
  emergency_valid: boolean;
  normal_image: boolean;
  emergency_image: boolean;
};
export default async function Diagnostics() {
  const { client } = await admin();
  const [{ data, error }, contacts] = await Promise.all([
    client.rpc("operational_diagnostics"),
    getContacts(),
  ]);
  if (error)
    return (
      <section className="platform-form">
        <h1>Diagnóstico operacional</h1>
        <p role="alert">
          Não foi possível verificar o banco. Confira a aplicação autorizada da
          migration 006 e as permissões. Nenhuma configuração foi marcada como
          pronta.
        </p>
      </section>
    );
  let auth: {
    external?: { email?: boolean };
    disable_signup?: boolean;
    mailer_autoconfirm?: boolean;
  } | null = null;
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`,
      {
        headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    );
    if (response.ok) auth = await response.json();
  } catch {
    /* Unknown remains unknown; never infer SMTP readiness. */
  }
  const services = data.services as ServiceCheck[];
  return (
    <>
      <h1>Diagnóstico e pendências operacionais</h1>
      <p className="info-box">
        Checkout Pro:{" "}
        {mercadoPagoReady()
          ? "configurado; confira a homologação"
          : "desativado ou aguardando credenciais"}
        . <Link href="/admin/mercadopago">Ver conciliação do Mercado Pago</Link>
        . Os indicadores Pix abaixo se referem somente ao fluxo antigo.
      </p>
      <p>
        Verificação atual do banco e da configuração pública. “Configurado” não
        significa que o fluxo foi homologado com clientes reais.
      </p>
      <div className="metrics-grid">
        {[
          ["Conexão com Supabase", "Verificada"],
          [
            "Administrador confirmado",
            data.confirmed_admin ? "Verificado" : "Não verificado",
          ],
          [
            "Cadastro por e-mail",
            auth
              ? auth.external?.email && !auth.disable_signup
                ? "Habilitado"
                : "Desabilitado"
              : "Não verificado",
          ],
          [
            "Confirmação de e-mail",
            auth
              ? auth.mailer_autoconfirm === false
                ? "Exigida"
                : "Revisar no Supabase"
              : "Não verificada",
          ],
          ["SMTP personalizado", "Não verificável pela chave pública"],
          ["Entrega de e-mails", "Aguardando teste real"],
          ["Faixas semanais ativas", data.weekly_ranges],
          ["Exceções futuras", data.exception_ranges],
          ["Serviços ativos", services.filter((s) => s.active).length],
          [
            "Pix normal válido",
            services.filter((s) => s.active && s.normal_valid).length,
          ],
          ["Pix global", data.pix_global_active ? "Ativo" : "Desativado"],
        ].map(([label, value]) => (
          <div className="metric" key={String(label)}>
            <span>{label}</span>
            <strong>{String(value)}</strong>
          </div>
        ))}
      </div>
      <section className="platform-form">
        <h2>Central de pendências</h2>
        <ul>
          {[
            [
              "Comprovantes aguardando análise",
              data.pending_receipts,
              "/admin/pagamentos",
            ],
            [
              "Pedidos pagos sem agendamento",
              data.paid_without_booking,
              "/admin/pedidos?status=paid",
            ],
            [
              "Consultas nos próximos sete dias",
              data.upcoming,
              "/admin/agenda",
            ],
            [
              "Horário encerrado, entrega pendente",
              data.awaiting_delivery,
              "/admin/pedidos?status=scheduled",
            ],
            ["Solicitações de suporte", data.support, "/admin/privacidade"],
            ["Solicitações de privacidade", data.privacy, "/admin/privacidade"],
          ].map(([label, count, url]) => (
            <li key={String(label)}>
              <Link href={String(url)}>
                {label}: {count}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="platform-form">
        <h2>Configuração Pix por serviço</h2>
        <p>
          O QR mostrado no pedido é gerado do Copia e Cola validado. Imagens
          originais são conferidas no envio e antes do acesso do cliente. A
          validação técnica não confirma titularidade ou recebimento no banco.
        </p>
        <div className="table-scroll">
          <table className="diagnostic-table">
            <thead>
              <tr>
                <th>Serviço</th>
                <th>Contratação</th>
                <th>Normal</th>
                <th>Emergência</th>
                <th>Imagens originais</th>
              </tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.id}>
                  <th>{s.name}</th>
                  <td>
                    {s.active && s.normal_valid && data.pix_global_active
                      ? "Configurada"
                      : "Indisponível"}
                  </td>
                  <td>
                    {s.normal_valid
                      ? "Código válido; QR gerado"
                      : "Ausente ou inválido"}
                  </td>
                  <td>
                    {s.emergency_valid
                      ? "Código válido; exige autorização"
                      : "Desativada ou inválida"}
                  </td>
                  <td>
                    Normal: {s.normal_image ? "cadastrada" : "não enviada"};
                    emergência:{" "}
                    {s.emergency_image ? "cadastrada" : "não enviada"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Link href="/admin/pix">Corrigir configurações Pix</Link>
      </section>
      <section className="platform-form">
        <h2>Redes sociais e abertura da operação</h2>
        <p>
          E-mail: {contacts.contact_email}. Instagram:{" "}
          {contacts.instagram_url ? "configurado" : "ausente"}. TikTok:{" "}
          {contacts.tiktok_url ? "configurado" : "não informado"}. WhatsApp:{" "}
          {contacts.whatsapp ? "configurado" : "oculto"}.
        </p>
        <p>
          Antes de abrir: teste cadastro e recuperação via SMTP, homologue o
          Checkout Pro e suas notificações, revise disponibilidade/durações e
          conclua o roteiro de homologação com duas contas autorizadas.
          Configure identificação legal e retenção. Esta tela não certifica
          esses testes.
        </p>
        <Link href="/admin/comercial">Editar contatos e catálogo</Link>
      </section>
    </>
  );
}

import { admin } from "@/lib/supabase/server";
import { mailConfigured } from "@/lib/mail";
import { ManageForm, ManageButton } from "@/components/ui/manage-form";
import { MailDispatch } from "@/components/admin/mail-dispatch";
import { localDate } from "@/lib/platform";
export default async function Emails() {
  const { client } = await admin();
  const [settings, queue] = await Promise.all([
    client.from("mail_settings").select("enabled").single(),
    client
      .from("mail_outbox")
      .select("id,event,status,attempts,created_at")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  if (settings.error || queue.error)
    throw new Error(
      "Confira a migration 007 antes de configurar notificações externas.",
    );
  return (
    <>
      <h1>E-mails transacionais</h1>
      <p>
        Integração opcional, separada do SMTP de autenticação. Notificações
        internas continuam funcionando. Nenhum envio ocorre apenas por abrir
        esta tela.
      </p>
      <p>
        Adapter no servidor:{" "}
        {mailConfigured()
          ? "configurado; entrega ainda precisa de homologação"
          : "desativado ou incompleto"}
        .
      </p>
      <ManageForm
        title="Preparar fila de eventos futuros"
        op="mail_config"
        fields={[
          {
            name: "p_enabled",
            label: "Enfileirar e-mails comerciais",
            type: "checkbox",
            value: settings.data.enabled,
          },
        ]}
        confirm="Confirme que a homologação e a configuração do provedor foram revisadas. Isso habilita a fila para eventos futuros."
      />
      <MailDispatch enabled={mailConfigured() && settings.data.enabled} />
      <p>
        “Sent” significa aceito pelo adapter, não entregue na caixa de entrada.
        Envios incertos não são repetidos automaticamente. Lembretes futuros em
        até 24 horas são enfileirados ao processar um lote; não há agendamento
        externo ativo.
      </p>
      <div className="table-scroll">
        <table className="diagnostic-table">
          <thead>
            <tr>
              <th>Evento</th>
              <th>Situação</th>
              <th>Tentativas</th>
              <th>Data</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody>
            {queue.data.map((j) => (
              <tr key={j.id}>
                <td>{j.event}</td>
                <td>{j.status}</td>
                <td>{j.attempts}</td>
                <td>{localDate(j.created_at)}</td>
                <td>
                  {j.status === "failed" && j.attempts < 5 && (
                    <ManageButton body={{ op: "mail_retry", p_id: j.id }}>
                      Recolocar na fila
                    </ManageButton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

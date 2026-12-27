"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { fromZonedTime } from "date-fns-tz";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { action, CopyText, ActionButton } from "./platform-ui";
import type { Service } from "@/lib/types";
import Link from "next/link";
import { localDate, type Order } from "@/lib/platform";
const str = (f: FormData, k: string) => String(f.get(k) || "");
const num = (f: FormData, k: string) => Number(f.get(k));
function AdminForm({
  children,
  submit,
}: {
  children: React.ReactNode;
  submit: (f: FormData) => Promise<void | false>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  return (
    <form
      className="platform-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        try {
          if ((await submit(f)) === false) return;
          toast.success("Operação concluída.");
          router.refresh();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy}>
        {children}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <Button>{busy ? "Salvando…" : "Salvar"}</Button>
      </fieldset>
    </form>
  );
}
export function ServiceEditor({
  service,
  pix,
  beneficiary,
}: {
  service?: Service;
  pix?: string;
  beneficiary?: string;
}) {
  return (
    <AdminForm
      submit={async (f) => {
        await action({
          action: "service",
          id: service?.id || null,
          slug: str(f, "slug"),
          name: str(f, "name"),
          description: str(f, "description"),
          price: Math.round(num(f, "price") * 100),
          duration: num(f, "duration"),
          questions: num(f, "questions"),
          active: f.get("active") === "on",
          pix: str(f, "pix"),
          beneficiary: str(f, "beneficiary"),
        });
      }}
    >
      <h3>{service ? "Editar " + service.name : "Novo serviço"}</h3>
      <div className="form-grid">
        <label>
          Nome
          <input
            name="name"
            defaultValue={service?.name}
            required
            maxLength={100}
          />
        </label>
        <label>
          Endereço (slug)
          <input
            name="slug"
            pattern="[a-z0-9-]+"
            defaultValue={service?.slug}
            required
          />
        </label>
        <label>
          Preço em reais
          <input
            name="price"
            type="number"
            step="0.01"
            min="1"
            defaultValue={service ? service.price_cents / 100 : undefined}
            required
          />
        </label>
        <label>
          Duração em minutos
          <input
            name="duration"
            type="number"
            min="5"
            max="480"
            defaultValue={service?.duration_minutes || 30}
            required
          />
        </label>
        <label>
          Número de perguntas (0 = leitura temática)
          <input
            name="questions"
            type="number"
            min="0"
            max="20"
            defaultValue={service?.question_limit || 0}
            required
          />
        </label>
      </div>
      <label>
        Descrição
        <textarea
          name="description"
          defaultValue={service?.description}
          minLength={10}
          maxLength={3000}
          required
        />
      </label>
      <label className="checkbox-row">
        <input
          type="checkbox"
          name="active"
          defaultChecked={service?.active ?? true}
        />
        Ativo no catálogo
      </label>
      <details>
        <summary>Dados do Pix direto anterior</summary>
        <label>
          Favorecido exibido no banco
          <input
            name="beneficiary"
            defaultValue={beneficiary}
            maxLength={120}
          />
        </label>
        <label>
          Pix Copia e Cola original do Nubank
          <textarea
            name="pix"
            defaultValue={pix}
            maxLength={1024}
            placeholder="Cole o código estático com o valor exato deste serviço"
          />
        </label>
        <p>
          Novos pedidos usam o WhatsApp. Pedidos antigos preservam o código e o
          preço originais.
        </p>
      </details>
    </AdminForm>
  );
}
export function PaymentReview({ order }: { order: Order }) {
  return (
    <AdminForm
      submit={async (f) => {
        const approve = str(f, "decision") === "approve";
        if (
          approve &&
          !window.confirm(
            "Você conferiu o crédito real no extrato do banco, o valor e a identificação do pagador?",
          )
        )
          return false;
        await action({
          action: "review",
          order: order.id,
          approve,
          reference: str(f, "reference"),
          note: str(f, "note"),
        });
      }}
    >
      <h3>Conferência manual do pagamento</h3>
      <p>
        Somente aprove após conferir o crédito no banco. Um comprovante, por si
        só, não confirma o pagamento.
      </p>
      {order.cart_id && (
        <p>
          <strong>
            A decisão vale para todas as leituras deste carrinho. Confira o
            total da compra antes de aprovar.
          </strong>
        </p>
      )}
      <label>
        Decisão
        <select name="decision">
          <option value="reject">Rejeitar / não identificado</option>
          <option value="approve">Aprovar crédito conferido no banco</option>
        </select>
      </label>
      <label>
        Identificador da transação no extrato
        <input name="reference" maxLength={150} />
      </label>
      <label>
        Orientação ao cliente / motivo
        <textarea name="note" maxLength={2000} />
      </label>
    </AdminForm>
  );
}
export function OrderAdminActions({ order }: { order: Order }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <>
      {(order.requested_start || order.status === "scheduled") && (
        <>
          {" "}
          {order.requested_start &&
          ["pending", "paid"].includes(order.status) ? (
            <section className="platform-form">
              <h3>Horário solicitado</h3>
              <p>{localDate(order.requested_start)} · Brasília</p>
              {order.status === "paid" ? (
                <Link href="/admin/agenda" className="text-link">
                  Confirmar na agenda
                </Link>
              ) : (
                <p>Aguardando pagamento</p>
              )}
            </section>
          ) : (
            <div className="platform-form">
              <h3>Link individual de agendamento</h3>
              <p>
                Válido por 48 horas e vinculado à conta do cliente. Gerar outro
                link revoga o anterior. O cliente também pode abrir a agenda
                diretamente na conta após a aprovação. O envio por e-mail ou
                redes sociais é opcional.
              </p>
              <Button
                disabled={busy || !["paid", "scheduled"].includes(order.status)}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const r = await action({ action: "link", order: order.id });
                    setUrl(r.url);
                  } catch (e) {
                    toast.error((e as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? "Gerando…" : "Gerar link seguro"}
              </Button>
              {url && (
                <>
                  <label>
                    Link (copie antes de sair)
                    <textarea readOnly value={url} />
                  </label>
                  <CopyText text={url} label="Copiar link" />
                  <a
                    className="button button-outline"
                    href={`mailto:${order.email}?subject=${encodeURIComponent("Agendamento Tarotify #" + order.number)}&body=${encodeURIComponent("Seu pagamento foi confirmado. Entre com a conta usada no pedido e escolha um horário neste link válido por 48 horas:\n" + url)}`}
                  >
                    Preparar e-mail ao cliente
                  </a>
                </>
              )}
            </div>
          )}
          <AdminForm
            submit={async (f) => {
              await action({
                action: "reschedule",
                order: order.id,
                start: fromZonedTime(
                  str(f, "start"),
                  "America/Sao_Paulo",
                ).toISOString(),
              });
            }}
          >
            <h3>Alterar horário pela administração</h3>
            <p>
              Respeita disponibilidade, intervalos e sobreposição; permite
              exceção ao limite de reagendamentos do cliente.
            </p>
            <label>
              Novo início · horário de São Paulo
              <input name="start" type="datetime-local" required />
            </label>
          </AdminForm>
        </>
      )}
      <AdminForm
        submit={async (f) => {
          if (
            !window.confirm(
              "Cancelar este pedido? Isso não executa reembolso bancário.",
            )
          )
            return false;
          await action({
            action: "cancel",
            order: order.id,
            note: str(f, "note"),
          });
        }}
      >
        <h3>Cancelar pedido</h3>
        <label>
          Motivo
          <textarea name="note" minLength={5} maxLength={200} required />
        </label>
      </AdminForm>
    </>
  );
}
export function AvailabilityEditor({
  row,
}: {
  row?: {
    id: string;
    weekday: number;
    starts_at: string;
    ends_at: string;
    active: boolean;
  };
}) {
  return (
    <AdminForm
      submit={async (f) => {
        await action({
          action: "availability",
          id: row?.id || null,
          weekday: num(f, "weekday"),
          start: str(f, "start"),
          end: str(f, "end"),
          active: f.get("active") === "on",
        });
      }}
    >
      <h3>{row ? "Editar faixa" : "Adicionar faixa semanal"}</h3>
      <div className="form-grid">
        <label>
          Dia
          <select name="weekday" defaultValue={row?.weekday ?? 1}>
            {[
              "Domingo",
              "Segunda",
              "Terça",
              "Quarta",
              "Quinta",
              "Sexta",
              "Sábado",
            ].map((v, i) => (
              <option key={v} value={i}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Início
          <input
            type="time"
            name="start"
            defaultValue={row?.starts_at}
            required
          />
        </label>
        <label>
          Fim
          <input type="time" name="end" defaultValue={row?.ends_at} required />
        </label>
      </div>
      <label className="checkbox-row">
        <input
          type="checkbox"
          name="active"
          defaultChecked={row?.active ?? true}
        />
        Faixa ativa
      </label>
    </AdminForm>
  );
}
export function SettingsEditor({
  settings,
}: {
  settings: Record<string, number>;
}) {
  return (
    <AdminForm
      submit={async (f) => {
        await action({
          action: "settings",
          buffer: num(f, "buffer"),
          step: num(f, "step"),
          lead: num(f, "lead"),
          horizon: num(f, "horizon"),
          reschedule: num(f, "reschedule"),
          max: num(f, "max"),
        });
      }}
    >
      <h3>Regras da agenda</h3>
      <div className="form-grid">
        {[
          ["buffer", "Intervalo após consulta (min)", "buffer_minutes"],
          ["step", "Passo dos horários (min)", "step_minutes"],
          ["lead", "Antecedência mínima (horas)", "lead_hours"],
          ["horizon", "Agenda aberta por (dias)", "horizon_days"],
          [
            "reschedule",
            "Antecedência para reagendar (horas)",
            "reschedule_hours",
          ],
          ["max", "Máximo de reagendamentos", "max_reschedules"],
        ].map(([name, label, key]) => (
          <label key={name}>
            {label}
            <input
              type="number"
              name={name}
              min="0"
              defaultValue={settings[key]}
              required
            />
          </label>
        ))}
      </div>
      <p>
        Mudar regras não cancela compromissos já confirmados. Revise a agenda
        antes de alterar seu atendimento.
      </p>
    </AdminForm>
  );
}
export function BlockEditor() {
  return (
    <AdminForm
      submit={async (f) => {
        await action({
          action: "block",
          start: fromZonedTime(
            str(f, "start"),
            "America/Sao_Paulo",
          ).toISOString(),
          end: fromZonedTime(str(f, "end"), "America/Sao_Paulo").toISOString(),
          reason: str(f, "reason"),
        });
      }}
    >
      <h3>Bloquear data ou intervalo</h3>
      <p>
        Para um feriado inteiro, use 00:00 do dia até 00:00 do dia seguinte, no
        horário de São Paulo.
      </p>
      <div className="form-grid">
        <label>
          Início
          <input name="start" type="datetime-local" required />
        </label>
        <label>
          Fim
          <input name="end" type="datetime-local" required />
        </label>
      </div>
      <label>
        Motivo
        <input name="reason" minLength={2} maxLength={160} required />
      </label>
    </AdminForm>
  );
}
export function DeliveryEditor({ order }: { order: Order }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <div className="platform-form">
      <h3>Entregar áudio + foto</h3>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          data.set("order", order.id);
          setBusy(true);
          try {
            const file = data.get("file");
            if (
              !(file instanceof File) ||
              file.size > 20971520 ||
              file.size < 12
            )
              throw new Error("Selecione um arquivo de até 20 MB.");
            const call = async (body: object) => {
              const response = await fetch("/api/upload", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
              });
              const result = await response.json();
              if (!response.ok) throw new Error(result.error);
              return result;
            };
            const upload = await call({ phase: "prepare", order: order.id });
            const sent = await fetch(upload.signedUrl, {
              method: "PUT",
              headers: {
                "Content-Type": file.type || "application/octet-stream",
                "x-upsert": "false",
              },
              body: file,
            });
            if (!sent.ok)
              throw new Error(
                "Falha no envio. Verifique o formato e tente novamente.",
              );
            await call({
              phase: "finish",
              order: order.id,
              path: upload.path,
              name: file.name,
            });
            toast.success("Arquivo enviado.");
            router.refresh();
          } catch (e) {
            toast.error((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Arquivo (até 20 MB)
          <input
            type="file"
            name="file"
            accept="image/jpeg,image/png,image/webp,audio/mpeg,audio/wav,audio/ogg,audio/mp4"
            required
          />
        </label>
        <Button disabled={busy}>
          {busy ? "Enviando…" : "Enviar arquivo privado"}
        </Button>
      </form>
      <p>
        A conclusão exige pelo menos um áudio e uma foto. Os arquivos só serão
        liberados ao cliente quando a consulta for concluída.
      </p>
      <ActionButton
        body={{ action: "complete", order: order.id }}
        confirm="Publicar os arquivos e concluir esta consulta?"
      >
        Concluir e liberar entrega
      </ActionButton>
    </div>
  );
}

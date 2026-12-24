import { AdvancedAdminSection } from "@/components/admin/sections";
import { ManageForm } from "@/components/ui/manage-form";
import Link from "next/link";
import { notFound } from "next/navigation";
import { admin } from "@/lib/supabase/server";
import { ServiceEditor } from "@/components/admin-forms";
import { ActionButton } from "@/components/platform-ui";
import {
  orderStatus,
  localDate,
  deliveryDeadline,
  type Order,
} from "@/lib/platform";
import { money } from "@/lib/utils";
import type { Service } from "@/lib/types";
export default async function AdminSection({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{
    page?: string;
    q?: string;
    status?: string;
    customer?: string;
    from?: string;
    to?: string;
    service?: string;
    payment?: string;
  }>;
}) {
  const { section } = await params;
  const q = await searchParams;
  const { client } = await admin();
  const page = Math.min(10000, Math.max(0, Number(q.page) || 0));
  if (section === "servicos") {
    const [{ data: services, error }, { data: instructions }] =
      await Promise.all([
        client.from("services").select("*").order("created_at"),
        client.from("payment_instructions").select("*"),
      ]);
    if (error) throw new Error("Erro ao carregar serviços.");
    return (
      <>
        <h1>Serviços</h1>
        <p>
          O Checkout Pro usa o preço cadastrado para cada leitura. A entrega de
          todas as consultas é somente por áudio e foto.
        </p>
        {(services as Service[]).map((s) => {
          const pix = instructions?.find((p) => p.service_id === s.id);
          return (
            <details className="admin-disclosure" key={s.id}>
              <summary>
                {s.name} · {money(s.price_cents)} · {s.duration_minutes} min ·{" "}
                {s.active ? "ativo" : "inativo"}
              </summary>
              <ServiceEditor
                service={s}
                pix={pix?.pix_payload}
                beneficiary={pix?.beneficiary}
              />
              <ManageForm
                title="Atendimento de emergência"
                op="checkout_emergency"
                fixed={{ p_service: s.id }}
                fields={[
                  {
                    name: "p_enabled",
                    type: "checkbox",
                    label: "Permitir emergência com acréscimo de 50%",
                    value: !!s.emergency_enabled,
                  },
                ]}
                description="A autorização individual vale por 24 horas e permite um pedido. Configure a disponibilidade antes de autorizar."
              />
            </details>
          );
        })}
        <details className="admin-disclosure">
          <summary>Cadastrar novo serviço</summary>
          <ServiceEditor />
        </details>
      </>
    );
  }
  if (
    [
      "agenda",
      "pix",
      "disponibilidade",
      "financeiro",
      "pagamentos",
      "relatorios",
      "configuracoes",
    ].includes(section)
  )
    return <AdvancedAdminSection section={section} query={q} />;
  if (section === "pedidos") {
    let query = client
      .from("orders")
      .select("*,payments(reviewed_at)", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(page * 30, page * 30 + 29);
    if (
      q.status &&
      ["pending", "paid", "scheduled", "completed", "cancelled"].includes(
        q.status,
      )
    )
      query = query.eq("status", q.status);
    if (q.customer && /^[a-f0-9-]{36}$/.test(q.customer))
      query = query.eq("customer_id", q.customer);
    const { data, count, error } = await query;
    if (error) throw new Error("Erro ao carregar pedidos.");
    return (
      <>
        <h1>Pedidos</h1>
        <form className="report-filter">
          <label>
            Status
            <select name="status" defaultValue={q.status || ""}>
              <option value="">Todos</option>
              {Object.entries(orderStatus).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="button button-outline">Filtrar</button>
        </form>
        <p>{count} pedidos encontrados</p>
        {(
          data as (Order & { payments: { reviewed_at?: string } | null })[]
        ).map((o) => (
          <Link
            className="order-row"
            key={o.id}
            href={`/admin/pedidos/${o.id}`}
          >
            <div>
              <small>
                #{o.number} · {o.name}
              </small>
              <h2>{o.service_name}</h2>
              <span className="status-pill">{orderStatus[o.status]}</span>
              {o.status === "paid" &&
                !o.requested_start &&
                o.payments?.reviewed_at && (
                  <p>
                    Entregar até {deliveryDeadline(o.payments.reviewed_at)}{" "}
                    (Brasília)
                  </p>
                )}
              {o.receipt_notified_at && o.status === "pending" && (
                <p>Cliente informou envio de comprovante.</p>
              )}
            </div>
            <strong>{money(o.amount_cents)}</strong>
          </Link>
        ))}
        <Pagination
          page={page}
          more={(count || 0) > (page + 1) * 30}
          section={section}
          query={q}
        />
      </>
    );
  }
  if (section === "clientes") {
    let query = client
      .from("customers")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(page * 30, page * 30 + 29);
    if (q.q)
      query = query.ilike(
        "name",
        `%${q.q.replace(/[%_]/g, "").slice(0, 100)}%`,
      );
    const { data, error, count } = await query;
    if (error) throw new Error("Erro ao carregar clientes.");
    return (
      <>
        <h1>Clientes</h1>
        <form className="report-filter">
          <label>
            Pesquisar pelo nome
            <input name="q" defaultValue={q.q} maxLength={100} />
          </label>
          <button className="button button-outline">Buscar</button>
        </form>
        {data.map((c) => (
          <div className="order-row" key={c.id}>
            <div>
              <h2>{c.name || "Cadastro sem pedido"}</h2>
              <p>{c.email}</p>
              <p>{c.contact}</p>
              <small className="break-word">Identificador: {c.id}</small>
            </div>
            <Link href={`/admin/pedidos?customer=${c.id}`}>
              Consultar histórico
            </Link>
          </div>
        ))}
        <Pagination
          page={page}
          more={(count || 0) > (page + 1) * 30}
          section={section}
          query={q}
        />
      </>
    );
  }
  if (section === "privacidade") {
    const { data, error } = await client
      .from("privacy_requests")
      .select("*,customers(name,email)")
      .order("created_at", { ascending: false })
      .range(page * 30, page * 30 + 29);
    if (error) throw new Error("Erro ao carregar solicitações.");
    return (
      <>
        <h1>Privacidade e suporte</h1>
        <p>
          Atenda a solicitação e registre a conclusão apenas após executar o
          procedimento correspondente. Consulte a política de retenção na
          documentação.
        </p>
        {data.map((r) => (
          <div className="platform-form" key={r.id}>
            <h2>
              {r.kind} · {r.status}
            </h2>
            <p>
              {r.customers?.name} · {r.customers?.email}
            </p>
            <p className="preserve-lines">{r.message}</p>
            {r.status === "open" && (
              <ActionButton
                body={{ action: "resolve", id: r.id }}
                confirm="A solicitação já foi atendida e o cliente informado?"
              >
                Registrar como atendida
              </ActionButton>
            )}
          </div>
        ))}
        <Pagination page={page} more={data.length === 30} section={section} />
      </>
    );
  }
  if (section === "auditoria") {
    const { data, error } = await client
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .range(page * 50, page * 50 + 49);
    if (error) throw new Error("Erro ao carregar histórico.");
    return (
      <>
        <h1>Histórico de operações</h1>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Operação</th>
                <th>Entidade</th>
                <th>Autor</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id}>
                  <td>{localDate(r.created_at)}</td>
                  <td>{r.action}</td>
                  <td>{r.entity_id}</td>
                  <td>{r.actor_id || "Sistema / migração"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={page} more={data.length === 50} section={section} />
      </>
    );
  }
  notFound();
}
function Pagination({
  page,
  more,
  section,
  query = {},
}: {
  page: number;
  more: boolean;
  section: string;
  query?: Record<string, string | undefined>;
}) {
  const params = new URLSearchParams(
    Object.entries(query).filter((x): x is [string, string] => Boolean(x[1])),
  );
  const link = (p: number) => {
    params.set("page", String(p));
    return `/admin/${section}?${params}`;
  };
  return (
    <nav className="detail-actions" aria-label="Paginação">
      {page > 0 && (
        <Link className="button button-outline" href={link(page - 1)}>
          Anterior
        </Link>
      )}
      {more && (
        <Link className="button button-outline" href={link(page + 1)}>
          Próxima
        </Link>
      )}
    </nav>
  );
}

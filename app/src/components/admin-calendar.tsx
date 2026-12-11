"use client";
import { useState } from "react";
import Link from "next/link";
import {
  dateKey,
  localDate,
  paymentStatus,
  type Appointment,
} from "@/lib/platform";
import { money } from "@/lib/utils";
type CalendarOrder = {
  number: number;
  name: string;
  service_name: string;
  duration_minutes: number;
  amount_cents: number;
  payments: { status: string } | { status: string }[];
  order_admin_notes: { body: string } | { body: string }[] | null;
};
export type CalendarAppointment = Appointment & { orders: CalendarOrder };
const labels: Record<string, string> = {
  scheduled: "Agendada",
  completed: "Concluída",
  cancelled: "Cancelada",
  rescheduled: "Remarcada",
};
const first = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v);
export function AdminCalendar({
  appointments,
}: {
  appointments: CalendarAppointment[];
}) {
  const [mode, setMode] = useState("month"),
    [day, setDay] = useState(dateKey(new Date().toISOString())),
    [customer, setCustomer] = useState(""),
    [service, setService] = useState(""),
    [status, setStatus] = useState(""),
    [payment, setPayment] = useState("");
  const end = new Date(day + "T12:00:00Z");
  if (mode === "week") end.setUTCDate(end.getUTCDate() + 6);
  const filtered = appointments.filter(
    (a) =>
      (!customer ||
        a.orders.name
          .toLocaleLowerCase("pt-BR")
          .includes(customer.toLocaleLowerCase("pt-BR"))) &&
      (!service || a.orders.service_name === service) &&
      (!status || a.status === status) &&
      (!payment || first(a.orders.payments)?.status === payment),
  );
  const list = filtered.filter((a) =>
    mode === "list"
      ? a.starts_at >= new Date().toISOString() && a.status === "scheduled"
      : mode === "month"
        ? dateKey(a.starts_at).slice(0, 7) === day.slice(0, 7)
        : dateKey(a.starts_at) >= day &&
          dateKey(a.starts_at) <= end.toISOString().slice(0, 10),
  );
  return (
    <section className="platform-form">
      <div className="calendar-heading">
        <h2>Calendário de atendimentos</h2>
        <select
          aria-label="Visualização da agenda"
          value={mode}
          onChange={(e) => setMode(e.target.value)}
        >
          <option value="day">Diária</option>
          <option value="week">Semanal · 7 dias</option>
          <option value="month">Mensal</option>
          <option value="list">Próximos atendimentos</option>
        </select>
      </div>
      <div className="form-grid">
        <label>
          Data de referência
          <input
            type="date"
            value={day}
            onChange={(e) => {
              if (e.target.value) setDay(e.target.value);
            }}
          />
        </label>
        <label>
          Cliente
          <input
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
            placeholder="Pesquisar pelo nome"
          />
        </label>
        <label>
          Serviço
          <select value={service} onChange={(e) => setService(e.target.value)}>
            <option value="">Todos</option>
            {[...new Set(appointments.map((a) => a.orders.service_name))]
              .sort()
              .map((s) => (
                <option key={s}>{s}</option>
              ))}
          </select>
        </label>
        <label>
          Situação da consulta
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todas</option>
            {Object.entries(labels).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          Situação do pagamento
          <select value={payment} onChange={(e) => setPayment(e.target.value)}>
            <option value="">Todas</option>
            {Object.entries(paymentStatus).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="calendar-legend">
        {Object.entries(labels).map(([v, l]) => (
          <span className={`status-pill status-${v}`} key={v}>
            {l}
          </span>
        ))}
      </p>
      {mode === "month" && (
        <div className="calendar-grid">
          {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
            <span key={d}>{d}</span>
          ))}
          {Array.from(
            { length: new Date(day.slice(0, 7) + "-01T12:00:00Z").getUTCDay() },
            (_, i) => (
              <span key={`blank-${i}`} />
            ),
          )}
          {Array.from(
            {
              length: new Date(
                Number(day.slice(0, 4)),
                Number(day.slice(5, 7)),
                0,
              ).getDate(),
            },
            (_, i) => {
              const key =
                  day.slice(0, 7) + "-" + String(i + 1).padStart(2, "0"),
                items = list.filter((a) => dateKey(a.starts_at) === key);
              return (
                <button
                  key={key}
                  aria-label={`${i + 1}: ${items.length} consultas`}
                  onClick={() => {
                    setDay(key);
                    setMode("day");
                  }}
                >
                  {i + 1}
                  <small>{items.length ? `${items.length}` : ""}</small>
                  <span className="calendar-dots">
                    {[...new Set(items.map((a) => a.status))].map((s) => (
                      <i key={s} className={`status-${s}`} aria-hidden="true" />
                    ))}
                  </span>
                </button>
              );
            },
          )}
        </div>
      )}
      {!list.length && (
        <p>Nenhum atendimento encontrado nos filtros e no período carregado.</p>
      )}
      {list.map((a) => (
        <Link
          className={`order-row appointment-card appointment-${a.status}`}
          key={a.id}
          href={`/admin/pedidos/${a.order_id}`}
        >
          <div>
            <small>Pedido #{a.orders.number}</small>
            <h3>{a.orders.name}</h3>
            <p>
              {a.orders.service_name} · {a.orders.duration_minutes} min
            </p>
            <strong>{localDate(a.starts_at)}</strong>
            <p>Até {localDate(a.ends_at)} · São Paulo</p>
            <span className={`status-pill status-${a.status}`}>
              {labels[a.status]}
            </span>
            <p>
              Pagamento:{" "}
              {paymentStatus[first(a.orders.payments)?.status || "pending"]} ·{" "}
              {money(a.orders.amount_cents)}
            </p>
            {first(a.orders.order_admin_notes)?.body && (
              <p className="preserve-lines">
                Observações: {first(a.orders.order_admin_notes)?.body}
              </p>
            )}
          </div>
          <span className="text-link">Abrir pedido</span>
        </Link>
      ))}
    </section>
  );
}

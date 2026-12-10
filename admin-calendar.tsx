"use client";
import { useState } from "react";
import Link from "next/link";
import { dateKey, localDate, type Appointment } from "@/lib/platform";
export function AdminCalendar({
  appointments,
}: {
  appointments: Appointment[];
}) {
  const [mode, setMode] = useState("month");
  const [day, setDay] = useState(dateKey(new Date().toISOString()));
  const start = new Date(day + "T12:00:00Z");
  const end = new Date(start);
  if (mode === "week") end.setUTCDate(end.getUTCDate() + 6);
  const list = appointments
    .filter((a) => a.status === "scheduled")
    .filter((a) =>
      mode === "month"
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
          <option value="day">Diário</option>
          <option value="week">Semanal (7 dias)</option>
          <option value="month">Mensal</option>
        </select>
      </div>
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
                day.slice(0, 7) + "-" + String(i + 1).padStart(2, "0");
              const n = list.filter((a) => dateKey(a.starts_at) === key).length;
              return (
                <button
                  key={key}
                  onClick={() => {
                    setDay(key);
                    setMode("day");
                  }}
                >
                  {i + 1}
                  <small>{n ? `${n} consulta(s)` : ""}</small>
                </button>
              );
            },
          )}
        </div>
      )}
      {list.length === 0 && <p>Nenhum atendimento confirmado neste período.</p>}
      {list
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
        .map((a) => (
          <Link
            className="order-row"
            key={a.id}
            href={`/admin/pedidos/${a.order_id}`}
          >
            <div>
              <strong>{localDate(a.starts_at)}</strong>
              <p>Até {localDate(a.ends_at)}</p>
            </div>
            <span>Ver pedido</span>
          </Link>
        ))}
    </section>
  );
}

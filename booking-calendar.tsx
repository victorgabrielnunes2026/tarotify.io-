"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./ui/button";
import { action } from "./platform-ui";
import { dateKey, localDate } from "@/lib/platform";
function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}
const snapshot = () => window.location.hash.slice(1);
const serverSnapshot = () => "";
export function BookingCalendar({
  order,
  authenticated,
  today,
}: {
  order: string;
  authenticated: boolean;
  today: string;
}) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState("");
  const [slots, setSlots] = useState<string[]>([]);
  const [selected, setSelected] = useState("");
  const token = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!authenticated || !token) return;
    let current = true;
    action({ action: "slots", order, token, month: month + "-01" }).then(
      (result) => {
        if (current) {
          setSlots(
            [
              ...new Set(
                (result.data as { starts_at: string }[]).map(
                  (s) => s.starts_at,
                ),
              ),
            ].sort(),
          );
          setBusy(false);
        }
      },
      (e) => {
        if (current) {
          setError((e as Error).message);
          setBusy(false);
        }
      },
    );
    return () => {
      current = false;
    };
  }, [authenticated, token, order, month, revision]);
  function refresh() {
    setBusy(true);
    setError("");
    setSlots([]);
    setSelected("");
    setRevision((n) => n + 1);
  }
  const [year, mo] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, mo - 1, 1)).getUTCDay();
  const length = new Date(Date.UTC(year, mo, 0)).getUTCDate();
  const days = new Set(slots.map(dateKey));
  const lastMonth = new Date(
    new Date(today + "T12:00:00Z").getTime() + 180 * 86400000,
  )
    .toISOString()
    .slice(0, 7);
  function move(delta: number) {
    const d = new Date(Date.UTC(year, mo - 1 + delta, 1));
    setMonth(d.toISOString().slice(0, 7));
    setDay("");
    setSlots([]);
    setSelected("");
    setError("");
    setBusy(true);
  }
  if (!authenticated)
    return (
      <div className="platform-form">
        <h2>Entre na conta usada no pedido</h2>
        <p>
          O link está vinculado ao titular da consulta. Abra o acesso em outra
          aba e volte para escolher seu horário.
        </p>
        <Button asChild>
          <Link href="/entrar" target="_blank">
            Acessar minha conta
          </Link>
        </Button>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Já entrei · continuar
        </Button>
      </div>
    );
  if (confirmed)
    return (
      <div className="platform-form" role="status">
        <span className="status-pill">Agendamento confirmado</span>
        <h2>{localDate(confirmed)}</h2>
        <p>
          Horário de São Paulo. Sua consulta será entregue por áudio e foto.
          Este link foi utilizado e não permite uma segunda reserva.
        </p>
        <Button asChild>
          <Link href={`/conta/pedidos/${order}`}>Acompanhar consulta</Link>
        </Button>
      </div>
    );
  return (
    <div className="platform-form">
      <p>
        Escolha o dia e o horário. Todos os horários usam o fuso{" "}
        <strong>America/Sao_Paulo</strong>.
      </p>
      {!token && (
        <p role="alert">
          Abra o link completo enviado pela Tarotify, incluindo o trecho após #.
        </p>
      )}
      <div className="calendar-heading">
        <Button
          variant="ghost"
          aria-label="Mês anterior"
          onClick={() => move(-1)}
          disabled={month <= today.slice(0, 7) || busy}
        >
          <ChevronLeft />
        </Button>
        <h2>
          {new Intl.DateTimeFormat("pt-BR", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }).format(new Date(Date.UTC(year, mo - 1, 1)))}
        </h2>
        <Button
          variant="ghost"
          aria-label="Próximo mês"
          onClick={() => move(1)}
          disabled={busy || month >= lastMonth}
        >
          <ChevronRight />
        </Button>
      </div>
      <div className="calendar-grid">
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
          <span className="weekday" key={d}>
            {d}
          </span>
        ))}
        {Array.from({ length: first }, (_, i) => (
          <span key={"empty" + i} />
        ))}
        {Array.from({ length }, (_, i) => {
          const key = `${month}-${String(i + 1).padStart(2, "0")}`;
          return (
            <button
              type="button"
              className={day === key ? "selected" : ""}
              key={key}
              aria-label={`${i + 1} de ${month}`}
              aria-pressed={day === key}
              disabled={!days.has(key) || busy}
              onClick={() => {
                setDay(key);
                setSelected("");
              }}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      {busy && token && <p role="status">Consultando disponibilidade…</p>}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {!busy && !error && token && slots.length === 0 && (
        <p>
          Sem horários disponíveis neste mês. Escolha outro mês ou fale com a
          Tarotify.
        </p>
      )}
      {day && (
        <fieldset className="time-slots">
          <legend>Horários disponíveis</legend>
          {slots
            .filter((s) => dateKey(s) === day)
            .map((s) => (
              <button
                type="button"
                key={s}
                className={selected === s ? "selected" : ""}
                aria-pressed={selected === s}
                onClick={() => setSelected(s)}
              >
                {new Intl.DateTimeFormat("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "America/Sao_Paulo",
                }).format(new Date(s))}
              </button>
            ))}
        </fieldset>
      )}
      <Button
        disabled={!selected || busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await action({ action: "book", order, token, start: selected });
            setConfirmed(selected);
            history.replaceState(null, "", location.pathname);
          } catch (e) {
            setError((e as Error).message);
            setSelected("");
            setSlots([]);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Aguarde…" : "Confirmar este horário"}
      </Button>
      <Button variant="ghost" disabled={busy || !token} onClick={refresh}>
        Atualizar disponibilidade
      </Button>
      <small>
        O horário só fica reservado após a confirmação. Um reagendamento
        autorizado substitui sua reserva anterior.
      </small>
    </div>
  );
}

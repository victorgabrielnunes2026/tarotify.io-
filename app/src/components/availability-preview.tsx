"use client";
import { useEffect, useId, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from "lucide-react";

type Source = { service: string; emergency?: boolean } | { order: string };
type Week = {
  first: string;
  last: string;
  more: boolean;
  duration: number;
  emergency: boolean;
  slots: string[];
};
const shortDate = (day: string) => day.slice(8, 10) + "/" + day.slice(5, 7);
const weekday = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  timeZone: "UTC",
});
export function AvailabilityPreview({
  name,
  selected,
  choose,
  ...source
}: Source & {
  name: string;
  selected?: string;
  choose?: (time: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const uid = useId();
  const scope =
    "order" in source
      ? { order: source.order }
      : { service: source.service, emergency: !!source.emergency };
  const body = JSON.stringify(scope);
  return (
    <div className="slot-preview">
      <button
        type="button"
        className="preview-toggle"
        aria-expanded={open}
        aria-controls={uid}
        aria-label={
          (open
            ? "Ocultar horários de "
            : choose
              ? selected
                ? "Trocar horário de "
                : "Escolher dia e horário · Ver horários disponíveis para "
              : "Ver horários disponíveis para ") + name
        }
        onClick={() => setOpen(!open)}
      >
        <CalendarDays size={18} aria-hidden="true" />
        {open
          ? "Ocultar horários"
          : choose
            ? selected
              ? "Trocar horário"
              : "Escolher dia e horário"
            : "Ver horários disponíveis"}
      </button>
      {choose && (
        <p className="slot-choice" role="status">
          {selected
            ? "Horário escolhido · " +
              shortDate(selected) +
              " às " +
              selected.slice(11)
            : "Escolha um dia e um horário para esta leitura."}
        </p>
      )}
      <div id={uid} hidden={!open}>
        {open && (
          <WeekView
            key={body}
            scope={body}
            choose={choose}
            selected={selected}
          />
        )}
      </div>
    </div>
  );
}

function WeekView({
  scope,
  choose,
  selected,
}: {
  scope: string;
  selected?: string;
  choose?: (time: string) => void;
}) {
  const [week, setWeek] = useState(0);
  const [result, setResult] = useState<Week | null>(null);
  const [day, setDay] = useState("");
  const [failed, setFailed] = useState(false);
  const [revision, refresh] = useState(0);
  const busy = !result && !failed;
  function load(offset: number) {
    setResult(null);
    setFailed(false);
    setWeek(offset);
    refresh((n) => n + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    async function getWeek() {
      const response = await fetch("/api/disponibilidade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...JSON.parse(scope), week }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(12000),
        ]),
        cache: "no-store",
      });
      if (!response.ok) throw new Error();
      const data: Week = await response.json();
      if (!Array.isArray(data.slots)) throw new Error();
      if (controller.signal.aborted) return;
      setDay((previous) =>
        previous && data.slots.some((slot) => slot.startsWith(previous))
          ? previous
          : data.slots[0]?.slice(0, 10) || "",
      );
      setResult(data);
    }
    getWeek().catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [scope, week, revision]);
  const days = Array.from(
    new Set(result?.slots.map((slot) => slot.slice(0, 10))),
  );
  const times = result?.slots
    .filter((slot) => slot.startsWith(day))
    .map((slot) => slot.slice(11));
  return (
    <div className="preview-body">
      <p>
        Horário de Brasília · A consulta de horários não reserva uma vaga. A
        Tarotify confirma o horário após a aprovação do pagamento.
      </p>
      {busy && <p role="status">Consultando a agenda…</p>}
      {failed && (
        <p role="alert">
          Não foi possível consultar a agenda. Tente novamente.
        </p>
      )}
      {result && (
        <>
          <div className="preview-nav">
            <button
              type="button"
              aria-label="Semana anterior"
              disabled={!week}
              onClick={() => load(week - 1)}
            >
              <ChevronLeft size={18} />
            </button>
            <span aria-live="polite">
              {shortDate(result.first)} a {shortDate(result.last)} ·{" "}
              {result.duration} min{result.emergency ? " · Emergência" : ""}
            </span>
            <button
              type="button"
              aria-label="Próxima semana"
              disabled={!result.more}
              onClick={() => load(week + 1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          {!days.length ? (
            <p role="status">
              Sem horários livres neste período.
              {result.more ? " Consulte a próxima semana." : ""}
            </p>
          ) : (
            <>
              <div
                className="preview-days"
                role="group"
                aria-label="Dias com horários disponíveis"
              >
                {days.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={day === d}
                    onClick={() => setDay(d)}
                  >
                    {weekday.format(new Date(d + "T12:00:00Z"))} {shortDate(d)}
                  </button>
                ))}
              </div>
              <div
                role="status"
                className="preview-times"
                aria-label={"Horários de " + shortDate(day)}
              >
                {times?.map((t) =>
                  choose ? (
                    <button
                      type="button"
                      key={t}
                      aria-pressed={selected === day + " " + t}
                      onClick={() => choose(day + " " + t)}
                    >
                      {t}
                    </button>
                  ) : (
                    <span key={t}>{t}</span>
                  ),
                )}
              </div>
            </>
          )}
        </>
      )}
      {!busy && (
        <button
          type="button"
          className="preview-update"
          onClick={() => load(week)}
        >
          <RefreshCw aria-hidden="true" size={15} />
          Atualizar horários
        </button>
      )}
    </div>
  );
}

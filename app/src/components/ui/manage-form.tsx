"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { fromZonedTime } from "date-fns-tz";
export type ManageField = {
  name: string;
  label: string;
  type?:
    | "text"
    | "number"
    | "money"
    | "checkbox"
    | "textarea"
    | "datetime-local"
    | "select";
  value?: string | number | boolean;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  required?: boolean;
};
export async function manage(body: Record<string, unknown>) {
  const r = await fetch("/api/manage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "Não foi possível salvar.");
  return d;
}
export function ManageForm({
  title,
  description,
  op,
  fields,
  fixed = {},
  confirm,
  label = "Salvar",
}: {
  title: string;
  description?: string;
  op: string;
  fields: ManageField[];
  fixed?: Record<string, unknown>;
  confirm?: string;
  label?: string;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const router = useRouter();
  return (
    <form
      className="platform-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget);
        const body: Record<string, unknown> = { op, ...fixed };
        for (const f of fields) {
          const value = data.get(f.name);
          body[f.name] =
            f.type === "checkbox"
              ? value === "on"
              : f.type === "money"
                ? Math.round(Number(value) * 100)
                : f.type === "number"
                  ? Number(value)
                  : f.type === "datetime-local"
                    ? fromZonedTime(
                        String(value),
                        "America/Sao_Paulo",
                      ).toISOString()
                    : String(value || "");
        }
        setBusy(true);
        setError("");
        setMessage("");
        try {
          await manage(body);
          setMessage("Salvo com sucesso.");
          router.refresh();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      <fieldset disabled={busy}>
        {fields.map((f) => (
          <label
            key={f.name}
            className={f.type === "checkbox" ? "checkbox-row" : undefined}
          >
            {f.type !== "checkbox" && f.label}
            {f.type === "textarea" ? (
              <textarea
                name={f.name}
                defaultValue={String(f.value || "")}
                maxLength={f.max}
                required={f.required}
              />
            ) : f.type === "select" ? (
              <select
                name={f.name}
                defaultValue={String(f.value || "")}
                required={f.required}
              >
                {f.options?.map((o) => (
                  <option value={o.value} key={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : f.type === "checkbox" ? (
              <>
                <input
                  type="checkbox"
                  name={f.name}
                  defaultChecked={Boolean(f.value)}
                />
                {f.label}
              </>
            ) : (
              <input
                name={f.name}
                type={f.type === "money" ? "number" : f.type || "text"}
                step={f.type === "money" ? "0.01" : undefined}
                defaultValue={
                  typeof f.value === "boolean" ? undefined : f.value
                }
                min={f.min}
                max={
                  f.type === "number" || f.type === "money" ? f.max : undefined
                }
                maxLength={f.type === "text" || !f.type ? f.max : undefined}
                required={f.required}
              />
            )}
          </label>
        ))}
        <button className="button button-primary">
          {busy ? "Salvando…" : label}
        </button>
      </fieldset>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </form>
  );
}
export function ManageButton({
  body,
  children,
}: {
  body: Record<string, unknown>;
  children: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const router = useRouter();
  return (
    <>
      <button
        className="button button-outline"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await manage(body);
            router.refresh();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Salvando…" : children}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

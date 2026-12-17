"use client";
import { AvailabilityPreview } from "@/components/availability-preview";
import { useRouter } from "next/navigation";
import { useState, useRef, useTransition } from "react";
import Link from "next/link";
import type { Service } from "@/lib/types";
import { money } from "@/lib/utils";
import { PaymentOptions } from "@/components/payments/payment-options";
import { Button } from "./ui/button";
import { action } from "./platform-ui";
export function CheckoutForm({
  service: initial,
  initialStart = "",
  stale = false,
  catalog = [initial],
  email,
  enabled = true,
  emergencyGrants,
  contactEmail,
}: {
  service: Service;
  initialStart?: string;
  stale?: boolean;
  catalog?: Service[];
  email: string;
  enabled?: boolean;
  emergencyGrants: string[] | null;
  contactEmail: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState("");
  const [emergency, setEmergency] = useState(false);
  const [units, setUnits] = useState([{ id: 1, reading: initial }]);
  const [chosen, setChosen] = useState<Record<number, string>>({
    1: initialStart,
  });
  const next = useRef(2);
  const [selection, setSelection] = useState("");
  const service = units[0].reading;
  const groups = Array.from(
    new Map(units.map(({ reading }) => [reading.id, reading])).values(),
  );
  const multiple = units.length > 1;
  const [refreshing, startRefresh] = useTransition();
  const [checked, setChecked] = useState(false);
  const authorized =
    service.emergency_enabled && emergencyGrants?.includes(service.id);
  const waiting = emergency && !authorized;
  const emailLink =
    "mailto:" +
    contactEmail +
    "?subject=" +
    encodeURIComponent("Emergência · " + service.name) +
    "&body=" +
    encodeURIComponent(
      "Olá! Gostaria de confirmar a disponibilidade para atendimento de emergência na leitura " +
        service.name +
        ".",
    );

  const full = units.length >= 8;
  const total = units.reduce((sum, u) => sum + u.reading.price_cents, 0);
  const due = emergency ? Math.round(total * 1.5) : total;
  function add(reading: Service) {
    if (busy || emergency || full) return;
    setUnits([...units, { id: next.current++, reading }]);
    setSelection("");
  }
  function remove(id: number) {
    if (!busy && multiple) setUnits(units.filter((u) => u.id !== id));
  }
  return (
    <form
      className="platform-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!enabled || busy || waiting || refreshing || due > 1500000) return;
        const missing = units.findIndex(({ id }) => !chosen[id]);
        if (missing !== -1) {
          setError(
            "Escolha o horário da leitura " +
              (missing + 1) +
              " antes de continuar.",
          );
          e.currentTarget
            .querySelectorAll<HTMLButtonElement>(".preview-toggle")
            [missing]?.focus();
          return;
        }
        setBusy(true);
        setError("");
        const f = new FormData(e.currentTarget);
        const currentKey = key || crypto.randomUUID();
        setKey(currentKey);
        try {
          const items = units.map(({ id, reading }) => ({
            service: reading.id,
            start: chosen[id],
            questions: Array.from({ length: reading.question_limit }, (_, i) =>
              f.get("q-" + id + "-" + i),
            ),
            context: f.get("context-" + id),
          }));
          const r = await action({
            ...(multiple
              ? { action: "cart", items }
              : { action: "order", ...items[0], emergency }),
            name: f.get("name"),
            contact: f.get("contact"),
            accepted: f.get("accepted") === "on",
            key: currentKey,
          });
          router.push(`/conta/pedidos/${r.data}`);
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="order-summary">
        <div className="cart-line" aria-live="polite">
          <h2>Seu carrinho</h2>
          <span>
            {units.length} {multiple ? "leituras" : "leitura"}
          </span>
        </div>
        {groups.map((reading) => {
          const group = units.filter((u) => u.reading.id === reading.id);
          return (
            <div className="cart-line cart-service" key={reading.id}>
              <div>
                <h3>{reading.name}</h3>
                <small>
                  {reading.duration_minutes} min por leitura ·{" "}
                  {money(emergency ? due : reading.price_cents)} cada
                </small>
              </div>
              <div className="cart-stepper">
                <button
                  type="button"
                  aria-label={"Diminuir quantidade de " + reading.name}
                  disabled={busy || !multiple}
                  onClick={() => remove(group[group.length - 1].id)}
                >
                  −
                </button>
                <output aria-label={"Quantidade de " + reading.name}>
                  {group.length}
                </output>
                <button
                  type="button"
                  aria-label={"Aumentar quantidade de " + reading.name}
                  disabled={busy || full || emergency}
                  onClick={() => add(reading)}
                >
                  +
                </button>
              </div>
            </div>
          );
        })}
        {!emergency && !full && (
          <div className="cart-add">
            <label>
              Adicionar outra leitura
              <select
                value={selection}
                onChange={(e) => setSelection(e.target.value)}
                disabled={busy}
              >
                <option value="">Escolha uma leitura</option>
                {catalog.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} · {money(r.price_cents)}
                  </option>
                ))}
              </select>
            </label>
            <Button
              type="button"
              variant="outline"
              disabled={busy || !selection}
              onClick={() => {
                const r = catalog.find((s) => s.id === selection);
                if (r) add(r);
              }}
            >
              Adicionar
            </Button>
          </div>
        )}
        {full && (
          <p role="status">Você atingiu o limite de 8 leituras por compra.</p>
        )}
        {multiple ? (
          <p>
            O atendimento de emergência é individual. Mantenha uma só leitura no
            carrinho para selecionar essa opção.
          </p>
        ) : service.emergency_enabled ? (
          <div className={"urgency-choice" + (emergency ? " selected" : "")}>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={emergency}
                disabled={busy}
                onChange={(e) => {
                  setEmergency(e.target.checked);
                  setChosen({});
                  setError("");
                  setChecked(false);
                }}
              />
              <span>
                Atendimento de emergência <b>+50%</b>
                <small>
                  {money(service.price_cents)} +{" "}
                  {money(
                    Math.round(service.price_cents * 1.5) - service.price_cents,
                  )}{" "}
                  de acréscimo · Total{" "}
                  {money(Math.round(service.price_cents * 1.5))}
                </small>
              </span>
            </label>
            {!emergency && (
              <small>
                Selecione para consultar a disponibilidade antes de pagar.
              </small>
            )}
            {emergency &&
              (authorized ? (
                <p role="status">
                  Emergência autorizada para esta leitura. A autorização vale
                  para um pedido. Escolha abaixo o horário desejado.
                </p>
              ) : (
                <>
                  <p role="status">
                    {refreshing
                      ? "Verificando autorização…"
                      : emergencyGrants === null
                        ? "Não foi possível consultar sua autorização. Tente novamente."
                        : checked
                          ? "Ainda não há autorização para esta leitura."
                          : "Aguardando autorização da Tarotify."}
                  </p>
                  <p>
                    Confirme a disponibilidade por e-mail ou pelas redes
                    sociais. Informe o e-mail da sua conta e o nome da leitura.
                    Depois, verifique a autorização aqui. Nenhuma cobrança foi
                    feita.
                  </p>
                  <div className="detail-actions">
                    <a href={emailLink}>Solicitar por e-mail</a>
                    <Link
                      href="/contato"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Redes sociais
                    </Link>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={refreshing}
                      onClick={() => {
                        setChecked(true);
                        startRefresh(() => router.refresh());
                      }}
                    >
                      Verificar autorização
                    </Button>
                  </div>
                </>
              ))}
          </div>
        ) : (
          <p>Atendimento de emergência indisponível para esta leitura.</p>
        )}
        <div className="cart-line cart-total" aria-live="polite">
          <span>Total a pagar</span>
          <strong>{money(due)}</strong>
        </div>
        {due > 1500000 && (
          <p role="alert">Divida as leituras em compras de até R$ 15.000,00.</p>
        )}
        <PaymentOptions />
        <p>
          Escolha um horário por leitura e pague uma só vez pelo Mercado Pago. A
          escolha é uma solicitação. Após a aprovação do pagamento, a Tarotify
          confirma a vaga na sua conta. Entrega somente por áudio e foto.
        </p>
      </div>
      <section aria-label="Escolha de horários" className="checkout-slots">
        <h2>{multiple ? "Escolha os horários" : "Escolha o horário"}</h2>
        {stale && !chosen[1] && (
          <p role="alert">
            O horário anterior não está mais disponível. Escolha outro para
            continuar.
          </p>
        )}
        {units.map(({ id, reading }, index) => (
          <fieldset key={id} disabled={busy} className="cart-reading">
            <legend>
              Leitura {index + 1} · {reading.name} · {reading.duration_minutes}{" "}
              min
            </legend>
            <AvailabilityPreview
              service={reading.id}
              name={reading.name + " · leitura " + (index + 1)}
              emergency={emergency}
              selected={chosen[id]}
              choose={(start) => {
                setChosen((prev) => ({ ...prev, [id]: start }));
                setError("");
              }}
            />
          </fieldset>
        ))}
      </section>
      <label>
        Seu nome
        <input
          name="name"
          autoComplete="name"
          minLength={2}
          maxLength={120}
          required
        />
      </label>
      <label>
        E-mail da sua conta
        <input value={email} disabled />
      </label>
      <label>
        Contato para o atendimento
        <input
          name="contact"
          placeholder="Seu e-mail ou perfil nas redes sociais"
          minLength={3}
          maxLength={160}
          required
        />
      </label>
      {units.map(({ id, reading }, index) => (
        <fieldset key={id} disabled={busy} className="cart-reading">
          <legend>
            Leitura {index + 1} · {reading.name}
          </legend>
          {Array.from({ length: reading.question_limit }, (_, i) => (
            <label key={i}>
              Pergunta {i + 1}
              <textarea
                name={"q-" + id + "-" + i}
                minLength={1}
                maxLength={2000}
                required
              />
            </label>
          ))}
          <label>
            Contexto adicional (opcional)
            <textarea name={"context-" + id} maxLength={6000} />
          </label>
          {multiple && (
            <button
              type="button"
              className="cart-remove"
              onClick={() => remove(id)}
            >
              Remover leitura {index + 1}
            </button>
          )}
        </fieldset>
      ))}
      <label className="checkbox-row">
        <input type="checkbox" name="accepted" required />
        <span>
          Li os{" "}
          <Link href="/termos-de-uso" target="_blank">
            termos de uso
          </Link>{" "}
          e a{" "}
          <Link href="/politica-de-privacidade" target="_blank">
            política de privacidade
          </Link>
          . Entendo que o agendamento depende da confirmação verificada do
          pagamento, da confirmação da vaga pela Tarotify e que a entrega é por
          áudio e foto.
        </span>
      </label>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {!enabled && (
        <p role="status" className="info-box">
          O Checkout Pro está em configuração. As contratações serão liberadas
          após a ativação do Mercado Pago. Fale por e-mail ou redes sociais.
        </p>
      )}
      <Button
        disabled={busy || !enabled || waiting || refreshing || due > 1500000}
      >
        {busy
          ? "Criando seu pedido…"
          : waiting
            ? "Aguardando autorização de emergência"
            : "Criar pedido para pagamento"}
      </Button>
    </form>
  );
}

"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { MessageCircle, Sparkles, X } from "lucide-react";
import { money } from "@/lib/utils";
import { CelestialSymbol } from "./tarot-art";
import { Button } from "./ui/button";
import styles from "./express-reading.module.css";

// Public contact for this standalone flow. No account or catalog API required.
const phone = "554831976814";
const options = [700, 1300, 2000].map((cents, index) => ({
  count: index + 1,
  label: index === 0 ? "1 pergunta" : `${index + 1} perguntas`,
  price: money(cents),
}));
const expressDescription =
  "Escolha de uma a três perguntas objetivas e receba uma resposta breve e direcionada para cada dúvida.";
export const expressSearch = [
  expressDescription,
  ...options.map((option) => option.label),
].join(" ");

function openWhatsApp(
  event: FormEvent<HTMLFormElement>,
  option: (typeof options)[number],
) {
  event.preventDefault();
  const form = event.currentTarget;
  const fields = new FormData(form);
  const field = (name: string) => String(fields.get(name) ?? "").trim();
  const context = field("context");
  const questions = Array.from(
    form.querySelectorAll<HTMLTextAreaElement>("textarea[name=question]"),
  );
  for (const question of questions) {
    if (!question.value.trim()) {
      question.setCustomValidity("Escreva sua pergunta.");
      question.reportValidity();
      return;
    }
  }
  const message = [
    `Olá, Tarotify! Quero contratar a Pergunta Express com ${option.label} por ${option.price} no total.`,
    "",
    "Nome: " + field("customer"),
    "Baralho: " + field("deck"),
    ...questions.map((q, index) => `Pergunta ${index + 1}: ${q.value.trim()}`),
    ...(context ? ["Contexto: " + context] : []),
    "",
    "Pode me enviar a chave Pix? Vou anexar o comprovante aqui na conversa.",
  ].join("\n");
  window.open(
    "https://wa.me/" + phone + "?text=" + encodeURIComponent(message),
    "_blank",
    "noopener,noreferrer",
  );
}

export function ExpressReading() {
  const [option, setOption] = useState(options[0]);
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const clear = () => {
      dialog.current?.close();
      form.current?.reset();
    };
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, []);

  return (
    <article
      className={`service-card service-featured ${styles.card}`}
      aria-labelledby="express-name"
    >
      <div className={`service-visual ${styles.art}`}>
        <svg viewBox="0 -10 200 190" aria-hidden="true">
          {(["moon", "sun", "star"] as const).map((kind, index) => (
            <g
              key={kind}
              transform={`rotate(${[-22, 22, 0][index]} 100 173)`}
              fill="#21152e"
              stroke="currentColor"
              strokeWidth="1.3"
            >
              <rect x="62" y="49" width="76" height="115" rx="6" />
              <rect
                x="67"
                y="54"
                width="66"
                height="105"
                rx="3"
                opacity=".54"
              />
              <g transform="translate(53 62) scale(.47)">
                <CelestialSymbol kind={kind} />
              </g>
              <path
                d="m100 63 3 4-3 4-3-4z m0 79 3 4-3 4-3-4z"
                fill="currentColor"
              />
            </g>
          ))}
        </svg>
        <span className="visual-orbit" />
        <span className="service-badge">
          <Sparkles size={12} />
          Atendimento Express
        </span>
      </div>
      <div className="service-content">
        <span className="eyebrow">PERGUNTAS OBJETIVAS</span>
        <h3 id="express-name">Pergunta Express</h3>
        <p className="service-category">
          Tarô ou Baralho Cigano · 1 a 3 cartas
        </p>
        <p>{expressDescription}</p>
        <p className="service-format">
          Somente Pix · Entrega em até 24 horas após a confirmação do pagamento.
        </p>
        <div className="service-bottom">
          <dl className={styles.rates} aria-label="Valores por quantidade">
            {options.map((item) => (
              <div key={item.count}>
                <dt>{item.label}</dt>
                <dd>{item.price}</dd>
              </div>
            ))}
          </dl>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-haspopup="dialog"
            onClick={() => dialog.current?.showModal()}
          >
            Contratar consulta
          </Button>
        </div>
      </div>
      <dialog
        className={styles.modal}
        ref={dialog}
        aria-labelledby="express-title"
        aria-describedby="express-intro"
        onClose={() => form.current?.reset()}
      >
        <form
          className={`platform-form ${styles.form}`}
          autoComplete="off"
          method="dialog"
          ref={form}
          onSubmit={(event) => openWhatsApp(event, option)}
          onReset={(event) => {
            setOption(options[0]);
            event.currentTarget
              .querySelectorAll("textarea")
              .forEach((q) => q.setCustomValidity(""));
          }}
        >
          <header>
            <span className="eyebrow">
              <Sparkles size={14} aria-hidden="true" />
              Atendimento Express
            </span>
            <h2 id="express-title">Pergunta Express</h2>
            <button
              className={styles.close}
              type="button"
              aria-label="Fechar"
              onClick={() => dialog.current?.close()}
            >
              <X size={21} />
            </button>
            <p id="express-intro">
              Tiragem de 1 a 3 cartas. Receba respostas breves por foto e áudio
              no WhatsApp.
            </p>
          </header>
          <label>
            Quantidade de perguntas
            <select
              value={option.count}
              onChange={(event) =>
                setOption(options[event.currentTarget.selectedIndex])
              }
            >
              {options.map((item) => (
                <option key={item.count} value={item.count}>
                  {item.label} · {item.price}
                </option>
              ))}
            </select>
          </label>
          <label>
            Seu nome
            <input
              name="customer"
              required
              maxLength={70}
              pattern=".*\S.*"
              placeholder="Como posso te chamar?"
            />
          </label>
          <fieldset>
            <legend>Escolha o baralho</legend>
            <div className={styles.decks}>
              {["Tarô", "Baralho Cigano"].map((deck) => (
                <label key={deck}>
                  <input type="radio" required name="deck" value={deck} />
                  {deck}
                </label>
              ))}
            </div>
          </fieldset>
          {Array.from({ length: option.count }, (_, index) => (
            <label key={index}>
              {option.count === 1 ? "Sua pergunta" : `Pergunta ${index + 1}`}
              <textarea
                name="question"
                required
                maxLength={280}
                rows={2}
                placeholder="Qual é a sua dúvida?"
                onInput={(event) => event.currentTarget.setCustomValidity("")}
              />
            </label>
          ))}
          <label>
            Contexto adicional (opcional)
            <textarea
              name="context"
              maxLength={400}
              rows={2}
              placeholder="Conte apenas o necessário para a leitura."
            />
          </label>
          <div className={styles.payment}>
            <div aria-live="polite" aria-atomic="true">
              <span>Total · Somente Pix</span>
              <strong>{option.price}</strong>
            </div>
            <p>
              Peça a chave pelo WhatsApp e anexe o comprovante na conversa. Você
              recebe a leitura em até 24 horas após a confirmação manual do
              pagamento.
            </p>
          </div>
          <small>
            O site não salva suas respostas. Ao continuar, os dados vão para o
            WhatsApp. Revise a mensagem e toque em enviar.
          </small>
          <Button type="submit">
            <MessageCircle size={19} aria-hidden="true" />
            Enviar solicitação pelo WhatsApp
          </Button>
        </form>
      </dialog>
    </article>
  );
}

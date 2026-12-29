"use client";

import { useEffect, useRef, type FormEvent } from "react";
import { MessageCircle, Sparkles, X } from "lucide-react";
import { money } from "@/lib/utils";
import { CelestialSymbol } from "./tarot-art";
import { Button } from "./ui/button";
import styles from "./express-reading.module.css";

// Public contact for this standalone flow. No account or catalog API required.
const phone = "554831976814";
const price = money(1990);
export const expressDescription =
  "Uma leitura rápida e objetiva para quem deseja orientação sobre uma dúvida específica, sem precisar contratar uma consulta aprofundada.";

function openWhatsApp(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const form = event.currentTarget;
  const fields = new FormData(form);
  const field = (name: string) => String(fields.get(name) ?? "").trim();
  const context = field("context");
  const question = form.querySelector<HTMLTextAreaElement>(
    "textarea[name=question]",
  )!;
  if (!field("question")) {
    question.setCustomValidity("Escreva sua pergunta.");
    question.reportValidity();
    return;
  }
  const message = [
    "Olá, Tarotify! Quero contratar a Pergunta Express por " + price + ".",
    "",
    "Nome: " + field("customer"),
    "Baralho: " + field("deck"),
    "Pergunta: " + field("question"),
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
        <span className="eyebrow">UMA PERGUNTA OBJETIVA</span>
        <h3 id="express-name">Pergunta Express</h3>
        <p className="service-category">
          Tarô ou Baralho Cigano · 1 a 3 cartas
        </p>
        <p>{expressDescription}</p>
        <p className="service-format">
          Resposta breve e direcionada em até 24 horas após a confirmação do
          Pix.
        </p>
        <div className="service-bottom">
          <div>
            <small>Somente Pix</small>
            <strong>{price}</strong>
          </div>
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
          onSubmit={openWhatsApp}
          onReset={(event) =>
            event.currentTarget.querySelector("textarea")?.setCustomValidity("")
          }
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
              Uma pergunta objetiva, de 1 a 3 cartas e uma resposta breve e
              direcionada por foto e áudio no WhatsApp.
            </p>
          </header>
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
          <label>
            Sua pergunta
            <textarea
              name="question"
              required
              maxLength={280}
              rows={2}
              placeholder="Qual é a sua dúvida?"
              onInput={(event) => event.currentTarget.setCustomValidity("")}
            />
          </label>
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
            <div>
              <span>Somente Pix</span>
              <strong>{price}</strong>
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

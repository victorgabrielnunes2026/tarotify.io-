import type { Metadata } from "next";
import Link from "next/link";
import { FAQ } from "@/components/faq";
import { Button } from "@/components/ui/button";
export const metadata: Metadata = {
  title: "Perguntas frequentes",
  description:
    "Tire suas dúvidas sobre leituras de Tarot, atendimento online e a proposta da Tarotify.",
  alternates: { canonical: "/perguntas-frequentes" },
};
export default function Questions() {
  return (
    <div className="container content-page">
      <span className="eyebrow">ESPAÇO PARA SUAS DÚVIDAS</span>
      <h1>
        Antes de <em>começar.</em>
      </h1>
      <p className="lead">
        Algumas respostas para você se sentir à vontade na sua primeira leitura.
      </p>
      <FAQ />
      <div className="contact-card">
        <h2>Ficou alguma pergunta?</h2>
        <p>Vamos conversar sobre ela por e-mail ou redes sociais.</p>
        <div className="detail-actions">
          <Button asChild>
            <Link href="/contato">Entre em contato</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

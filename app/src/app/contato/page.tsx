import type { Metadata } from "next";
import Link from "next/link";
import { Mail, Instagram } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyMessage } from "@/components/share";
import { site } from "@/lib/site";
export const metadata: Metadata = {
  title: "Contato",
  description:
    "Fale com a Tarotify por e-mail ou redes sociais. Consultas somente por áudio e foto.",
  alternates: { canonical: "/contato" },
};
export default function Contact() {
  return (
    <div className="container content-page">
      <span className="eyebrow">NOSSO PONTO DE ENCONTRO</span>
      <h1>
        Vamos <em>conversar?</em>
      </h1>
      <p className="lead">
        Procure a Tarotify por e-mail ou redes sociais. As consultas são
        entregues somente por áudio e foto.
      </p>
      <section className="contact-card">
        <Mail size={28} color="#d5b77b" />
        <h2>E-mail</h2>
        <p>{site.email}</p>
        <div className="detail-actions">
          <Button asChild>
            <a href={`mailto:${site.email}`}>
              <Mail size={17} /> Enviar e-mail
            </a>
          </Button>
        </div>
      </section>
      <section className="contact-card">
        <Instagram size={28} color="#d5b77b" />
        <h2>Redes sociais</h2>
        <p>{site.instagramHandle}</p>
        <div className="detail-actions">
          <Button asChild variant="outline">
            <a href={site.instagram} target="_blank" rel="noopener noreferrer">
              Acessar redes sociais
            </a>
          </Button>
          <CopyMessage />
        </div>
      </section>
      <div className="prose">
        <h2>Antes de enviar sua mensagem</h2>
        <p>
          Informe o serviço desejado ou o número do pedido para tirar dúvidas
          sobre pagamento, agendamento ou entrega. Não envie documentos ou dados
          sensíveis desnecessários.
        </p>
        <p>
          As consultas não acontecem por vídeo ou chamada ao vivo: você recebe
          áudio e foto. O horário reservado organiza a produção da sua leitura.
        </p>
        <p>
          Para questões de privacidade, escreva para {site.email} ou use a
          solicitação na sua conta.
        </p>
        <p>
          Confira também as{" "}
          <Link href="/perguntas-frequentes">perguntas frequentes</Link>.
        </p>
      </div>
    </div>
  );
}

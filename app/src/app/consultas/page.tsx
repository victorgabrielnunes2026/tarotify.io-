import type { Metadata } from "next";
import { getServices } from "@/lib/data";
import { ReadingGuide } from "@/components/reading-guide";
import { ServiceCatalog } from "@/components/service-catalog";
export const metadata: Metadata = {
  title: "Consultas e leituras de Tarot",
  description:
    "Conheça a Pergunta Express sem cadastro, perguntas avulsas, consulta completa, Templo de Afrodite e mandalas. Combine o pagamento pelo WhatsApp.",
  alternates: { canonical: "/consultas" },
};
export const dynamic = "force-dynamic";
export default async function Consultas() {
  const services = await getServices();
  return (
    <div className="container catalog-page">
      <div className="page-heading">
        <span className="eyebrow">ENCONTRE A LEITURA PARA O SEU MOMENTO</span>
        <h1>
          Seu universo.
          <br />
          <em>Novas perspectivas.</em>
        </h1>
        <p>
          Explore nossas consultas, conheça cada proposta e escolha um espaço
          para acolher as suas perguntas.
        </p>
      </div>
      <ReadingGuide items={services} />
      <ServiceCatalog items={services} />
      <div className="info-box">
        Na Pergunta Express, solicite a chave Pix diretamente pelo WhatsApp.
        Para as outras leituras, crie o pedido na sua conta e combine o
        pagamento pelo WhatsApp. Dúvidas? Fale por e-mail ou redes sociais.
      </div>
    </div>
  );
}

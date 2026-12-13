import type { Metadata } from "next";
import { getServices } from "@/lib/data";
import { ReadingGuide } from "@/components/reading-guide";
import { ServiceCatalog } from "@/components/service-catalog";
export const metadata: Metadata = {
  title: "Consultas e leituras de Tarot",
  description:
    "Explore perguntas avulsas, consulta completa, Templo de Afrodite e mandalas. Leituras de Tarot a partir de R$ 7,00.",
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
        Consultas somente por áudio e foto. Após a confirmação verificada do
        Mercado Pago, você recebe um link seguro para agendar. Dúvidas? Fale por
        e-mail ou redes sociais.
      </div>
    </div>
  );
}

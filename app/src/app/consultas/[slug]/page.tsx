import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { effectivePrice, emergencyPrice } from "@/lib/catalog";
import { serviceDetails } from "@/lib/site";
import { money } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TarotCard } from "@/components/tarot-art";
import { CopyMessage, ShareButton } from "@/components/share";
export const dynamic = "force-dynamic";
import { getServices, getService } from "@/lib/data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const s = await getService(slug);
  return s
    ? {
        title: s.name,
        description: s.description,
        alternates: { canonical: `/consultas/${s.slug}` },
        openGraph: {
          title: `${s.name} | Tarotify`,
          description: s.description,
        },
      }
    : { title: "Leitura não encontrada" };
}
export default async function ServicePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const s = await getService(slug);
  const catalog = await getServices();
  if (!s) notFound();
  const d = serviceDetails[s.slug] || {
    subtitle: "Uma leitura para o seu momento.",
    includes: ["Entrega somente por áudio e foto"],
    reflection: "Que perspectiva você deseja explorar?",
    symbol: "star" as const,
  };
  const art = {
    moon: ["A Lua", "XVIII"],
    sun: ["O Sol", "XIX"],
    star: ["A Estrela", "XVII"],
    heart: ["Os Amantes", "VI"],
    wheel: ["O Mundo", "XXI"],
  }[d.symbol];
  return (
    <>
      <div className="container service-detail">
        <nav className="breadcrumbs" aria-label="Caminho da página">
          <Link href="/">Início</Link>
          <span>/</span>
          <Link href="/consultas">Consultas</Link>
          <span>/</span>
          <span aria-current="page">{s.name}</span>
        </nav>
        <div className="detail-grid">
          <div className="detail-art">
            <TarotCard kind={d.symbol} name={art[0]} numeral={art[1]} />
          </div>
          <div className="detail-copy">
            <span className="eyebrow">
              {s.question_limit > 0
                ? "PERGUNTAS AVULSAS"
                : "CONSULTAS ESPECIAIS"}
            </span>
            <h1>{s.name}</h1>
            <div className="detail-subtitle">{d.subtitle}</div>
            <p>{s.description}</p>
            <div className="detail-price">
              <strong>{money(effectivePrice(s))}</strong>
              <span>{s.duration_minutes} minutos · áudio + foto</span>
            </div>
            <ul className="check-list">
              {d.includes.map((i) => (
                <li key={i}>
                  <Check size={16} />
                  {i}
                </li>
              ))}
            </ul>
            <p className="info-box">
              Emergência: {money(emergencyPrice(s.price_cents))} (+50%), após
              confirmação de disponibilidade. Agendamento na plataforma após
              confirmação manual do pagamento. Somente foto + áudio.
            </p>
            <div className="detail-actions">
              <Button asChild>
                <Link href={`/contratar/${s.slug}`}>
                  Contratar esta consulta
                </Link>
              </Button>
              <CopyMessage service={s.name} />
            </div>
            <p className="detail-note">
              Entrega somente por áudio e foto. Agendamento liberado após a
              confirmação manual do Pix. Para tirar dúvidas, fale por{" "}
              <Link href="/contato">e-mail ou redes sociais</Link>.
            </p>
            <ShareButton
              title={`${s.name} | Tarotify`}
              text={`Conheça a leitura ${s.name} da Tarotify: ${money(effectivePrice(s))}.`}
            />
          </div>
        </div>
        <aside className="reflection">
          <span className="eyebrow">UMA PERGUNTA PARA LEVAR COM VOCÊ</span>
          <blockquote>“{d.reflection}”</blockquote>
        </aside>
      </div>
      <section className="container related">
        <h2>Outros caminhos para explorar</h2>
        <div className="related-links">
          {catalog
            .filter((x) => x.slug !== s.slug)
            .slice(0, 3)
            .map((x) => (
              <Button key={x.id} variant="outline" asChild>
                <Link href={`/consultas/${x.slug}`}>
                  {x.name} · {money(effectivePrice(x))}
                </Link>
              </Button>
            ))}
        </div>
      </section>
    </>
  );
}

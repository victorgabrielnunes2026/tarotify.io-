"use client";
import Image from "next/image";
import { serviceCategory, categories } from "@/lib/service-presentation";
import { useState } from "react";
import Link from "next/link";
import { Search, Sparkles, X } from "lucide-react";
import { effectivePrice } from "@/lib/catalog";
import { money } from "@/lib/utils";
import { serviceDetails } from "@/lib/site";
import { CelestialSymbol } from "./tarot-art";
import { Button } from "./ui/button";
import { ExpressReading, expressDescription } from "./express-reading";
export function ServiceCatalog({
  compact = false,
  items,
}: {
  compact?: boolean;
  items: import("@/lib/types").Service[];
}) {
  const [filter, setFilter] = useState("Todas as leituras");
  const [query, setQuery] = useState("");
  const options = [
    "Todas as leituras",
    "Perguntas avulsas",
    "Consultas especiais",
    ...new Set([...categories, ...items.map(serviceCategory)]),
  ];
  const normalized = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const services = [...items]
    .sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) ||
        a.price_cents - b.price_cents,
    )
    .filter(
      (s) =>
        s.active &&
        (filter === "Todas as leituras" ||
          (filter === "Perguntas avulsas"
            ? s.question_limit > 0
            : filter === "Consultas especiais"
              ? s.question_limit === 0
              : serviceCategory(s) === filter)) &&
        normalized(s.name + " " + s.description).includes(normalized(query)),
    );
  const showExpress =
    !compact &&
    ["Todas as leituras", "Perguntas avulsas", "Consultas gerais"].includes(
      filter,
    ) &&
    normalized(
      "Pergunta Express Atendimento Express Tarô Baralho Cigano Pix 1 a 3 cartas resposta breve e direcionada " +
        expressDescription,
    ).includes(normalized(query));
  const cards = services.map((s) => <ServiceCard key={s.id} service={s} />);
  if (showExpress) {
    const before = services.findIndex((s) => s.slug === "uma-pergunta");
    cards.splice(Math.max(0, before), 0, <ExpressReading key="express" />);
  }
  return (
    <div className="catalog">
      <p className="info-box">
        {!compact &&
          "Pergunta Express: receba a leitura pelo WhatsApp em até 24 horas, sem cadastro. "}
        {compact ? "Você recebe" : "Nas demais consultas, você recebe"} a foto e
        o áudio na sua conta em até 48 horas. O prazo começa com a confirmação
        do pagamento. Emergências nas consultas tradicionais têm acréscimo de
        50% e dependem de disponibilidade.
      </p>
      {!compact && (
        <div className="catalog-toolbar">
          <div
            className="filter-tabs"
            role="group"
            aria-label="Filtrar consultas"
          >
            {options.map((o) => (
              <button
                key={o}
                aria-pressed={filter === o}
                onClick={() => setFilter(o)}
              >
                {o}
              </button>
            ))}
          </div>
          {!compact && (
            <label className="search-input">
              <Search size={17} />
              <span className="sr-only">Buscar consulta</span>
              <input
                placeholder="Encontre sua leitura"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button onClick={() => setQuery("")} aria-label="Limpar busca">
                  <X size={16} />
                </button>
              )}
            </label>
          )}
        </div>
      )}
      <div className="service-grid" aria-live="polite">
        {cards}
      </div>
      {cards.length === 0 && (
        <div className="empty-state">
          <Search />
          <h3>Nenhuma leitura encontrada</h3>
          <p>Experimente outro termo ou explore todas as consultas.</p>
          <Button
            variant="outline"
            onClick={() => {
              setQuery("");
              setFilter(options[0]);
            }}
          >
            Limpar filtros
          </Button>
        </div>
      )}
    </div>
  );
}

function ServiceCard({
  service: s,
}: {
  service: import("@/lib/types").Service;
}) {
  return (
    <article
      className={`service-card ${(s.featured ?? s.slug === "consulta-completa") ? "service-featured" : ""}`}
    >
      <div
        className={`service-visual visual-${serviceDetails[s.slug]?.symbol || "star"}`}
      >
        {s.image_path ? (
          <Image
            src={s.image_path}
            alt={s.name}
            width={400}
            height={300}
            className="service-photo"
          />
        ) : (
          <svg viewBox="0 0 200 190" aria-hidden="true">
            <CelestialSymbol kind={serviceDetails[s.slug]?.symbol || "star"} />
          </svg>
        )}
        <span className="visual-orbit" />
        {(s.featured ?? s.slug === "consulta-completa") && (
          <span className="service-badge">
            <Sparkles size={12} />{" "}
            {s.slug === "a-chave-dos-caminhos"
              ? "TIRAGEM EXCLUSIVA"
              : "EM DESTAQUE"}
          </span>
        )}
      </div>
      <div className="service-content">
        <span className="eyebrow">
          {s.question_limit > 0
            ? "CLAREZA PARA SUA DÚVIDA"
            : s.slug.includes("mandala")
              ? "OS SEUS CICLOS"
              : "MERGULHE MAIS FUNDO"}
        </span>
        <h3>
          <Link href={`/consultas/${s.slug}`}>{s.name}</Link>
        </h3>
        <p className="service-category">{serviceCategory(s)}</p>
        <p>{s.description}</p>
        <p className="service-format">Foto + áudio · Entrega em até 48 horas</p>
        <div className="service-bottom">
          <div>
            <small>Investimento</small>
            <strong>{money(effectivePrice(s))}</strong>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href={`/consultas/${s.slug}`}>Ver detalhes</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

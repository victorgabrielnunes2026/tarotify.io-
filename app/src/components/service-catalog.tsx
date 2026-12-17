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
  return (
    <div className="catalog">
      <p className="info-box">
        Escolha o horário ao contratar. A Tarotify confirma a vaga após o
        pagamento. Entrega somente por foto + áudio. Emergências: acréscimo de
        50%, mediante disponibilidade confirmada.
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
        {services.map((s) => (
          <article
            className={`service-card ${(s.featured ?? s.slug === "consulta-completa") ? "service-featured" : ""}`}
            key={s.id}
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
                  <CelestialSymbol
                    kind={serviceDetails[s.slug]?.symbol || "star"}
                  />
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
              <p className="service-format">
                {s.duration_minutes} min · áudio + foto
              </p>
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
        ))}
      </div>
      {services.length === 0 && (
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

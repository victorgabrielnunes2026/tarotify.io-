"use client";
import { useState } from "react";
import Link from "next/link";
import { needs, recommendation } from "@/lib/service-presentation";
import type { Service } from "@/lib/types";
export function ReadingGuide({ items }: { items: Service[] }) {
  const [choice, setChoice] = useState("");
  const service = recommendation(items, choice);
  return (
    <section
      className="reading-guide platform-form"
      aria-labelledby="reading-guide-title"
    >
      <h2 id="reading-guide-title">Qual tiragem é ideal para o seu momento?</h2>
      <p>
        Escolha o que deseja explorar. A sugestão é uma orientação sobre o
        catálogo, sem diagnóstico ou promessa de resultados.
      </p>
      <label>
        O que você procura?
        <select value={choice} onChange={(e) => setChoice(e.target.value)}>
          <option value="">Selecione uma opção</option>
          {needs.map((n) => (
            <option key={n.slug} value={n.slug}>
              {n.label}
            </option>
          ))}
        </select>
      </label>
      <div aria-live="polite">
        {choice &&
          (service ? (
            <div>
              <h3>{service.name}</h3>
              <p>{service.description}</p>
              <Link
                className="button button-outline"
                href={`/consultas/${service.slug}`}
              >
                Conhecer esta consulta
              </Link>
            </div>
          ) : (
            <p>
              Esta leitura está indisponível no momento. Explore as outras
              consultas abaixo.
            </p>
          ))}
      </div>
    </section>
  );
}

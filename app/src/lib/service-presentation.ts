import type { Service } from "./types";
export const categories = [
  "Amor e relacionamentos",
  "Destravamento de caminhos",
  "Espiritualidade e autoconhecimento",
  "Consultas gerais",
];
export function serviceCategory(s: Service) {
  if (s.category) return s.category;
  if (["templo-de-afrodite", "alem-do-silencio"].includes(s.slug))
    return categories[0];
  if (
    [
      "a-chave-dos-caminhos",
      "entre-dois-caminhos",
      "destino-profissional",
    ].includes(s.slug)
  )
    return categories[1];
  if (
    ["quebra-de-ciclos", "espelho-da-alma", "portal-das-estrelas"].includes(
      s.slug,
    )
  )
    return categories[2];
  return categories[3];
}
export const needs = [
  {
    label: "Quero compreender uma relação amorosa",
    slug: "templo-de-afrodite",
  },
  { label: "Estou vivendo um afastamento", slug: "alem-do-silencio" },
  { label: "Estou indeciso entre dois caminhos", slug: "entre-dois-caminhos" },
  { label: "Sinto que meus padrões se repetem", slug: "quebra-de-ciclos" },
  { label: "Preciso de orientação profissional", slug: "destino-profissional" },
  { label: "Quero uma visão abrangente", slug: "consulta-completa" },
  {
    label: "Quero refletir sobre meus bloqueios",
    slug: "a-chave-dos-caminhos",
  },
];
export function recommendation(items: Service[], slug: string) {
  return items.find((s) => s.active && s.slug === slug);
}

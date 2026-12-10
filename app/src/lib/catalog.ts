import type { Service } from "./types";
const entries = [
  [
    "uma-pergunta",
    "1 pergunta",
    "Uma leitura direcionada para uma dúvida específica.",
    700,
    1,
  ],
  [
    "duas-perguntas",
    "2 perguntas",
    "Orientação sobre duas questões escolhidas por você.",
    1500,
    2,
  ],
  [
    "tres-perguntas",
    "3 perguntas",
    "Uma leitura direcionada para três questões.",
    3000,
    3,
  ],
  [
    "consulta-completa",
    "Consulta completa",
    "Um olhar aprofundado sobre sua vida emocional, profissional, financeira e pessoal.",
    8000,
    0,
  ],
  [
    "templo-de-afrodite",
    "Templo de Afrodite",
    "Sentimentos, intenções e caminhos possíveis para a sua conexão afetiva.",
    7500,
    0,
  ],
  [
    "mandala-anual",
    "Mandala Anual",
    "Doze meses de possibilidades: tendências, desafios e orientações para cada ciclo.",
    15000,
    0,
  ],
  [
    "mandala-mensal",
    "Mandala Mensal",
    "Amor, carreira, finanças e desenvolvimento pessoal sob a luz de um novo mês.",
    7000,
    0,
  ],
] as const;
export const catalog: Service[] = entries.map((s, i) => ({
  id: `00000000-0000-4000-8000-00000000000${i + 1}`,
  slug: s[0],
  name: s[1],
  description: s[2],
  price_cents: s[3],
  question_limit: s[4],
  active: true,
  duration_minutes: [10, 15, 20, 60, 45, 90, 45][i],
}));
export function effectivePrice(s: Service) {
  return s.price_cents;
}

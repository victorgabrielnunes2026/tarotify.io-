import type { Service } from "./types";
const entries = [
  [
    "uma-pergunta",
    "1 pergunta",
    "Uma leitura direcionada para uma dúvida específica.",
    3490,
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
    25000,
    0,
  ],
  [
    "templo-de-afrodite",
    "Templo de Afrodite",
    "Sentimentos, intenções e caminhos possíveis para a sua conexão afetiva.",
    7000,
    0,
  ],
  [
    "mandala-anual",
    "Mandala Anual",
    "Doze meses de possibilidades: tendências, desafios e orientações para cada ciclo.",
    28000,
    0,
  ],
  [
    "mandala-mensal",
    "Mandala Mensal",
    "Amor, carreira, finanças e desenvolvimento pessoal sob a luz de um novo mês.",
    14000,
    0,
  ],
  [
    "a-chave-dos-caminhos",
    "A Chave dos Caminhos",
    "Identificar bloqueios e explorar possíveis soluções.",
    8500,
    0,
  ],
  [
    "alem-do-silencio",
    "Além do Silêncio",
    "Compreender uma conexão marcada pelo afastamento.",
    4000,
    0,
  ],
  [
    "entre-dois-caminhos",
    "Entre Dois Caminhos",
    "Analisar duas possibilidades diante de uma decisão.",
    5500,
    0,
  ],
  [
    "quebra-de-ciclos",
    "Quebra de Ciclos",
    "Refletir sobre padrões repetitivos.",
    9800,
    0,
  ],
  [
    "espelho-da-alma",
    "Espelho da Alma",
    "Autoconhecimento e bloqueios emocionais.",
    13500,
    0,
  ],
  [
    "destino-profissional",
    "Destino Profissional",
    "Carreira, oportunidades e decisões.",
    4000,
    0,
  ],
  [
    "portal-das-estrelas",
    "Portal das Estrelas",
    "Orientação espiritual e propósito.",
    5500,
    0,
  ],
] as const;
export const catalog: Service[] = entries.map((s, i) => ({
  id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
  slug: s[0],
  name: s[1],
  description: s[2],
  price_cents: s[3],
  question_limit: s[4],
  active: !["duas-perguntas", "tres-perguntas"].includes(s[0]),
  duration_minutes: [10, 15, 20, 60, 45, 90, 45][i] ?? 30,
}));
export function effectivePrice(s: Service) {
  return s.price_cents;
}

export function emergencyPrice(cents: number) {
  return Math.round(cents * 1.5);
}

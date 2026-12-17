export const site = {
  name: "Tarotify",
  tagline: "Desvende seus caminhos. Transforme seus ciclos.",
  instagram: "https://www.instagram.com/tarotify__/",
  instagramHandle: "@tarotify__",
  email: "tarotify7@gmail.com",
  url: process.env.NEXT_PUBLIC_APP_URL || "https://tarotify.site",
};
export const faqs = [
  {
    question: "Como funcionam os atendimentos de emergência?",
    answer:
      "Atendimentos de emergência têm acréscimo de 50% sobre o valor normal e dependem de confirmação prévia de disponibilidade. Após a autorização, solicite um horário e pague pelo Mercado Pago. Aguarde a confirmação da Tarotify. A entrega é somente por foto e áudio.",
  },
  {
    question: "Como escolho a leitura ideal para mim?",
    answer:
      "Para uma dúvida específica, comece pelas perguntas avulsas. Para explorar diferentes áreas da vida, conheça a consulta completa. O Templo de Afrodite é voltado às relações, e as mandalas acompanham os ciclos do mês ou do ano. Se ainda estiver em dúvida, fale com a Tarotify por e-mail ou redes sociais.",
  },
  {
    question: "Como funciona o atendimento online?",
    answer:
      "Escolha um serviço e um horário, depois pague pelo Mercado Pago. A vaga fica reservada quando a Tarotify confirma a solicitação na sua conta. A entrega é somente por áudio e foto.",
  },
  {
    question: "O Tarot prevê o futuro com certeza?",
    answer:
      "Não. O Tarot é uma linguagem simbólica que convida à reflexão e ao autoconhecimento. Uma leitura explora perspectivas e possibilidades, sem garantir acontecimentos nem substituir as suas escolhas.",
  },
  {
    question: "Preciso saber algo sobre Tarot para consultar?",
    answer:
      "Não é necessário ter experiência. Você pode chegar com uma pergunta, uma situação que deseja compreender ou apenas a vontade de olhar para si com mais atenção.",
  },
  {
    question: "Como posso preparar minhas perguntas?",
    answer:
      "Prefira perguntas abertas, voltadas ao que você pode compreender ou fazer: “O que posso observar nesta situação?” ou “Como posso cuidar melhor deste momento?”. Evite compartilhar documentos, senhas ou informações desnecessárias sobre outras pessoas.",
  },
  {
    question: "Qual é o prazo para receber a consulta?",
    answer:
      "Você escolhe um horário disponível após a aprovação do pagamento. O tempo reservado considera a duração do serviço. A entrega é somente por áudio e foto; tire dúvidas por tarotify7@gmail.com ou pelas redes sociais.",
  },
  {
    question: "Quais formas de pagamento posso usar?",
    answer:
      "No Mercado Pago, escolha Pix, cartão de crédito à vista ou cartão de débito entre as opções disponíveis para sua compra. Se o débito não aparecer, escolha outra forma disponível. Digite os dados do cartão somente no Mercado Pago.",
  },
  {
    question: "Posso pagar ou agendar por este site?",
    answer:
      "Sim, quando o Checkout Pro estiver ativado. O pagamento é feito pelo Mercado Pago e verificado pela plataforma. Escolha um horário por leitura durante a compra. Depois do pagamento, a Tarotify confirma a disponibilidade. Se houver conflito, solicite outro horário no pedido, sem pagar novamente. O retorno do checkout, sozinho, não confirma o pagamento.",
  },
];
export const serviceDetails: Record<
  string,
  {
    subtitle: string;
    includes: string[];
    reflection: string;
    symbol: "star" | "moon" | "sun" | "heart" | "wheel";
  }
> = {
  "uma-pergunta": {
    subtitle: "Um ponto de luz para a sua dúvida.",
    includes: [
      "Uma pergunta escolhida por você",
      "Leitura focada na situação apresentada",
      "Orientação simbólica para a sua reflexão",
    ],
    reflection: "O que eu preciso compreender sobre este momento?",
    symbol: "star",
  },
  "duas-perguntas": {
    subtitle: "Duas questões, novas perspectivas.",
    includes: [
      "Duas perguntas escolhidas por você",
      "Leitura direcionada para cada questão",
      "Espaço para olhar diferentes aspectos do seu momento",
    ],
    reflection:
      "Que perspectivas podem me ajudar a decidir com mais consciência?",
    symbol: "moon",
  },
  "tres-perguntas": {
    subtitle: "Mais espaço para entender seus caminhos.",
    includes: [
      "Três perguntas escolhidas por você",
      "Leituras direcionadas para as três questões",
      "Reflexões para conectar os temas que importam",
    ],
    reflection: "Quais caminhos merecem a minha atenção agora?",
    symbol: "sun",
  },
  "consulta-completa": {
    subtitle: "Um encontro profundo com o seu momento.",
    includes: [
      "Panorama da vida emocional e pessoal",
      "Reflexões sobre trabalho e vida financeira",
      "Uma leitura aprofundada dos temas apresentados",
    ],
    reflection:
      "Como posso olhar para as diferentes áreas da minha vida com mais clareza?",
    symbol: "star",
  },
  "templo-de-afrodite": {
    subtitle: "Um olhar sensível para os seus vínculos.",
    includes: [
      "Reflexão sobre sentimentos e intenções",
      "Dinâmica afetiva e possibilidades da conexão",
      "Orientações para olhar para a relação com consciência",
    ],
    reflection:
      "O que esta conexão desperta em mim e como posso cuidar dos meus limites?",
    symbol: "heart",
  },
  "mandala-anual": {
    subtitle: "Um novo ciclo, doze possibilidades.",
    includes: [
      "Panorama simbólico dos próximos 12 meses",
      "Tendências, desafios e oportunidades de cada período",
      "Orientações para atravessar o ciclo com intenção",
    ],
    reflection: "O que desejo cultivar ao longo do meu próximo ciclo?",
    symbol: "wheel",
  },
  "mandala-mensal": {
    subtitle: "Presença e intenção para o seu mês.",
    includes: [
      "Perspectivas para amor e relações",
      "Reflexões sobre carreira e vida financeira",
      "Autoconhecimento e intenções para o período",
    ],
    reflection: "Qual intenção pode me acompanhar neste mês?",
    symbol: "moon",
  },
};

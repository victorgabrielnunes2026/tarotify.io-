import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
export const metadata: Metadata = {
  title: "Sobre a Tarotify",
  description:
    "Conheça a essência da Tarotify: Tarot como linguagem simbólica, escuta e autoconhecimento.",
  alternates: { canonical: "/sobre" },
};
export default function About() {
  return (
    <article className="container content-page">
      <span className="eyebrow">A ESSÊNCIA DA TAROTIFY</span>
      <h1>
        Um espaço para
        <br />
        <em>se escutar.</em>
      </h1>
      <p className="lead">
        A Tarotify nasce do encontro entre a linguagem dos arcanos e as
        perguntas que fazem parte da vida.
      </p>
      <div className="prose">
        <h2>Victor, responsável pela Tarotify</h2>
        <p>
          Victor conduz as consultas de Tarot e cartomancia da Tarotify,
          entregues por fotografia e áudio. A proposta é acolher dúvidas e
          explorar possibilidades com respeito à sua liberdade de escolha.
        </p>
        <p>
          Há momentos em que uma nova perspectiva faz diferença. Uma dúvida que
          insiste, uma relação que nos mobiliza, um ciclo que começa. Nossa
          proposta é oferecer um espaço de reflexão para acolher esses momentos
          com presença e sensibilidade.
        </p>
        <h2>Os símbolos como convite</h2>
        <p>
          O Tarot não escreve o seu destino. Seus símbolos podem ajudar a
          reconhecer sentimentos, observar padrões e formular novas perguntas. A
          leitura é um convite ao autoconhecimento; a liberdade de escolher
          continua sendo sua.
        </p>
        <h2>Cada pessoa, um universo</h2>
        <p>
          Acolhimento sem julgamentos, respeito à privacidade e atenção ao
          contexto de cada pessoa orientam a proposta da Tarotify. As consultas
          são entregues somente por áudio e foto. Fale por e-mail ou redes
          sociais para tirar dúvidas.
        </p>
        <h2>Um olhar responsável</h2>
        <p>
          Não prometemos resultados nem certezas sobre o futuro. As consultas
          não substituem acompanhamento médico, psicológico, jurídico ou
          financeiro. Quando uma questão exige apoio especializado, esse é o
          caminho indicado.
        </p>
      </div>
      <div className="detail-actions">
        <Button asChild>
          <Link href="/consultas">Explore nossas leituras</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/contato">Vamos conversar</Link>
        </Button>
      </div>
    </article>
  );
}

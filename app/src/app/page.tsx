import Link from "next/link";
import {
  Heart,
  LockKeyhole,
  Laptop,
  Sparkles,
  Moon,
  Instagram,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroArt } from "@/components/tarot-art";
import { ServiceCatalog } from "@/components/service-catalog";
import { FAQ } from "@/components/faq";
import { Reveal } from "@/components/reveal";
import { getServices } from "@/lib/data";
export const dynamic = "force-dynamic";
export default async function Home() {
  const services = await getServices();
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <div className="eyebrow hero-eyebrow">
              <span /> UM TEMPO PARA OUVIR A SUA INTUIÇÃO
            </div>
            <h1>
              O universo tem
              <br />
              uma mensagem
              <br />
              <em>para você.</em>
            </h1>
            <p>
              Descubra novas perspectivas, compreenda seus caminhos e encontre
              clareza através da sabedoria dos arcanos.
            </p>
            <div className="hero-actions">
              <Button asChild>
                <Link href="/consultas">
                  <Sparkles size={17} /> Encontre sua leitura
                </Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href="#como-funciona">Como funciona</Link>
              </Button>
            </div>
            <div className="hero-note">
              <span className="note-moon">
                <Moon size={16} />
              </span>{" "}
              Somente foto + áudio. Agendamento pela plataforma após confirmação
              do pagamento.
            </div>
          </div>
          <HeroArt />
        </div>
        <div className="hero-bottom container">
          <span>TAROT PARA SENTIR, REFLETIR E TRANSFORMAR</span>
          <span className="scroll-cue">
            EXPLORE SEUS CAMINHOS <span aria-hidden="true">↓</span>
          </span>
        </div>
      </section>
      <div className="values-strip">
        <div className="container">
          {[
            [Heart, "Acolhimento sem julgamentos"],
            [LockKeyhole, "Privacidade e discrição"],
            [Laptop, "Somente áudio + foto"],
            [Sparkles, "Leituras personalizadas"],
          ].map(([Icon, text]) => {
            const I = Icon as typeof Heart;
            return (
              <span key={String(text)}>
                <I size={19} strokeWidth={1.3} />
                {String(text)}
              </span>
            );
          })}
        </div>
      </div>
      <section className="section container" id="consultas">
        <Reveal>
          <div className="section-heading">
            <div>
              <span className="eyebrow">CADA MOMENTO PEDE UM NOVO OLHAR</span>
              <h2>
                Qual caminho você
                <br />
                deseja <em>iluminar?</em>
              </h2>
            </div>
            <p>
              Uma dúvida, uma conexão, um novo ciclo.
              <br />
              Encontre a leitura que conversa com você.
            </p>
          </div>
          <ServiceCatalog compact items={services} />
        </Reveal>
      </section>
      <section className="how-section" id="como-funciona">
        <div className="container">
          <Reveal>
            <div className="center-heading">
              <span className="eyebrow">SIMPLES, PESSOAL E NO SEU TEMPO</span>
              <h2>Seu encontro com os arcanos</h2>
              <p>O primeiro passo é abrir espaço para uma nova perspectiva.</p>
            </div>
            <div className="steps">
              {[
                {
                  icon: Star,
                  title: "Encontre sua leitura",
                  text: "Explore as consultas e escolha a que mais se conecta com o seu momento.",
                },
                {
                  icon: Instagram,
                  title: "Pague e agende na plataforma",
                  text: "Crie seu pedido, pague por Pix e, após a confirmação manual, escolha seu horário aqui na plataforma.",
                },
                {
                  icon: Moon,
                  title: "Acolha novas perspectivas",
                  text: "Receba sua leitura somente por áudio e foto e reserve um tempo para sentir e refletir.",
                },
              ].map((s, i) => (
                <div className="step" key={s.title}>
                  <div className="step-top">
                    <span className="step-icon">
                      <s.icon size={24} strokeWidth={1} />
                    </span>
                    <span className="step-line" />
                  </div>
                  <span className="eyebrow">
                    {["ESCOLHA", "CONEXÃO", "REFLEXÃO"][i]}
                  </span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>
      <section className="about-section">
        <div className="container about-grid">
          <div className="about-emblem" aria-hidden="true">
            <span>☽</span>
            <div className="emblem-orbit" />
            <small>
              ASSIM COMO A LUA,
              <br />
              VOCÊ TAMBÉM TEM FASES.
            </small>
          </div>
          <div>
            <span className="eyebrow">A ESSÊNCIA DA TAROTIFY</span>
            <h2>
              Mais do que respostas,
              <br />
              <em>novas perspectivas.</em>
            </h2>
            <p>
              Acreditamos no Tarot como um espaço de escuta e autoconhecimento.
              Uma linguagem de símbolos que acolhe as perguntas e convida você a
              reconhecer os seus próprios caminhos.
            </p>
            <p>
              Sem certezas absolutas. Com presença, sensibilidade e respeito à
              sua liberdade de escolha.
            </p>
            <Button asChild variant="outline">
              <Link href="/sobre">Conheça a Tarotify</Link>
            </Button>
          </div>
        </div>
      </section>
      <section className="section container faq-section">
        <div>
          <span className="eyebrow">PODE CHEGAR COM SUAS PERGUNTAS</span>
          <h2>
            Um pouco mais
            <br />
            de <em>clareza.</em>
          </h2>
          <p>
            Antes da sua leitura, tire um momento
            <br />
            para esclarecer suas dúvidas.
          </p>
          <Link className="text-link" href="/perguntas-frequentes">
            Ver todas as perguntas
          </Link>
        </div>
        <FAQ limit={5} />
      </section>
      <section className="container">
        <div className="closing-cta">
          <span className="eyebrow">O SEU PRÓXIMO PASSO COMEÇA COM VOCÊ</span>
          <h2>
            Vamos olhar para o seu
            <br />
            momento <em>com mais carinho?</em>
          </h2>
          <p>Fale conosco por e-mail ou redes sociais sobre a sua leitura.</p>
          <Button asChild>
            <Link href="/contato">
              <Instagram size={18} /> Conversar com a Tarotify
            </Link>
          </Button>
          <span className="closing-star" aria-hidden="true">
            ✧
          </span>
        </div>
      </section>
    </>
  );
}

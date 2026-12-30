import Link from "next/link";
import { ReadingGuide } from "@/components/reading-guide";
import { categories } from "@/lib/service-presentation";
export const metadata = { alternates: { canonical: "/" } };
import {
  Heart,
  LockKeyhole,
  Laptop,
  Sparkles,
  Moon,
  Instagram,
  MessageCircle,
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
              Desvende seus caminhos.
              <br />
              <em>Transforme seus ciclos.</em>
            </h1>
            <p>
              Consultas personalizadas de Tarot para compreender suas dúvidas,
              seus relacionamentos e as possibilidades diante de você.
            </p>
            <div className="hero-actions">
              <Button asChild>
                <Link href="/consultas">
                  <Sparkles size={17} /> Conhecer as consultas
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
              Foto e áudio em até 48 horas após a confirmação do pagamento.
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
              Uma dúvida, uma conexão, um novo ciclo. <br />
              Encontre a leitura que conversa com você.
            </p>
          </div>
          <div className="commercial-themes">
            {[...categories.slice(0, 3), "Quebra de ciclos"].map((name) => (
              <div className="info-box" key={name}>
                <h3>{name}</h3>
                <Link href="/consultas">Explorar consultas</Link>
              </div>
            ))}
          </div>
          <ReadingGuide items={services} />
          <h2>Serviços em destaque</h2>
          {services.some(
            (s) => s.featured ?? s.slug === "consulta-completa",
          ) ? (
            <ServiceCatalog
              compact
              items={services.filter(
                (s) => s.featured ?? s.slug === "consulta-completa",
              )}
            />
          ) : (
            <p>
              Nenhuma leitura em destaque no momento.{" "}
              <Link href="/consultas">Veja o catálogo completo.</Link>
            </p>
          )}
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
                  title: "Escolha sua leitura",
                  text: "Explore as consultas e escolha a que mais se conecta com o seu momento.",
                },
                {
                  icon: MessageCircle,
                  title: "Envie suas perguntas",
                  text: "Combine o pagamento pelo WhatsApp após criar seu pedido. Na Pergunta Express, envie até três perguntas direto pelo WhatsApp, sem cadastro.",
                },
                {
                  icon: Moon,
                  title: "Receba sua leitura",
                  text: "Após a confirmação do pagamento, receba a foto e o áudio em até 48 horas na sua conta ou, na Express, em até 24 horas pelo WhatsApp.",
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
            <span className="eyebrow">CONHEÇA O CARTOMANTE VICTOR</span>
            <h2>
              Mais do que respostas,
              <br />
              <em>novas perspectivas.</em>
            </h2>
            <p>
              Victor é o responsável pelos atendimentos da Tarotify. O Tarot é
              apresentado como um espaço de escuta e autoconhecimento. Uma
              linguagem de símbolos que acolhe as perguntas e convida você a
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
            Antes da sua leitura, tire um momento <br />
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

import Link from "next/link";
import { Instagram } from "lucide-react";
import { Logo } from "./header";
import { site } from "@/lib/site";
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div>
            <Logo />
            <p>
              A sabedoria dos arcanos,
              <br />
              conectada a você.
            </p>
          </div>
          <div>
            <h3>Explore</h3>
            <Link href="/consultas">Nossas consultas</Link>
            <Link href="/#como-funciona">Como funciona</Link>
            <Link href="/sobre">Sobre a Tarotify</Link>
          </div>
          <div>
            <h3>Podemos ajudar?</h3>
            <Link href="/perguntas-frequentes">Perguntas frequentes</Link>
            <Link href="/contato">Entre em contato</Link>
            <Link href="/politica-de-privacidade">Privacidade</Link>
          </div>
          <div className="footer-social">
            <h3>E-mail e redes sociais</h3>
            <a href={`mailto:${site.email}`}>{site.email}</a>
            <a href={site.instagram} target="_blank" rel="noopener noreferrer">
              <Instagram size={19} />
              Redes sociais · {site.instagramHandle}
            </a>
            <p>
              Reflexões e novos caminhos
              <br />
              também no Instagram.
            </p>
          </div>
        </div>
        <div className="footer-disclaimer">
          <span>✧</span>
          <p>
            As consultas possuem caráter simbólico, reflexivo e de
            autoconhecimento. Não substituem aconselhamento médico, psicológico,
            jurídico ou financeiro. Suas escolhas continuam sendo suas.
          </p>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} Tarotify. Todos os direitos reservados.
          </span>
          <div>
            <Link href="/termos-de-uso">Termos de uso</Link>
            <Link href="/cancelamento">Cancelamento</Link>
            <span>
              Feito com intenção <span aria-hidden="true">✦</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

import Link from "next/link";
import { PublicContacts } from "./public-contacts";
import { Logo } from "./header";
import { getContacts } from "@/lib/data";
export async function Footer() {
  const contacts = await getContacts();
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
          <PublicContacts initial={contacts} />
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

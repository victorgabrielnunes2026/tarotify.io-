import type { Metadata, Viewport } from "next";
import "@fontsource/cinzel/latin-400.css";
import "@fontsource/cinzel/latin-500.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import { Toaster } from "sonner";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { site } from "@/lib/site";
import "./globals.css";
import "./platform.css";
export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "Tarotify — Desvende seus caminhos. Transforme seus ciclos.",
    template: "%s | Tarotify",
  },
  description:
    "Encontre novas perspectivas com as leituras de Tarot da Tarotify. Conheça nossos serviços, valores e fale por e-mail ou redes sociais.",
  openGraph: {
    locale: "pt_BR",
    type: "website",
    siteName: "Tarotify",
    title: "Tarotify — Desvende seus caminhos. Transforme seus ciclos.",
    description:
      "Leituras de Tarot, novas perspectivas e um encontro com o seu universo.",
  },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#190D2D" };
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>
        <a className="skip-link" href="#conteudo">
          Pular para o conteúdo
        </a>
        <Header />
        <main id="conteudo">{children}</main>
        <Footer />
        <Toaster theme="dark" richColors position="bottom-center" />
      </body>
    </html>
  );
}

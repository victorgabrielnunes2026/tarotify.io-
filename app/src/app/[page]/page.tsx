import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
export const dynamicParams = false;
const pages: Record<
  string,
  { title: string; intro: string; sections: { title: string; text: string }[] }
> = {
  "termos-de-uso": {
    title: "Termos de uso",
    intro: "Informações sobre a proposta e o uso deste site.",
    sections: [
      {
        title: "Sobre este site",
        text: "A Tarotify entrega as leituras por áudio e foto. Na Pergunta Express, a contratação é feita pelo WhatsApp, sem conta, somente por Pix. A entrega ocorre na conversa em até 24 horas após a confirmação manual do pagamento. Nas demais leituras, crie uma conta e um pedido, combine o pagamento pelo WhatsApp oficial e receba a leitura na conta em até 48 horas corridas após a confirmação. Nessas consultas, emergências têm acréscimo de 50% e dependem de autorização prévia de disponibilidade. O envio de comprovante não confirma o pagamento.",
      },
      {
        title: "Natureza das leituras",
        text: "As leituras têm caráter simbólico, reflexivo e de autoconhecimento. Não garantem acontecimentos, resultados ou decisões sobre terceiros e não substituem aconselhamento médico, psicológico, jurídico ou financeiro.",
      },
      {
        title: "Valores e atendimento",
        text: "O preço informado na contratação vale para todo o pedido. Não há atendimento por chamada de vídeo.",
      },
      {
        title: "Uso responsável",
        text: "Utilize o conteúdo como convite à reflexão. Você mantém a responsabilidade e a liberdade sobre suas decisões. Não envie dados pessoais desnecessários ou informações sensíveis para um primeiro contato.",
      },
    ],
  },
  "politica-de-privacidade": {
    title: "Política de privacidade",
    intro: "Como esta versão do site lida com informações.",
    sections: [
      {
        title: "Navegação no catálogo",
        text: "Para executar o atendimento, são tratados nome, e-mail, contato, perguntas, contexto, histórico do pedido, referência do pagamento e arquivos da consulta. Informe apenas dados necessários. Nunca envie dados de cartão, senhas ou códigos de acesso pelo WhatsApp. O sistema não usa ferramentas de análise de audiência.",
      },
      {
        title: "Pergunta Express",
        text: "O site não salva os dados deste formulário. Ao continuar, o link do WhatsApp inclui o nome, o baralho, as perguntas, o contexto que você informar e o valor total. O link pode aparecer no histórico do navegador. A conversa e o comprovante ficam sujeitos às regras de privacidade do WhatsApp.",
      },
      {
        title: "Dados técnicos",
        text: "Supabase fornece autenticação, banco de dados e armazenamento privado. Nos pedidos feitos pela conta, o link do WhatsApp inclui o número do pedido, as leituras e o valor. Suas perguntas e o contexto privado ficam na plataforma. A hospedagem pode processar endereço IP e registros técnicos para funcionamento e segurança. Cookies de sessão são utilizados para manter a autenticação. Acesso a pedidos e arquivos é restrito ao cliente titular e aos administradores autorizados.",
      },
      {
        title: "Contato e links externos",
        text: "Ao acessar o Instagram, você passa a utilizar uma plataforma externa, sujeita às próprias regras e política de privacidade. As mensagens enviadas naquele canal são tratadas na plataforma em que a conversa ocorre.",
      },
      {
        title: "Solicitações de privacidade",
        text: "Solicite acesso, correção ou exclusão pela área do cliente ou pelo e-mail tarotify7@gmail.com. As solicitações são avaliadas considerando a finalidade do atendimento e eventuais obrigações de conservação de registros. A identificação legal do responsável, as bases aplicáveis e os prazos definitivos de retenção devem ser revisados antes da operação comercial.",
      },
    ],
  },
  cancelamento: {
    title: "Cancelamento e reembolso",
    intro: "Converse sobre as condições antes de contratar.",
    sections: [
      {
        title: "Pagamento da leitura",
        text: "Na Pergunta Express, solicite a chave Pix e anexe o comprovante pelo WhatsApp. Para os outros serviços, use o botão do WhatsApp após criar o pedido. A Tarotify confirma o recebimento após conferir o crédito no banco. Abrir a conversa ou enviar um comprovante não confirma o pagamento. O cancelamento do pedido não executa um reembolso automático.",
      },
      {
        title: "Como solicitar atendimento",
        text: "Na Pergunta Express, fale conosco na mesma conversa do WhatsApp. Para os demais pedidos, envie o número do pedido para tarotify7@gmail.com, fale pelas redes sociais ou registre uma solicitação na área do cliente.",
      },
      {
        title: "Condições a definir",
        text: "Este modelo não estabelece multas, prazos de arrependimento ou restrições de reembolso. A política final deverá ser revisada para refletir o serviço efetivamente oferecido e os direitos aplicáveis ao consumidor.",
      },
    ],
  },
};
export function generateStaticParams() {
  return Object.keys(pages).map((page) => ({ page }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ page: string }>;
}): Promise<Metadata> {
  const { page } = await params;
  return {
    title: pages[page]?.title || "Página não encontrada",
    robots: { index: false, follow: true },
  };
}
export default async function Institutional({
  params,
}: {
  params: Promise<{ page: string }>;
}) {
  const { page } = await params;
  const content = pages[page];
  if (!content) notFound();
  return (
    <article className="container content-page">
      <span className="eyebrow">INFORMAÇÕES INSTITUCIONAIS</span>
      <h1>{content.title}</h1>
      <p className="lead">{content.intro}</p>
      <aside className="info-box">
        <strong>Modelo sujeito à revisão.</strong> Este texto é uma base
        editorial e precisa de revisão antes da publicação comercial.
      </aside>
      <div className="prose">
        {content.sections.map((s) => (
          <section key={s.title}>
            <h2>{s.title}</h2>
            <p>{s.text}</p>
          </section>
        ))}
        <p>
          Para conversar com a Tarotify, consulte nossa{" "}
          <Link href="/contato">página de contato</Link>.
        </p>
      </div>
    </article>
  );
}

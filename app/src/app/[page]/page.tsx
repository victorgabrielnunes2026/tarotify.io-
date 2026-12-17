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
        text: "A Tarotify oferece consultas entregues somente por áudio e foto. A contratação exige uma conta, criação do pedido e pagamento pelo Checkout Pro do Mercado Pago. O horário solicitado na compra está sujeito à disponibilidade. A reserva depende do pagamento verificado pelo provedor e da confirmação pela Tarotify. Se necessário, o cliente pode solicitar outro horário pelo pedido sem novo pagamento. Emergências têm acréscimo de 50% e dependem de autorização prévia de disponibilidade. O envio de comprovante não confirma o pagamento.",
      },
      {
        title: "Natureza das leituras",
        text: "As leituras têm caráter simbólico, reflexivo e de autoconhecimento. Não garantem acontecimentos, resultados ou decisões sobre terceiros e não substituem aconselhamento médico, psicológico, jurídico ou financeiro.",
      },
      {
        title: "Valores e atendimento",
        text: "O pedido preserva o preço e a duração do serviço no momento da contratação. A duração corresponde ao tempo reservado para produzir a leitura por áudio e foto. Horários, intervalos e regras de reagendamento dependem da disponibilidade cadastrada. Não há atendimento por chamada de vídeo.",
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
        text: "Para executar o atendimento, são tratados nome, e-mail, contato, perguntas, contexto, histórico do pedido, referência do pagamento, agendamento e arquivos da consulta. Informe apenas dados necessários. Os dados de cartão são informados diretamente ao Mercado Pago; a Tarotify não os recebe nem armazena. O sistema não usa ferramentas de análise de audiência.",
      },
      {
        title: "Dados técnicos",
        text: "Supabase fornece autenticação, banco de dados e armazenamento privado. Mercado Pago processa o pagamento e recebe identificador do pedido, serviço e valor; as perguntas e o contexto privado da leitura não são enviados ao provedor de pagamento. A hospedagem pode processar endereço IP e registros técnicos para funcionamento e segurança. Cookies de sessão são utilizados para manter a autenticação. Acesso a pedidos e arquivos é restrito ao cliente titular e aos administradores autorizados.",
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
        text: "O pagamento é realizado no Checkout Pro do Mercado Pago, com Pix, cartão de crédito à vista ou cartão de débito, conforme a disponibilidade para a compra. A confirmação é verificada pela plataforma. Devoluções são realizadas pela administração no Mercado Pago e conciliadas no pedido. Cancelar o pedido no sistema libera o horário, mas não executa um reembolso. Pedidos antigos por Pix direto mantêm a conferência manual.",
      },
      {
        title: "Como solicitar atendimento",
        text: "Para solicitar cancelamento ou reagendamento, envie o número do pedido para tarotify7@gmail.com, fale pelas redes sociais ou registre uma solicitação na área do cliente. Os reagendamentos dependem dos limites administrativos e dos horários disponíveis.",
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

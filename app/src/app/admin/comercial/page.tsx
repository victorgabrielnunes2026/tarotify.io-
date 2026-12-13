import { admin } from "@/lib/supabase/server";
import { ManageForm } from "@/components/ui/manage-form";
import { serviceCategory } from "@/lib/service-presentation";
import type { Service } from "@/lib/types";
export default async function Commercial() {
  const { client } = await admin();
  const [services, settings] = await Promise.all([
    client.from("services").select("*").order("created_at"),
    client.from("site_settings").select("*").single(),
  ]);
  if (services.error || settings.error)
    throw new Error("Configuração indisponível. Confira a migration 006.");
  return (
    <>
      <h1>Catálogo e redes sociais</h1>
      <p>
        Preços e durações continuam em Serviços. Estes campos alteram a
        apresentação pública, sem modificar pedidos anteriores.
      </p>
      <ManageForm
        title="Contatos públicos"
        op="contacts"
        fields={[
          {
            name: "p_email",
            label: "E-mail de contato",
            value: settings.data.contact_email,
            required: true,
            max: 254,
          },
          {
            name: "p_instagram",
            label: "Instagram — URL completa ou vazio",
            value: settings.data.instagram_url,
            max: 250,
          },
          {
            name: "p_tiktok",
            label: "TikTok — URL completa ou vazio",
            value: settings.data.tiktok_url,
            max: 250,
          },
          {
            name: "p_whatsapp",
            label: "WhatsApp real — DDI e DDD, somente números; vazio oculta",
            value: settings.data.whatsapp,
            max: 15,
          },
        ]}
      />
      {(services.data as Service[]).map((s) => (
        <details className="admin-disclosure" key={s.id}>
          <summary>{s.name}</summary>
          <ManageForm
            title="Apresentação da consulta"
            op="presentation"
            fixed={{ p_id: s.id }}
            fields={[
              {
                name: "p_category",
                label: "Categoria editável",
                value: serviceCategory(s),
                required: true,
                max: 80,
              },
              {
                name: "p_order",
                label: "Ordem no catálogo — menor primeiro",
                type: "number",
                value: s.display_order ?? 0,
                min: 0,
                max: 10000,
                required: true,
              },
              {
                name: "p_featured",
                label:
                  s.slug === "a-chave-dos-caminhos"
                    ? "Destacar A Chave dos Caminhos como tiragem exclusiva"
                    : "Destacar na página inicial",
                type: "checkbox",
                value: s.featured ?? s.slug === "consulta-completa",
              },
              {
                name: "p_image",
                label:
                  "Imagem existente no site — /imagens/arquivo.png; vazio usa símbolo",
                value: s.image_path || "",
                max: 300,
              },
              {
                name: "p_instructions",
                label: "Orientações públicas específicas da consulta",
                type: "textarea",
                value: s.consultation_instructions || "",
                max: 2000,
              },
            ]}
          />
        </details>
      ))}
      <section className="platform-form">
        <h2>Links de campanha</h2>
        <p>
          Você pode copiar estes endereços para as redes sociais. Não há
          rastreador ou relatório de atribuição ativo; parâmetros UTM sozinhos
          não medem conversões.
        </p>
        {[
          ["Instagram bio", "instagram", "bio"],
          ["Instagram Stories", "instagram", "stories"],
          ["TikTok bio", "tiktok", "bio"],
          ["TikTok vídeos", "tiktok", "videos"],
        ].map(([label, source, medium]) => (
          <p key={label}>
            <strong>{label}</strong>
            <br />
            <code className="break-word">{`https://tarotify.site/consultas?utm_source=${source}&utm_medium=${medium}&utm_campaign=consultas`}</code>
          </p>
        ))}
        <p>
          Avaliações, descontos e fidelidade aguardam implementação após a
          homologação do fluxo principal e a compatibilidade dos valores Pix.
        </p>
      </section>
    </>
  );
}

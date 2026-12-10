# Tarotify

O sistema completo está em **app/**: Next.js, Supabase, Pix com aprovação manual, agenda e administração. Consultas exclusivamente por áudio e foto; contato por tarotify7@gmail.com ou redes sociais (@tarotify__). Sem carta do dia.

Leia [configuração e publicação](app/docs/CONFIGURACAO.md) e [validação](app/docs/VALIDACAO.md).

## Publicar o sistema

Importe este repositório numa hospedagem Next.js/Node com **Root Directory: app**. Configure o Supabase e as variáveis de app/.env.example. Execute migrations e seed conforme o guia; cadastre administrador, Pix reais e disponibilidade. Não use service_role no frontend. Teste em homologação antes de direcionar tarotify.site ao provedor.

## Páginas HTML

Os 16 arquivos HTML da raiz e da pasta consultas preservam a vitrine estática, atualizada com e-mail, redes sociais e áudio/foto. São independentes da aplicação e podem ser abertos por index.html. **GitHub Pages executa apenas essa vitrine**, não o sistema de contratação. O CNAME original tarotify.site foi preservado. Não remova a hospedagem antiga antes de confirmar o novo domínio/HTTPS.

Esta branch entrega código/configuração; não aplica migrations remotas, não altera DNS e não fornece dados bancários fictícios.

## Cloudflare Workers

Veja [app/docs/CLOUDFLARE.md](app/docs/CLOUDFLARE.md) para preparar e testar a publicação.

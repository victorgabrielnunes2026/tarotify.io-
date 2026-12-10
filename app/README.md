# Tarotify — plataforma de consultas

Sistema Next.js + Supabase para catálogo, contratação, Pix com aprovação manual, agendamento e administração. Consultas somente por áudio e foto. Contato por tarotify7@gmail.com ou redes sociais (@tarotify__). Identidade roxa, preta e dourada preservada.

Leia o [guia completo de configuração e publicação](docs/CONFIGURACAO.md) e o [relatório de validação](docs/VALIDACAO.md).

```sh
npm ci
npm run dev
```

Sem Supabase e códigos Pix reais, o catálogo funciona e a contratação permanece bloqueada. Copie `.env.example` para `.env.local` e siga o guia para habilitar o sistema. Nunca use service_role no frontend.

Inclui código-fonte, migrations SQL, RLS, armazenamento privado, testes e configuração de ambiente. No repositório completo, a aplicação está em `app/`; as páginas HTML da raiz são uma vitrine estática independente. Para publicar o sistema, use hospedagem Next.js/Node e preserve o domínio tarotify.site conforme o guia.

## Cloudflare Workers

Veja [o guia de publicação Cloudflare](docs/CLOUDFLARE.md). Configuração candidata, dependências do adaptador e execução ainda não validadas.

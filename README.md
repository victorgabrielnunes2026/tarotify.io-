> **Atualização Checkout Pro — 13/12/2026:** novos pagamentos usarão o Mercado Pago, com liberação da agenda após confirmação verificada. A aplicação e os segredos estão configurados. As vendas permanecem fechadas durante a homologação. [Guia de ativação](app/docs/MERCADO-PAGO.md) · [Estado da publicação](app/docs/PUBLICACAO-2026-12-13.md). As instruções Pix Nubank abaixo são históricas.

# Tarotify

Serviços de Tarot com entrega exclusiva de foto e áudio. O cliente agenda na plataforma depois que o servidor verifica a aprovação do Mercado Pago. [Site oficial](https://tarotify.site).

## Aplicação completa

O sistema Next.js + Supabase está em **app/** e é publicado na **Cloudflare Workers** com OpenNext. Preserve Root Directory `app`. Não use GitHub Pages para executar login, APIs, painel ou agendamento.

- [Instalação, migrations e operação](app/docs/CONFIGURACAO.md)
- [Cloudflare, GitHub Desktop e Hostinger](app/docs/CLOUDFLARE.md)
- [Funcionalidades e arquivos principais](app/docs/ALTERACOES.md)
- [Resultados dos testes e homologação pendente](app/docs/VALIDACAO.md)

```sh
cd app
npm ci
npm run dev
```

Configure ambiente e Supabase antes de contratar consultas. O frontend não usa service_role. Migrations novas são incrementais; não apague nem recrie o banco existente. Emergência custa +50% e depende de autorização prévia de disponibilidade. As sete novas tiragens têm duração inicial de 30 minutos, editável no painel.

## Histórico da publicação

A versão 4a9a2b8 entrou em produção em 13/12/2026 com as migrations 006 e 007. A atualização seguinte introduz o Checkout Pro com a migration 008. Veja o [registro de publicação](app/docs/PUBLICACAO-2026-12-13.md) antes de atualizar.

Os HTMLs da raiz são uma vitrine estática legada, também atualizada. Abra index.html para visualizar o catálogo. Login, Pix, arquivos privados e agenda dependem da aplicação em app/, não desses arquivos HTML. O CNAME histórico não configura o Worker.

Contato: tarotify7@gmail.com e [redes sociais](https://www.instagram.com/tarotify__/).

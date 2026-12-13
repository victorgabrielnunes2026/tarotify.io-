# Tarotify

Plataforma de consultas de Tarot, somente foto + áudio, com Pix Nubank aprovado manualmente e agendamento pela plataforma. Site oficial: https://tarotify.site.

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

## Revisão de 12/12/2026

As novas alterações estão na branch local `feat/homologacao-comercial-tarotify`, sem push/deploy. [Relatório e pendências](app/docs/RELATORIO-ENTREGA.md). A publicação anterior descrita abaixo não inclui esta revisão.

## Histórico da publicação

A atualização autorizada está na branch main, com migrations 003/004/005 aplicadas no Supabase existente. Publicação e conexão de tarotify.site concluídas em 11/12/2026. Consulte app/docs/ESTADO-PUBLICACAO.txt para pendências operacionais.

Os HTMLs da raiz são uma vitrine estática legada, também atualizada. Abra index.html para visualizar o catálogo. Login, Pix, arquivos privados e agenda dependem da aplicação em app/, não desses arquivos HTML. O CNAME histórico não configura o Worker.

Contato: tarotify7@gmail.com e [redes sociais](https://www.instagram.com/tarotify__/).

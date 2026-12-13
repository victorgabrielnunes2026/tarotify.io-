# Tarotify — consultas, Pix e agenda

Aplicação Next.js + Supabase, adaptada para **Cloudflare Workers com OpenNext**. Preserve o diretório `app/` no repositório e o domínio `tarotify.site`. Atendimento exclusivamente por **foto + áudio**, com agendamento na plataforma após confirmação verificada do Mercado Pago. Emergências custam **50% a mais** e exigem autorização prévia de disponibilidade.

Atualização de 13/12/2026: Checkout Pro preparado, desativado até configurar a aplicação e os segredos. [Estado da publicação](docs/PUBLICACAO-2026-12-13.md) · [Ativar Mercado Pago](docs/MERCADO-PAGO.md).

## Comece aqui

- [Atualização do sistema existente e operação](docs/CONFIGURACAO.md): migrations, administrador, Pix, agenda e clientes.
- [Cloudflare, GitHub Desktop e domínio Hostinger](docs/CLOUDFLARE.md): comandos, variáveis, publicação e limites gratuitos.
- [Resultados e limites dos testes](docs/VALIDACAO.md).
- [Funcionalidades e arquivos alterados](docs/ALTERACOES.md).

```sh
cd app
npm ci
# PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Se abriu o pacote contendo apenas a aplicação, já está na pasta de `package.json` e não precisa de `cd app`. Configure as variáveis conforme `.env.example`. Sem Supabase, a vitrine abre, mas não há contratação. Nunca cadastre Pix fictício em produção.

```sh
npm run cf:build
npm run check:cloudflare
npm run test:cloudflare
```

O sistema inclui autenticação, pedidos, Checkout Pro, revisão manual apenas de Pix anteriores, agenda transacional, painel, notificações internas, relatórios CSV, reembolsos registrados e entrega privada. O Mercado Pago cobra taxas por transação; nenhum plano pago foi contratado. Os arquivos HTML da raiz são uma vitrine legada: o sistema completo está em `app/` e não funciona no GitHub Pages.

Antes de publicar a atualização do Checkout Pro, confira a migration 008 e a configuração da Cloudflare. A conciliação exige SUPABASE_SECRET_KEY exclusivamente no servidor.

Contatos: tarotify7@gmail.com e [redes sociais](https://www.instagram.com/tarotify__/).

- [Manual administrativo](docs/MANUAL-ADMINISTRADOR.md)
- [Segurança](docs/SEGURANCA.md)
- [SMTP e fila opcional](docs/EMAILS.md)
- [Roteiro de homologação](docs/GUIA-DE-HOMOLOGACAO.md)
- [Checklist de lançamento](docs/CHECKLIST-LANCAMENTO.md)
- [Backup e rollback](docs/BACKUP-E-RESTAURACAO.md)

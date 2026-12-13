# Tarotify — consultas, Pix e agenda

Aplicação Next.js + Supabase, adaptada para **Cloudflare Workers com OpenNext**. Preserve o diretório `app/` no repositório e o domínio `tarotify.site`. Atendimento exclusivamente por **foto + áudio**, com agendamento na plataforma após aprovação manual do Pix Nubank. Emergências custam **50% a mais** e exigem autorização prévia de disponibilidade.

Revisão local de 12/12/2026: **não publicada**. Base hospedada: bea49b2, com migrations 001–005 já aplicadas. Novas migrations: somente 006/007, após autorização. [Relatório desta revisão](docs/RELATORIO-ENTREGA.md).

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

O sistema inclui autenticação, pedidos, comprovantes privados, revisão manual, agenda transacional, painel, notificações internas, relatórios CSV, reembolsos registrados e entrega privada. Nenhuma API bancária paga é necessária. Os arquivos HTML da raiz são uma vitrine legada: o sistema completo está em `app/` e não funciona no GitHub Pages.

**Não faça merge/publicação antes de aplicar e homologar as migrations novas.** Esta entrega não executa deploy, migração remota ou alteração de DNS. Nenhuma chave `service_role` é utilizada. Contatos: tarotify7@gmail.com e [redes sociais](https://www.instagram.com/tarotify__/).

- [Manual administrativo](docs/MANUAL-ADMINISTRADOR.md)
- [Segurança](docs/SEGURANCA.md)
- [SMTP e fila opcional](docs/EMAILS.md)
- [Roteiro de homologação](docs/GUIA-DE-HOMOLOGACAO.md)
- [Checklist de lançamento](docs/CHECKLIST-LANCAMENTO.md)
- [Backup e rollback](docs/BACKUP-E-RESTAURACAO.md)

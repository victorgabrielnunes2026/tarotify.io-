# Validação da entrega — 10/12/2026

## Resultados executados localmente

| Verificação | Resultado |
|---|---|
| TypeScript | Sem erros |
| ESLint | Sem erros |
| Vitest | 20 testes aprovados |
| PostgreSQL real isolado | 65 verificações aprovadas |
| Playwright no workerd local, desktop e mobile | 24 testes aprovados |
| Playwright de componentes, desktop e mobile | 12 testes aprovados |
| Next.js + OpenNext para Cloudflare | Build concluído |
| Wrangler deploy --dry-run | Bundle validado sem publicar |
| npm audit | Zero vulnerabilidades encontradas |

O build apresentou avisos esperados: suporte limitado de OpenNext no Windows e depreciação de `middleware.ts` no Next. O middleware foi mantido para evitar a dependência do Node proxy experimental do adapter. Recomenda-se Linux/WSL ou Cloudflare Builds para a publicação.

## O que foi verificado

PostgreSQL: migração de um pedido anterior sem perda de preço/status; catálogo de 14 serviços; RLS em todas as tabelas; bloqueio de autopromoção administrativa; escrita indevida de preço/status; Pix adulterado e valor de emergência incorreto; preço +50% calculado no banco; autorização de emergência de uso único; Pix desativado; comprovante registrado sem aprovação; arquivos isolados por conta; rejeição e notificação privada; leitura de notificações; perfil do titular; notas somente administrativas; link após pagamento; link roubado, reutilizado, revogado e expirado; agenda sem pagamento bloqueada; duração, intervalo, limite diário, bloqueios, disponibilidade excepcional; duas reservas simultâneas com um vencedor; remarcação atômica; reserva manual paga; exigência de foto e áudio; entrega privada; cancelamento; reembolso parcial/integral e teto de valor; métricas protegidas; histórico com administrador responsável. As duas migrations anteriores não foram reescritas.

Vitest: preços e IDs do catálogo, emergência, entrada sem preço/status do cliente, origens confiáveis, cabeçalhos/tamanho dos arquivos, CSV contra fórmulas e rotas de cadastro/login/logout. **O provedor Supabase Auth foi simulado nesses testes de rotas.** Foram testados callback correto, erro de login sem vazamento, falha de logout e rejeição de origem externa.

Playwright workerd: páginas públicas, catálogo, filtros, navegação mobile, links, contatos, HTML redirects, cabeçalhos privados, imagem estática e bloqueio de APIs/arquivos sem autenticação ou com origem externa. Executado contra o Worker compilado localmente, não contra o site de produção.

Playwright de componentes: agenda em quatro modos, filtros e informações; formulário de contratação com +50%; QR em canvas; upload prepare/finish; conflito de horário com atualização e confirmação; cadastro/login; aprovação com confirmação explícita e rejeição com motivo. Desktop e mobile sem transbordamento horizontal. Esses componentes reais são montados em um ambiente Vite isolado, com **APIs simuladas**, usando somente dados sintéticos sob `tests/`. Não constitui teste completo do Supabase hospedado.

## Executar novamente

Na pasta `app/`:

```sh
npm ci
npm run lint
npm run typecheck
npm run test
npm run test:integration
npx playwright install chromium
npm run test:components
npm run cf:build
npm run check:cloudflare
npm run test:cloudflare
npm audit
```

Se o typecheck indicar falta de tipos gerados de rotas após clone limpo, execute o build primeiro. Integração usa PostgreSQL embarcado em diretório isolado `../../work/postgres-*`, porta 55439; configure `TEST_DATABASE_DIR`/`TEST_DATABASE_PORT` quando necessário. O processo é encerrado ao final. O teste reproduz papéis e estruturas essenciais de Auth/Storage, não seus serviços hospedados. Nunca use banco ou credenciais reais nesses testes.

## Ainda precisa ser homologado na conta real

1. Aplicação incremental no Supabase de homologação, conferindo políticas, relacionamentos PostgREST e buckets privados.
2. Cadastro, confirmação de e-mail, recuperação de senha, login/logout com SMTP, cookies e domínio reais.
3. Cada Pix original: ler QR/imagem e Copia e Cola no banco e conferir favorecido, valor normal e emergência. Nenhuma transferência fictícia deve ser usada em produção.
4. Upload assinado real de comprovante e de foto/áudio; limites, expiração e acesso de dois clientes diferentes.
5. Fluxo controlado autorizado de pagamento manual, rejeição/aprovação, liberação na conta, reserva simultânea, remarcação, cancelamento e registro de devolução já realizada no banco.
6. Painel, joins do PostgREST, filtros, valores financeiros, CSV e notificações em um Supabase hospedado. Os testes locais não exercitam o gateway PostgREST real.
7. CPU, memória, requisições e armazenamento sob carga real na Cloudflare/Supabase. O dry-run não comprova enquadramento no limite de 10 ms de CPU do Free.
8. Revisar identificação legal, retenção e atendimento a solicitações de privacidade. Nenhum teste comprova conformidade jurídica integral.

**Não houve migração remota, envio real de e-mail, teste bancário, deploy de produção ou alteração de DNS nesta entrega.** A publicação depende de homologação e autorização do responsável.

## Vitrine HTML e DOCX

A vitrine independente contém 23 páginas, com 719 referências locais verificadas e 35 verificações de navegação/layout em desktop e mobile. O DOCX foi criado como documento Word nativo e inspecionado página por página em renderização local via docx-preview, com sete páginas explícitas. A exportação pelo Microsoft Word local não concluiu; a visualização alternativa não comprova paginação idêntica em todas as versões do Word. O conteúdo e as estruturas nativas do arquivo foram conferidos.

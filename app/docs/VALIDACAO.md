> Atualização de 13/12/2026: para novos pagamentos, siga [MERCADO-PAGO.md](MERCADO-PAGO.md). As referências a Pix direto/conferência manual abaixo são do fluxo anterior. A conciliação Checkout Pro usa uma chave Supabase privada **somente no servidor**, nunca no frontend. Consulte o [estado da publicação](PUBLICACAO-2026-12-13.md); registros de testes anteriores são históricos.

# Validação da entrega — 13/12/2026

## Checkout Pro

Em 14/12/2026, a integração passou a exercitar Pix, crédito e débito com respostas simuladas e um PostgreSQL temporário. A emissão de link continua bloqueada durante autorização ou processamento. A devolução e a contestação cancelaram as reservas nos testes. O teste do navegador verifica a lista de meios de pagamento, o envio exclusivo do identificador do pedido, a mensagem de indisponibilidade e as instruções de e-mail em celular e computador.

Foram aprovados 147 verificações de integração, 40 testes unitários, 30 no Worker local e 16 de componentes. Build OpenNext, simulação do Wrangler, verificação de tipos e lint concluídos. Consulte [publicação e limites da validação](PUBLICACAO-2026-12-13.md).

Para reproduzir a integração, execute `npm ci` e `npm run test:integration` no diretório `app`. O teste usa PostgreSQL temporário e intercepta as requisições de rede do checkout e do webhook. Nenhuma credencial de produção é necessária. Confira os detalhes em `tests/integration/checkout-webhook.mjs`.

## Resultados anteriores ao Checkout Pro

| Verificação | Resultado |
|---|---|
| TypeScript | Sem erros |
| ESLint | Sem erros |
| Vitest | 35 testes aprovados |
| PostgreSQL real isolado | 90 verificações aprovadas |
| Playwright no workerd local, desktop e mobile | 30 testes aprovados |
| Playwright de componentes, desktop e mobile | 12 testes aprovados |
| Next.js + OpenNext para Cloudflare | Build concluído |
| Wrangler deploy --dry-run | Bundle validado sem publicar |
| npm audit | Zero vulnerabilidades encontradas |

O build apresentou avisos esperados: suporte limitado de OpenNext no Windows e depreciação de `middleware.ts` no Next. O middleware foi mantido para evitar a dependência do Node proxy experimental do adapter. Recomenda-se Linux/WSL ou Cloudflare Builds para a publicação.

## O que foi verificado

PostgreSQL: migração de um pedido anterior sem perda de preço/status; catálogo de 14 serviços; RLS em todas as tabelas; bloqueio de autopromoção administrativa; escrita indevida de preço/status; Pix adulterado e valor de emergência incorreto; preço +50% calculado no banco; autorização de emergência de uso único; Pix desativado; comprovante registrado sem aprovação; arquivos isolados por conta; rejeição e notificação privada; leitura de notificações; perfil do titular; notas somente administrativas; link após pagamento; link roubado, reutilizado, revogado e expirado; agenda sem pagamento bloqueada; duração, intervalo, limite diário, bloqueios, disponibilidade excepcional; duas reservas simultâneas com um vencedor; remarcação atômica; reserva manual paga; exigência de foto e áudio; entrega privada; cancelamento; reembolso parcial/integral e teto de valor; métricas protegidas; histórico com administrador responsável. Migrations 001–005 e seed não foram reescritos. Novos testes verificam nulos/moeda ausente no Pix, admin não confirmado, contatos, sincronização de e-mail, filas concorrentes, resultado incerto, lembretes obsoletos, destinatário não confirmado, setter antigo revogado, payload alterado, filtro financeiro e união de faixas com bloqueio.

Vitest: preços e IDs do catálogo, emergência, entrada sem preço/status do cliente, origens confiáveis, cabeçalhos/tamanho dos arquivos, CSV contra fórmulas e rotas de cadastro/login/logout. **O provedor Supabase Auth foi simulado nesses testes de rotas.** Foram testados callback de confirmação/recuperação, redirect externo negado, código expirado, troca de senha sem sessão, erro de login sem vazamento, falha de logout e rejeição de origem externa. Também há testes de JSON limitado, PNG QR correspondente/divergente/dimensões excessivas e adapter de e-mail com aceite/rejeição/timeout/idempotency-key. Nenhum teste simulado comprova envio real de e-mail.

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

1. Aplicação apenas de 006/007 sobre a base 001–005 no Supabase de homologação, conferindo políticas, relacionamentos PostgREST e buckets privados.
2. Cadastro, confirmação de e-mail, recuperação de senha, login/logout com SMTP, cookies e domínio reais.
3. Cada Pix original: ler QR/imagem e Copia e Cola no banco e conferir favorecido, valor normal e emergência. Nenhuma transferência fictícia deve ser usada em produção.
4. Upload assinado real de comprovante e de foto/áudio; limites, expiração e acesso de dois clientes diferentes.
5. Fluxo controlado autorizado de pagamento manual, rejeição/aprovação, liberação na conta, reserva simultânea, remarcação, cancelamento e registro de devolução já realizada no banco.
6. Painel, joins do PostgREST, filtros, valores financeiros, CSV e notificações em um Supabase hospedado. Os testes locais não exercitam o gateway PostgREST real.
7. CPU, memória, requisições e armazenamento sob carga real na Cloudflare/Supabase. O dry-run não comprova enquadramento no limite de 10 ms de CPU do Free.
8. Revisar identificação legal, retenção e atendimento a solicitações de privacidade. Nenhum teste comprova conformidade jurídica integral.

**Não houve migração remota, envio real de e-mail, teste bancário, deploy de produção ou alteração de DNS nesta entrega.** A publicação depende de homologação e autorização do responsável.

## Histórico anterior: vitrine HTML e DOCX

A vitrine independente contém 23 páginas, com 719 referências locais verificadas e 35 verificações de navegação/layout em desktop e mobile. O DOCX foi criado como documento Word nativo e inspecionado página por página em renderização local via docx-preview, com sete páginas explícitas. A exportação pelo Microsoft Word local não concluiu; a visualização alternativa não comprova paginação idêntica em todas as versões do Word. O conteúdo e as estruturas nativas do arquivo foram conferidos.

## Evidência adicional desta revisão

Workerd também verificou nova recomendação/categorias, teclado, novos caminhos administrativos, endpoint de contatos limitado a quatro campos públicos e POST recusado. A captura da home foi inspecionada em desktop e mobile. Testes visuais não equivalem a auditoria WCAG integral. Não há teste de carga hospedado nem validação bancária.

Durante a revisão, corrigiu-se sintaxe da nova RPC SQL e uma regressão temporária de status 404 causada por tornar todo o layout dinâmico. O layout estático foi preservado; contatos do rodapé atualizam por um endpoint exclusivamente público. Os testes mantêm a exigência de HTTP 404 e foram aprovados. Expectativas da home foram atualizadas ao novo título e seção de destaques solicitados; catálogo continua sendo verificado com 14 serviços.

O dry-run final mede aproximadamente 7,3 MiB de bundle bruto e 1,55 MiB gzip; não comprova CPU no plano Free. Avisos de Windows e middleware permanecem documentados. Uma tentativa de dry-run iniciou antes do fim do build e falhou por arquivo temporariamente ausente; a execução sequencial posterior passou.

Produção anterior (11/12): HTTPS/domínio, catálogo e bloqueios anônimos verificados. Isso está no histórico ESTADO-PUBLICACAO.txt e não inclui as novas funcionalidades. Migrations 006/007, fluxo autenticado completo, SMTP, Storage e Pix real continuam sem homologação hospedada nesta revisão.

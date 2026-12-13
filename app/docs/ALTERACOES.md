# Checkout Pro

A revisão 4a9a2b8 está publicada. A etapa seguinte introduz a migration 008, cobrança por pedido, verificação no servidor e tratamento de devoluções. Veja [estado atualizado e testes](PUBLICACAO-2026-12-13.md), [ativação](MERCADO-PAGO.md) e [arquivos modificados](../../ARQUIVOS-ALTERADOS.txt).

## Registro anterior à publicação

# Revisão comercial — 13/12/2026

Base bea49b2, branch local feat/homologacao-comercial-tarotify. Sem push/deploy ou SQL remoto. O relatório RELATORIO-ENTREGA.md distingue entrega, configuração e homologação.

## Novas funcionalidades e correções

- Home com posicionamento solicitado, quatro temas, destaque configurável e apresentação de Victor sem credenciais inventadas; logo e identidade preservadas.
- Categorias editáveis, ordem, imagem por asset existente, instruções, filtros e recomendação de serviços ativos.
- Contatos editáveis por painel; TikTok/WhatsApp opcionais. Rodapé atualiza somente contatos públicos, inclusive em páginas estáticas.
- Diagnóstico, central de pendências, ocupação/capacidade e receita filtrada por serviço, clientes pagantes/recorrentes.
- Linha do tempo derivada dos estados reais e reprodução de áudio privado.
- Validação de QR contra payload/valor, leitura limitada de JSON, admin confirmado, sincronização de e-mail e noindex de áreas privadas.
- Templates Auth e fila opcional de dez eventos com claim transacional, tratamento de falha/incerteza e lembretes obsoletos suprimidos. Desativada por padrão, sem cron.
- Migrations 006 e 007; preservadas 001–005, seed, place_order_v2, preços históricos, Worker e domínio.
- Manuais, segurança, backup/rollback, checklist e roteiro de 30 cenários. Testes ampliados para 35 unitários, 90 verificações PostgreSQL e 30 Playwright workerd; 12 testes de componentes preservados.

## Limites deliberados

Sem fotografia de Victor fornecida, avaliações inventadas, vídeo ou carta do dia. Avaliações pós-homologação; cupons/fidelidade/indicação aguardam compatibilidade Pix; analytics aguardam configuração/base aplicável. Nenhum desses módulos é apresentado como pronto para ativar. Imagem de catálogo aceita asset existente; novo asset requer publicação. E-mails exigem SMTP/adapter externos, não configurados. A lista exata de arquivos está na raiz em ARQUIVOS-ALTERADOS.txt.

---

## Histórico da entrega anterior (10/12/2026)

O conteúdo abaixo descreve a evolução anterior, publicada em 11/12; não é instrução para reaplicar migrations antigas.

# Alterações implementadas

## Negócio e experiência

- 14 serviços, incluindo as sete tiragens fornecidas; durações novas de 30 minutos como configuração inicial editável.
- Atendimento somente foto + áudio e agendamento pela plataforma após aprovação.
- Emergência +50% calculada no banco, com autorização administrativa prévia por cliente/serviço e Pix separado.
- Contato por e-mail e redes sociais, sem carta do dia ou atendimento por vídeo.

## Pagamentos e cliente

- Configuração global e por serviço do Pix, instruções e imagens QR privadas.
- Comprovantes privados, revisão manual com motivo, responsável, data e histórico.
- Acesso à agenda diretamente no pedido pago, com token de uso único vinculado ao titular.
- Perfil editável, pedidos paginados, próximas consultas, notificações internas, solicitações de suporte/privacidade e entrega privada.
- Registro de reembolsos parciais e integrais já realizados no banco; nenhum envio automático de dinheiro.

## Administração

- Menu com visão geral, agenda, pedidos, pagamentos, clientes, serviços, Pix, disponibilidade, financeiro, relatórios, configurações, suporte/privacidade e auditoria.
- Agenda diária, semanal, mensal e lista, filtros e observações privadas; criação manual para pedidos pagos.
- Limite diário, horários semanais, intervalos, bloqueios e disponibilidade excepcional.
- Receita por período, hoje/mês/ano, devoluções, ticket médio, gráficos e próximos atendimentos.
- CSV autenticado em lotes, com pedidos, pagamentos, agendamentos e devoluções.

## Infraestrutura e segurança

- OpenNext/Wrangler e aliases cf:* preservados, dependências fixadas, `.dev.vars.example`, configuração de build/runtime e guia Cloudflare/GitHub Desktop/Hostinger.
- Origens confiáveis explícitas para corrigir cadastro/login em tarotify.site sem remover CSRF.
- RLS, RPCs e buckets privados; nenhuma chave service_role; pedidos antigos preservam preço/duração/Pix.
- Leitura parcial dos arquivos no Worker, QR no navegador, imagem social estática, relatórios divididos em lotes e rotas privadas sem cache público.
- Três migrations incrementais; migrations anteriores e seed original preservados.

## Arquivos principais

| Área | Caminhos relativos a app/ |
|---|---|
| Cloudflare | wrangler.jsonc, open-next.config.ts, next.config.ts, package.json, package-lock.json, scripts/check-deployment-env.mjs |
| Ambiente | .env.example, .dev.vars.example, .gitignore, tsconfig.json, eslint.config.mjs |
| Segurança | src/lib/trusted-origins.ts, src/lib/security.ts, src/middleware.ts, src/lib/file-header.ts |
| APIs | src/app/api/action/route.ts, auth/route.ts, manage/route.ts, payment-files/route.ts, report/route.ts, upload/route.ts |
| Catálogo | src/lib/catalog.ts, src/lib/site.ts, src/lib/types.ts, src/app/page.tsx, src/app/consultas/[slug]/page.tsx, src/components/service-catalog.tsx |
| Cliente | src/app/conta/page.tsx, src/app/conta/pedidos/[id]/page.tsx, src/components/customer/*, checkout-form.tsx |
| Administração | src/app/admin/*, src/components/admin/*, admin-calendar.tsx, admin-forms.tsx |
| Pagamentos | src/components/payments/*, src/components/pix-qr.tsx |
| Formulários e CSV | src/components/ui/manage-form.tsx, platform-ui.tsx, export-report.tsx, src/lib/csv.ts |
| Banco | supabase/migrations/202612100003_platform_enhancements.sql, 202612100004_new_readings.sql, 202612100005_private_payment_files.sql |
| Testes | tests/unit/*, tests/integration/database.mjs, tests/e2e/*, tests/components/*, tests/ui/*, playwright.*.config.ts, vitest.config.ts |
| Documentação | README.md, docs/CONFIGURACAO.md, docs/CLOUDFLARE.md, docs/VALIDACAO.md, docs/ALTERACOES.md |

`src/proxy.ts` e a geração dinâmica antiga de `opengraph-image.tsx` foram substituídos por middleware compatível e PNG estático. A lista exata de arquivos adicionados/modificados/removidos aparece no diff da branch e em `ARQUIVOS-ALTERADOS.txt`, na raiz do pacote completo.

## Pendências externas

Aplicar migrations e publicar apenas após autorização; cadastrar Pix real, revisar durações e disponibilidade; configurar SMTP e variáveis; homologar Auth/Storage/PostgREST hospedados, métricas de CPU Free e políticas operacionais. Não houve alteração automática de produção.

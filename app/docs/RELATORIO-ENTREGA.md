> Atualização de 13/12/2026: para novos pagamentos, siga [MERCADO-PAGO.md](MERCADO-PAGO.md). As referências a Pix direto/conferência manual abaixo são do fluxo anterior. A conciliação Checkout Pro usa uma chave Supabase privada **somente no servidor**, nunca no frontend. Consulte o [estado da publicação](PUBLICACAO-2026-12-13.md); registros de testes anteriores são históricos.

# Tarotify — relatório da revisão de 13/12/2026

Código em `app/`, branch local `feat/homologacao-comercial-tarotify`, baseada em `bea49b2ebaffe6fc51080a69d55ed80c7493c58c`. A tabela abaixo registra a revisão local antes da publicação de 4a9a2b8. Consulte o [relatório atualizado](PUBLICACAO-2026-12-13.md) para a publicação, banco e Checkout Pro.

## Estado dos recursos

| Recurso | Classificação | Evidência / limite |
|---|---|---|
| HTTPS, domínio tarotify.site, Worker, catálogo público anterior e bloqueio anônimo | Implementado e homologado em produção, somente nesse alcance | Verificações anteriores de 11/12; não comprovam ciclo comercial |
| Auth, pedidos, Pix manual, emergência, agenda, cancelamento, entrega privada, reembolso registrado, CSV e notificações internas | Implementado e testado localmente | Código anterior preservado e regressões locais; integrações hospedadas aguardam homologação |
| QR correspondente, JSON limitado, admin confirmado, e-mail sincronizado, RLS/locks | Implementado e testado localmente | Migration 006 e testes; nenhum QR real Nubank fornecido |
| Nova home, catálogo/categorias, assistente, contatos, linha do tempo/player, diagnóstico e métricas | Implementado e testado localmente | Workerd, testes unitários, componentes e PostgreSQL; telas autenticadas reais ainda precisam de PostgREST/Storage |
| Templates Auth e integração de fila transacional | Implementado e aguardando configuração | SMTP e receptor HTTPS com deduplicação não configurados; fila nasce desligada |
| Conta administrativa, Pix reais, expediente e revisão legal | Bloqueado por dependência externa | Responsável precisa fornecer/confirmar dados e configurar painéis |
| Publicação da revisão e homologação comercial completa | Bloqueado por dependência externa | Exigem autorização específica e integrações reais |
| Avaliações reais, cupons, pontos, recompensas e indicações | Pendente | Avaliações após homologação; benefícios após compatibilidade Pix fixa |
| Analytics/pixels, relatórios de origem e lembretes automáticos | Pendente | UTM e fila preparados; não há rastreador nem cron ativo |

## Entrega concreta

14 serviços e preços existentes preservados. Consultas exclusivamente por foto e áudio, pagamento Pix com aprovação manual, agendamento na plataforma depois da aprovação, emergência +50% com autorização de 24h e um pedido. Nenhuma duração proposta foi aplicada ao banco real.

Página inicial com “Desvende seus caminhos. Transforme seus ciclos.”, temas, destaque configurável e recomendação sem promessa de resultado. Admin edita categoria, ordenação, destaque, instruções, contatos e caminho de imagem existente. Preços/durações continuam no painel anterior e pedidos guardam snapshots. TikTok/WhatsApp vazios ficam ocultos. Não há fotografia de Victor fornecida nem currículo/avaliações inventados.

Diagnóstico separa conexão/configuração de homologação; central aponta comprovantes, pedidos pagos sem agenda, consultas próximas/entregas pendentes e suporte/privacidade. Métricas consideram recebimentos confirmados e reembolsos, sem chamar saldo de lucro ou líquido de taxas desconhecidas. Capacidade une faixas e subtrai bloqueios; minutos livres não equivalem a slots. Linha do tempo usa os estados existentes e não inventa início efetivo da leitura.

Correções altas: imagem QR antes não era comparada ao payload; validação Pix permitia resultado NULL/ausência de moeda/país. Agora conteúdo é decodificado, preço/código vigente conferido e mudanças concorrentes são recusadas. Correções médias incluem limite de corpo antes de alocar tudo, admin confirmado, e-mail do perfil sincronizado e separação do cliente público. Detalhes e riscos residuais estão em AUDITORIA.md e SEGURANCA.md; não foi confirmado acesso cruzado nem aprovação automática na base anterior.

## Migrations e compatibilidade

- `202612120006_operational_security.sql`: validações, confirmação administrativa, sincronização de e-mail, apresentação de serviços, contatos públicos, diagnóstico, índices e setter QR com payload vigente.
- `202612120007_commercial_metrics_mail.sql`: métricas/capacidade, configuração e fila opcional com RLS e funções administrativas.

001–005 e seed permanecem intactos. A atualização do projeto existente usa **somente 006/007**, em ordem, após backup/homologação/autorização. Não executar db reset ou db push sem conferir histórico. A função place_order_v2 foi preservada. 006 revoga o setter antigo de imagem: coordenar publicação e suspender alteração de QR durante a janela.

## Validação local

35 testes Vitest, 90 verificações PostgreSQL real isolado, 30 Playwright no workerd desktop/mobile e 12 Playwright de componentes. TypeScript, ESLint, Next/OpenNext e Wrangler dry-run aprovados. Auditoria npm: zero vulnerabilidades relatadas na execução; não significa ausência de toda vulnerabilidade. Veja VALIDACAO.md para comandos e limitações. Screenshots desktop/mobile da home inspecionados.

PostgreSQL inclui concorrência de reserva e fila, acesso cruzado, token sem pagamento/expirado/reutilizado, reembolsos e preservação de pedido antigo. Auth e APIs de componentes são simulados; testes não comprovam SMTP, banco Nubank, gateway PostgREST, Storage hospedado nem CPU Free. O roteiro GUIA-DE-HOMOLOGACAO.md contém os 30 cenários e resultados esperados para essa etapa.

## O responsável precisa concluir

1. Identificar qual conta será administradora, confirmar e-mail e conferir UUID; atribuição manual conforme MANUAL-ADMINISTRADOR.md. Não enviar senha no chat.
2. Escolher SMTP/remetente, autenticar domínio de envio e configurar segredos diretamente no Supabase; testar cadastro, recuperação e alteração segura de e-mail.
3. Cadastrar Pix Nubank reais e validar imagem/payload/valor/favorecido. Confirmar durações e horários reais, bloqueios e regras de remarcação.
4. Preencher identificação legal, retenção e regras de cancelamento/reembolso; revisar políticas. Código não certifica LGPD.
5. Ensaiar backup/restauração e homologar projeto separado. Confirmar cotas antes de criar recursos externos. Nenhuma contratação automática.
6. Autorizar especificamente migrations, envio da branch/merge e publicação. Um push pode disparar Cloudflare Builds; revisar configurações de preview antes.

Envio transacional pode ficar desligado sem afetar avisos internos. Para ativar, configurar um receptor compatível com EMAILS.md, testar falhas/deduplicação e só então habilitar. Imagens novas de catálogo/portrait exigem asset autorizado e publicação.

## Publicação e rollback

Guia completo: CONFIGURACAO.md e CLOUDFLARE.md. Manter repositório, Root Directory `app`, Worker `tarotify`, OpenNext/Wrangler, domínio e DNS existentes. Build `npm run cf:setup && npm run cf:build`; deploy autorizado `npm run cf:deploy`. As variáveis públicas de build/runtime precisam apontar ao projeto correto. Segredos de SMTP/adapter ficam nos painéis apropriados. Nunca publicar o bundle local isolado usado nos testes; reconstruir no CI com as variáveis de produção.

Rollback é uma operação separada e autorizada. A versão anterior bea49b2 não desfaz migrations; upload de QR antigo fica incompatível com 006. Preferir correção incremental, manter dados e suspender a operação afetada. Não apagar tabelas nem restaurar por cima de pedidos posteriores ao backup. Procedimento em BACKUP-E-RESTAURACAO.md.

## Custos e abertura

Nenhum serviço pago obrigatório novo. Next SSR e decodificação QR podem exceder os 10 ms CPU do Workers Free; limite não é comprovado por build. Áudios/fotos e downloads consomem Storage/tráfego; SMTP e renovação de domínio têm limites/custos próprios. Condições e fontes estão em CLOUDFLARE.md. Antes de upgrade, medir uso e apresentar orçamento ao responsável.

O código está preparado para revisão e homologação, **não aprovado para abertura comercial**. Use CHECKLIST-LANCAMENTO.md. A lista exata de arquivos consta em ARQUIVOS-ALTERADOS.txt, na raiz.

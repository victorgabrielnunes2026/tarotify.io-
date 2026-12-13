> Atualização de 13/12/2026: para novos pagamentos, siga [MERCADO-PAGO.md](MERCADO-PAGO.md). As referências a Pix direto/conferência manual abaixo são do fluxo anterior. A conciliação Checkout Pro usa uma chave Supabase privada **somente no servidor**, nunca no frontend. Consulte o [estado da publicação](PUBLICACAO-2026-12-13.md); registros de testes anteriores são históricos.

# Roteiro de homologação — revisão de 13/12/2026

Executar primeiro em ambiente isolado. A coluna local descreve cobertura disponível, não aceite em produção. A etapa hospedada permanece pendente em todas as linhas. Registrar data, commit, ambiente, operador, resultado e evidência sem PII. Não criar pagamentos, comprovantes ou clientes fictícios em produção.

Preparação: banco separado com 001–008 e catálogo, duas contas de teste A/B confirmadas, admin separado, SMTP de teste autorizado, horários controlados e aplicação Checkout Pro de teste e Pix real somente na etapa bancária autorizada. PostgreSQL embarcado reproduz estruturas de Auth/Storage, não os serviços hospedados. Playwright de componentes usa APIs simuladas. Não apontar fixtures para o projeto real.

| # | Cenário / resultado esperado | Evidência local / passo hospedado pendente |
|---|---|---|
| 1 | Cadastro pede confirmação e recusa senha curta | Vitest/API simulada + componentes; criar conta pelo domínio e receber e-mail |
| 2 | Link confirma conta, link inválido/expirado falha | Callback simulado; testar PKCE e entrega real, reutilização e expiração |
| 3 | Login válido entra, inválido não revela diagnóstico interno | Vitest + componentes; conferir cookies em dois navegadores |
| 4 | Logout encerra sessão; erro não aparece como sucesso | Vitest; conferir invalidação e acesso após sair |
| 5 | Recuperação genérica, troca exige sessão, destino interno | Vitest; receber link e trocar senha pelo Supabase real |
| 6 | Cliente/anônimo não acessam administração nem se promovem | PostgreSQL RLS/RPC + workerd; repetir em PostgREST com A/B |
| 7 | Pedido cria ID e snapshots apenas do titular | PostgreSQL; contratar serviço configurado no ambiente hospedado |
| 8 | Valor vem do banco; pedido antigo conserva preço | PostgreSQL + Vitest; editar serviço e comparar pedido anterior |
| 9 | Emergência +50%, autorização prévia, 24h e um pedido | PostgreSQL/Vitest/componentes; testar autorização expirada no ambiente hospedado |
| 10 | Comprovante privado mantém pagamento pendente | PostgreSQL + upload simulado; enviar arquivo real autorizado ao Storage |
| 11 | Aprovação só admin após crédito bancário | PostgreSQL/componentes; confirmar crédito real antes de aprovar |
| 12 | Rejeição registra motivo e notifica titular | PostgreSQL/componentes; conferir privacidade do motivo entre A/B |
| 13 | Referência de transferência repetida não aprova outro pedido | PostgreSQL; repetir referência controlada sem inventar crédito |
| 14 | Pago recebe link e agenda uma vez | PostgreSQL; abrir pela conta e concluir escolha no calendário hospedado |
| 15 | Não pago não gera link nem agenda por RPC direta | PostgreSQL; repetir com JWT do cliente pelo gateway real |
| 16 | Duas reservas simultâneas: uma vence; sobreposição/intervalo recusados | PostgreSQL concorrente; duas contas no mesmo slot isolado |
| 17 | Link expirado, roubado, revogado ou reutilizado falha | PostgreSQL; validar sessão, URL e expiração real |
| 18 | Remarcação válida atômica; conflito conserva reserva original | PostgreSQL/componentes; conferir regras/horários no calendário |
| 19 | Cancelado não agenda; cancelamento não simula reembolso | PostgreSQL; conferir histórico e notificação |
| 20 | Concluir exige foto+áudio; player privado após conclusão | PostgreSQL; upload, reprodução e expiração reais em celular |
| 21 | B não lê pedido/comprovante/áudio/foto de A | PostgreSQL + API anônima; repetir via PostgREST e URLs assinadas |
| 22 | Reembolso parcial não excede valor recebido | PostgreSQL; conferir valor/ref. real após devolução bancária |
| 23 | Integral cancela reserva e impede novo link | PostgreSQL; conciliar dinheiro e histórico sem deletar pedido |
| 24 | Notificações privadas independem de SMTP; fila evita claim duplicado | PostgreSQL/Vitest; se optar por adapter, homologar 204, timeout, rejeição, reconciliação |
| 25 | Receita não soma pendentes; CSV restrito e protegido de fórmulas | PostgreSQL/Vitest; comparar aprovação/período/serviço e totais com banco |
| 26 | Mobile sem transbordamento; menu e filtros funcionam | Playwright desktop/mobile e inspeção de capturas; conferir aparelhos reais |
| 27 | Labels, foco/teclado, estados de erro e conteúdo legível | Playwright/componentes; complementar leitor de tela e auditoria WCAG |
| 28 | Tipos/limites, QR divergente e acesso não autorizado recusados | Vitest/PostgreSQL/workerd; testar Storage real e QR Nubank correspondente |
| 29 | Migrations preservam pedido antigo e preços/durações | PostgreSQL com pedido pré-003; comparar contagens/snapshots antes/depois em homologação |
| 30 | Rede/provedor indisponíveis não confirmam sucesso indevido | Vitest de Auth/mail e componentes; desligar integração isolada e conferir recuperação |

## Testes do Checkout Pro

Os cenários 10–13 da tabela original são de regressão do Pix direto e devem usar pedidos históricos sintéticos em ambiente isolado. Para pedidos novos, siga [o guia Mercado Pago](MERCADO-PAGO.md) e registre também os resultados abaixo.

1. Desligue novas vendas, tente criar pedido e confira o bloqueio. Reabra apenas em homologação e confira a cobrança normal e a emergência autorizada com adicional de 50%.
2. Volte ao site antes da aprovação. A agenda deve continuar bloqueada, mesmo que a URL indique sucesso. A aprovação manual deve falhar.
3. Faça um pagamento de teste, valide assinatura e consulte o ID na API. A aprovação deve liberar a agenda apenas ao titular. Repita a notificação e confirme que o crédito não foi duplicado.
4. Confira eventos pendentes, recusados, antigos e com valor ou recebedor divergente nos testes isolados. Nenhum deve liberar indevidamente a agenda. Confira as tentativas simultâneas e o uso único do link.
5. Teste devolução parcial e total, contestação, segunda cobrança, pedido cancelado e conciliação após indisponibilidade. Confira os registros e as reservas antes de reabrir vendas.

## Critérios de aceite

Não abrir operação se falhar controle de autorização, valor, aprovação verificada, isolamento de arquivos ou concorrência. Corrigir e repetir o cenário afetado e regressões relacionadas. Evidências locais não validam PostgREST, SMTP, banco Nubank, Storage hospedado ou limites reais de CPU.

Conferir também as melhorias: diagnóstico sem segredos, edição de contatos/categorias, destaque configurável, assistência com serviço inativo, capacidade sem duplicar faixas, filtro financeiro por serviço, ausência de rastreadores, QR de imagem comparado ao payload vigente, fila desligada inicialmente e lembrete obsoleto suprimido.

Homologação comercial controlada requer autorização específica, contas identificadas e registro verdadeiro de qualquer transferência/devolução. A etapa final é aceite do responsável, seguido da publicação autorizada e smoke test no domínio. Não editar preço/status diretamente no banco para fabricar sucesso.

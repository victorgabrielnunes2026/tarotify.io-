# Validação da entrega

Verificações locais executadas na entrega de dezembro de 2026:

| Verificação | Resultado |
|---|---|
| ESLint | Sem erros |
| Build Next.js de produção | Aprovado |
| TypeScript | Aprovado |
| Vitest | 3 testes aprovados |
| Playwright público desktop/mobile | 12 testes aprovados |
| Playwright de acesso, origem e redirects desktop/mobile | 8 testes aprovados |
| Integração PostgreSQL real | 32 verificações aprovadas |

## Segurança e concorrência

Testes PostgreSQL usam sessões/conexões separadas, papéis anon/authenticated e identidade auth.uid simulada para reproduzir RLS. Executam as duas migrations, incluindo políticas de storage.objects, e os serviços seed em banco isolado. Não usam credenciais nem dados de produção.

Foram exercitados: RLS em todas as tabelas; tentativa de autopromoção administrativa; alterações diretas de preço/status; Pix com valor incorreto; reserva sem pagamento; aprovação indevida; comprovante sem aprovação; leitura de pedido de terceiro; sigilo dos hashes; link roubado, repetido, expirado ou revogado; slots com fuso/duração; reserva válida; duas reservas simultâneas com exatamente um vencedor; sobreposição parcial e intervalo após consulta; bloqueio de data; duplicação de referência bancária; chamada de helper privado; reagendamento inválido mantendo a reserva original e válido trocando atomicamente; restrição GiST fora da RPC; upload indevido; conclusão sem áudio/foto; arquivos ocultos antes da conclusão e acessíveis somente ao titular depois; e link para pedido cancelado.

Os testes HTTP verificam rejeição de origem externa, ausência de acesso público a relatório/arquivo, contatos e redirecionamento de URLs HTML antigas. Os testes visuais/navegação cobrem catálogo, filtros, detalhes, FAQ, menu mobile, 404, ausência de erros JavaScript e transbordamento horizontal.

## Limites dos testes locais

Não houve projeto Supabase remoto configurado, envio real de e-mails, autenticação hospedada, upload remoto assinado, QR real do titular, pagamento bancário ou publicação/DNS. A reprodução local de Auth/Storage valida SQL e políticas, não a integração hospedada desses serviços. É necessário homologar os itens abaixo antes de receber clientes.

## Homologação externa

1. Em ambiente de homologação, aplicar migrations e seed em projeto novo. Verificar RLS e bucket privado no painel.
2. Criar administrador e dois clientes distintos; confirmar e-mails, testar login, logout e recuperação de senha.
3. Cadastrar os Pix originais e ler cada QR no aplicativo bancário, conferindo valor e favorecido. Sem pagamento, tentar abrir agenda e chamar APIs: deve ser recusado.
4. Fazer pedido controlado autorizado, conferir transferência real no banco e aprovar manualmente. Enviar comprovante isoladamente deve manter pendência. Encerrar/cancelar pedidos de homologação conforme necessário.
5. Abrir link na conta errada, repetir após uso, revogar e deixar expirar: todos devem falhar. Usar duas contas em dois navegadores para o mesmo horário: só uma deve conseguir.
6. Testar duração, intervalo, feriado, limite de reagendamento e cancelamento. Reagendamento para horário ocupado deve preservar reserva anterior.
7. Enviar áudio e foto pelo upload assinado; testar erro de formato/tamanho, conclusão e acesso pelo titular. Outro cliente e visitante anônimo devem ser bloqueados. Verificar expiração dos links de leitura.
8. Conferir dashboard, CSV, filtros, solicitações de privacidade e auditoria; verificar destinatários dos botões de e-mail/WhatsApp. O WhatsApp depende do número real configurado.
9. Revisar termos, identificação do controlador e retenção. Testar backup/restauração e definir responsáveis por conciliação, privacidade e manutenção.
10. Somente após aprovação da homologação: configurar domínio/HTTPS, URLs de Auth e ambiente de produção. Não copiar fixtures de teste.

Nenhum teste local comprova conformidade jurídica integral ou disponibilidade do provedor externo.

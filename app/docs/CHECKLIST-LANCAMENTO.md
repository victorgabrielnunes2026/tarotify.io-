> Atualização de 13/12/2026: para novos pagamentos, siga [MERCADO-PAGO.md](MERCADO-PAGO.md). As referências a Pix direto/conferência manual abaixo são do fluxo anterior. A conciliação Checkout Pro usa uma chave Supabase privada **somente no servidor**, nunca no frontend. Consulte o [estado da publicação](PUBLICACAO-2026-12-13.md); registros de testes anteriores são históricos.

# Checklist de abertura comercial

Revisão de 13/12/2026. Marcar somente com evidência, data e responsável. Implementação não significa homologação.

- [x] Branch local de revisão separada; produção anterior preservada.
- [x] Código/migrations incrementais preparados; sem reexecutar 001–005 remotamente.
- [x] Auditoria, manual, plano de backup e roteiro de homologação documentados.
- [ ] Responsável identifica a conta administrativa correta e confirma seu e-mail.
- [ ] Proprietário atribui admin_profiles por UUID conferido; cliente comum permanece bloqueado.
- [ ] Escolher SMTP/franquia, verificar domínio/remetente e configurar segredos no Supabase.
- [ ] Confirmar cadastro, recuperação e mudança de e-mail recebidos no domínio real.
- [ ] Criar a aplicação Checkout Pro, verificar condições da conta e validar o recebedor.
- [ ] Configurar os segredos do Worker e o webhook em ambiente isolado.
- [ ] Validar valores normais e de emergência, aprovação verificada, tentativas repetidas, conciliação e devolução.
- [ ] Aprovar durações propostas; cadastrar disponibilidade real, intervalos, limites e bloqueios.
- [ ] Preencher identificação legal, retenção, cancelamento/reembolso e canais de privacidade.
- [ ] Conferir e-mail/redes sociais; TikTok/WhatsApp só quando informados; fotografia de Victor somente se fornecida.
- [ ] Backup completo protegido e restauração ensaiada.
- [x] Aplicar 006 e 007 e conferir a publicação do commit 4a9a2b8 no domínio.
- [ ] Homologar a 008 em ambiente separado, registrar resultados e coordenar a publicação com vendas fechadas.
- [ ] Executar os 30 cenários do GUIA-DE-HOMOLOGACAO.md, incluindo duas contas e reservas simultâneas.
- [ ] Medir CPU/memória/erros/storage; confirmar capacidade das franquias ou aprovar custo antes de mudar plano.
- [ ] Autorizar especificamente aplicação remota, push/merge e deploy; conferir builds automáticos de branches.
- [ ] Publicar com variáveis corretas e novo build; manter domínio/Worker/DNS.
- [ ] Repetir smoke test controlado autorizado de Auth, Pix, upload, painel e agenda; verificar HTTPS e privacidade.
- [ ] Responsável registra aceite e abre contratações.

Fila transacional pode permanecer desligada sem impedir notificações internas. Avaliações, cupons, fidelidade, indicação e analytics não são critérios obrigatórios para abrir o fluxo essencial; são etapas posteriores. Lembretes não são enviados automaticamente nesta versão. Nada neste checklist autoriza transferência bancária, envio comercial ou contratação de plano.

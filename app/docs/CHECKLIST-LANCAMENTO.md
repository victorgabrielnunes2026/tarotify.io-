# Checklist de abertura comercial

Revisão de 12/12/2026. Marcar somente com evidência, data e responsável. Implementação não significa homologação.

- [x] Branch local de revisão separada; produção anterior preservada.
- [x] Código/migrations incrementais preparados; sem reexecutar 001–005 remotamente.
- [x] Auditoria, manual, plano de backup e roteiro de homologação documentados.
- [ ] Responsável identifica a conta administrativa correta e confirma seu e-mail.
- [ ] Proprietário atribui admin_profiles por UUID conferido; cliente comum permanece bloqueado.
- [ ] Escolher SMTP/franquia, verificar domínio/remetente e configurar segredos no Supabase.
- [ ] Confirmar cadastro, recuperação e mudança de e-mail recebidos no domínio real.
- [ ] Cadastrar Pix Nubank normal e emergência de cada serviço; validar QR, valor e favorecido no banco.
- [ ] Aprovar durações propostas; cadastrar disponibilidade real, intervalos, limites e bloqueios.
- [ ] Preencher identificação legal, retenção, cancelamento/reembolso e canais de privacidade.
- [ ] Conferir e-mail/redes sociais; TikTok/WhatsApp só quando informados; fotografia de Victor somente se fornecida.
- [ ] Backup completo protegido e restauração ensaiada.
- [ ] Aplicar somente 006/007 primeiro em homologação hospedada; registrar resultados.
- [ ] Executar os 30 cenários do GUIA-DE-HOMOLOGACAO.md, incluindo duas contas e reservas simultâneas.
- [ ] Medir CPU/memória/erros/storage; confirmar capacidade das franquias ou aprovar custo antes de mudar plano.
- [ ] Autorizar especificamente aplicação remota, push/merge e deploy; conferir builds automáticos de branches.
- [ ] Publicar com variáveis corretas e novo build; manter domínio/Worker/DNS.
- [ ] Repetir smoke test controlado autorizado de Auth, Pix, upload, painel e agenda; verificar HTTPS e privacidade.
- [ ] Responsável registra aceite e abre contratações.

Fila transacional pode permanecer desligada sem impedir notificações internas. Avaliações, cupons, fidelidade, indicação e analytics não são critérios obrigatórios para abrir o fluxo essencial; são etapas posteriores. Lembretes não são enviados automaticamente nesta versão. Nada neste checklist autoriza transferência bancária, envio comercial ou contratação de plano.

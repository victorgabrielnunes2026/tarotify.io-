# Backup, restauração e rollback

Procedimento preparado; nenhum backup de dados pessoais, restauração remota ou limpeza de produção foi executado nesta revisão.

## O que preservar

- Código: commit/branch, lockfile e configuração do Worker. Segredos não pertencem ao Git.
- Banco: estrutura, funções, policies, grants, dados públicos/privados necessários, Auth e referências de Storage. Um CSV de pedidos não é um backup completo.
- Arquivos: objetos dos buckets privados consultations, receipts e pix-qr, com caminho, tamanho e checksum. Dump do banco contém metadados, não o conteúdo dos arquivos.
- Configurações: redirects/Auth/SMTP, variáveis não secretas, nomes de secrets (valores em cofre), DNS e templates. Proteger o inventário e acesso.

Supabase recomenda exportações regulares e cópias externas no Free; backups de banco não restauram objetos apagados do Storage. Não contratar PITR ou plano automaticamente. [Documentação de backups](https://supabase.com/docs/guides/platform/backups), [guia oficial de dump/restauração](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).

## Antes de uma atualização autorizada

1. Identifique projeto e commit exatos. Revise janela, responsáveis e critérios de interrupção. Restrinja temporariamente novas contratações conforme procedimento administrativo; não edite dados para simular manutenção.
2. Use a ferramenta de exportação compatível com o projeto e o guia oficial atual. Execute apenas contra o projeto conferido, com credenciais locais protegidas; nunca cole URI de banco/senha no histórico compartilhado. Confirme explicitamente que o método inclui os schemas Auth/Storage necessários, pois dumps padrão podem excluí-los.
3. Exporte os objetos privados separadamente com acesso administrativo autorizado. Guarde manifesto/checksums. Cifre as cópias e mantenha fora do repositório, com acesso restrito e política de retenção.
4. Teste leitura/integração da cópia, conte pedidos/clientes/serviços/arquivos e registre data/commit/migrations. Faça ensaio de restauração em projeto separado, evitando copiar PII quando dados sintéticos bastarem.
5. Só considere backup utilizável após testar a restauração e as referências de arquivos. Defina RPO/RTO e periodicidade com o responsável; não existe agendamento automático de backup novo nesta entrega.

## Ensaio de restauração

Crie destino isolado autorizado, com custos revisados. Restaure estrutura/dados conforme guia do Supabase e não sobrescreva schemas gerenciados indiscriminadamente. Reponha objetos preservando os caminhos. Confira extensões, grants, RLS, triggers, funções, índices, usuários confirmados, vínculos e ausência de órfãos. Configure Auth/URLs/SMTP próprios do destino, sem enviar mensagens a clientes reais. Teste acesso de dois clientes, pagamentos, token e sobreposição. Documente contagens e checksums, não dados privados, no relatório.

## Interromper vendas depois da 008

Feche novas vendas em /admin/mercadopago. Mantenha o webhook e os segredos de execução disponíveis para conciliar pagamentos em andamento. Verifique também as preferências já emitidas e os eventos pendentes no Mercado Pago. Em caso de falha de credenciais, proteja e substitua o segredo comprometido e concilie os eventos afetados.

A versão anterior 4a9a2b8 não processa notificações do Mercado Pago. A 008 revoga a criação de pedidos antigos. Reverter somente o Worker para f9a8e092 não reabre vendas com segurança. Preserve o banco, os eventos e as reservas. Prefira um ajuste incremental que mantenha a conciliação e valide o estado dos pedidos antes de reabrir. Nunca apague a 008 para desfazer um deploy.

## Histórico de reversão da revisão 006 e 007

Base anterior: `bea49b2ebaffe6fc51080a69d55ed80c7493c58c`. Antes da publicação, basta manter a revisão local sem merge/deploy. Depois de publicada, interrompa a abertura comercial se um controle essencial falhar e preserve dados/evidências.

Se o código novo falhar, uma reversão autorizada do Worker para a versão anterior não desfaz migrations. 006 exige admin confirmado e revoga `set_pix_image`; o frontend antigo perde aquele upload. Portanto a reversão é parcial, com alterações de QR suspensas, até correção incremental. Não reabra a função antiga apenas para esconder incompatibilidade. As novas tabelas/colunas são aditivas e não precisam ser removidas para preservar pedidos.

Prefira um commit corretivo e migration incremental revisada. Se houver necessidade real de recuperar dados, restaure primeiro em ambiente separado, reconcilie operações posteriores ao backup e aprove plano específico. Nunca executar db reset, DROP em massa, seed antigo ou restauração cega sobre produção. DNS/domínio não precisam mudar para reverter o código.

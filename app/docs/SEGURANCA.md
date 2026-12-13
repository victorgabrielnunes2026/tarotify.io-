> Atualização de 13/12/2026: para novos pagamentos, siga [MERCADO-PAGO.md](MERCADO-PAGO.md). As referências a Pix direto/conferência manual abaixo são do fluxo anterior. A conciliação Checkout Pro usa uma chave Supabase privada **somente no servidor**, nunca no frontend. Consulte o [estado da publicação](PUBLICACAO-2026-12-13.md); registros de testes anteriores são históricos.

# Segurança e privacidade

Revisão de 12/12/2026. Achados classificados em [AUDITORIA.md](AUDITORIA.md); testes e limites em [VALIDACAO.md](VALIDACAO.md). Não equivale a certificação, pentest independente ou conformidade jurídica integral.

## Fronteiras de confiança

Auth identifica usuários; servidor usa getUser e cookie SSR. Painel e APIs verificam administrador e banco exige admin_profiles mais confirmação de e-mail. Atribuição é manual por UUID. Chave publishable é pública por desenho; RLS e RPCs são a autorização, não o sigilo dessa chave. A chave privilegiada do Supabase fica em segredo de execução do Worker para funções específicas de checkout e conciliação. Não a inclua em builds públicos, mensagens, logs ou no navegador. Os módulos do servidor verificam o titular ou o administrador antes de operações iniciadas pelo usuário.

place_order_checkout calcula o preço e o adicional de 50% no PostgreSQL. A assinatura HMAC da notificação e a consulta autenticada do pagamento protegem a conciliação. A validação cobre recebedor, ambiente, BRL, referência, metadados e valor. A aprovação manual fica restrita ao Pix anterior. Repetições, pagamentos adicionais, devoluções e eventos atrasados têm tratamento no banco.

Links de agenda vinculam conta/pedido, guardam hash, expiram em 48h e são consumidos atomicamente. Locks e exclusão GiST impedem reservas sobrepostas, inclusive simultâneas; remarcação falha mantém reserva original.

Buckets consultations, receipts e pix-qr são privados. Cada consulta de arquivo exige titular ou admin conforme RLS; entrega requer conclusão. URLs assinadas são capacidades temporárias e podem funcionar até expirar após compartilhamento: não enviar a terceiros nem registrar em logs. Links de entrega duram cinco minutos, comprovante/QR um minuto. Limites: entrega 20 MB, comprovante 10 MB, QR 5 MB/1 milhão de pixels. Cabeçalho/MIME não substituem antivírus. Imagens QR são decodificadas sem seguir URLs embutidas; igualdade técnica não comprova favorecido ou recebimento.

CSRF verifica origens HTTPS explícitas; Host/X-Forwarded-Host não concedem confiança. JSON é lido com limite de bytes em streaming. APIs usam Zod e RPCs repetem as restrições relevantes. Rotas privadas têm no-store e noindex; não aplicar Cache Everything. Somente contatos públicos têm endpoint cacheável de 60 segundos. Revalidar catálogo/contatos não invalida ou revela sessões.

## Correções e riscos residuais

006 elimina retorno NULL/missing currency/country da validação Pix, exige admin confirmado, sincroniza e-mail e verifica payload atual sob lock ao anexar QR. 007 protege métricas e fila por RLS/RPC, reivindica lotes com SKIP LOCKED e separa resultado incerto de falha conhecida. Logs de auditoria existentes preservam autoria; são dados privados sujeitos a retenção.

Rate limiting existente usa transações: tentativas abortadas podem reverter também o contador. Não é proteção completa contra DDoS ou brute force. Habilitar desafios/CAPTCHA exige integração e homologação próprias; nenhum foi ativado implicitamente. Revise limites Auth e regras de borda disponíveis no plano. CSP conserva unsafe-inline por compatibilidade Next/OpenNext; não é garantia integral contra XSS. Erros inesperados não devem registrar corpos de formulários, perguntas, cookies, tokens ou links assinados.

Monitoramento operacional: revisar erros 5xx/1102 do Worker, falhas de Auth/Storage, fila incerta/falha, alterações de admin, pagamentos duplicados rejeitados e consumo de armazenamento. Registrar identificador de evento, rota, status e horário; minimizar IPs e PII. Não há Sentry, pixel ou coletor pago novo. Telemetria existente dos provedores deve ser revisada pelo responsável, inclusive retenção e acessos.

## Retenção, exclusão e incidentes

Antes da operação, o responsável define identificação legal/controlador, finalidade e base legal por tratamento, prazos para pedidos/comprovantes/perguntas/áudios/fotos/auditoria/backups, suporte, cancelamento e reembolso. Preencher revisão em termos de uso, política e cancelamento; não inventar CPF/CNPJ, endereço ou prazo legal. Nenhuma decisão jurídica foi automatizada nesta revisão.

Solicitação de exclusão é registrada, não executa apagamento automático. Verifique titularidade e necessidade de conservação; aprove plano de anonimização/eliminação e alcance a arquivos, fila e backups conforme política. Não apagar pedidos ou referências financeiras indiscriminadamente. Uploads órfãos exigem inventário por referências e prazo de segurança antes de limpeza autorizada.

Incidente: suspenda contratações quando necessário, preserve evidências mínimas, revogue sessões/credenciais afetadas pelos painéis, restrinja autorização comprometida, investigue escopo e restaure em ambiente separado. O responsável avalia comunicações e deveres aplicáveis. Nunca colocar export real ou segredo no GitHub. Backups e restauração têm procedimento próprio.

As funcionalidades futuras de publicidade, avaliações e benefícios exigem revisão específica. UTM não coleta conversão nesta versão. Nenhum conteúdo privado de consulta deve alimentar marketing.

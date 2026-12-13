# Auditoria técnica — 12/12/2026

Base: commit bea49b2, migrations 001–005. Revisão do código, políticas, RPCs, APIs, configuração e testes existentes antes da implementação. Produção preservada; esta branch não autoriza publicação. Evidências hospedadas anteriores: catálogo com 14 serviços, HTTPS, redirecionamento das áreas privadas e APIs negando acesso anônimo. Isso não comprova o ciclo autenticado completo.

| Grau | Constatação confirmada | Correção nesta revisão |
|---|---|---|
| Alto | Imagem QR original era associada e oferecida ao cliente sem decodificar e comparar com o payload do pedido. | Validar conteúdo da imagem e valor; negar divergência. |
| Alto | validate_pix podia devolver NULL com argumentos ausentes; condições SQL com NULL não são verdadeiras, permitindo contornar validações de campos. | Validação total, devolvendo false; checks explícitos no banco. |
| Médio | APIs faziam request.text antes de verificar o limite, consumindo memória proporcional ao corpo. | Leitura incremental limitada em bytes. |
| Médio | Cadastro administrativo dependia somente da presença em admin_profiles, sem verificar confirmação da conta no banco. | Exigir conta confirmada; atribuição manual por UUID. |
| Médio | Alteração confirmada do e-mail em Auth não sincronizava customers.email, usado em novos pedidos. | Trigger preservando snapshots de pedidos anteriores. |
| Médio | Dados públicos eram buscados com cliente de sessão e cookies; sem cache público independente. | Cliente anônimo separado e deduplicação por renderização apenas para catálogo/configuração pública, sem cache persistente compartilhado. |
| Médio | Erros de JSON e falhas inesperadas podiam aparecer diretamente ao usuário. | Erros previsíveis e mensagens controladas. |
| Médio | SMTP, conta administrativa, Pix real e agenda ainda dependem do responsável. | Diagnóstico distingue conectado, configurado, declarado e não testado. |
| Baixo | Documentação anterior à publicação dizia que migrations e deploy não tinham ocorrido. | Atualizar instruções, impedindo reaplicação de 001–005. |

Não foi confirmado acesso cruzado entre clientes nem aprovação automática de pagamento. O desenho existente utiliza RLS, RPCs administrativas, snapshots, CSRF por origem, buckets privados, hashes de tokens e exclusão GiST. Retestes de regressão devem conservar esses controles.

## Cobertura e limites

Auth: getUser no servidor, cookies SSR, callback com destino fechado, confirmação/recovery dependentes de SMTP. Rotas privadas: layout + verificação em cada API; no-store. Dados: escrita direta revogada e RPCs com search_path fixo. Agenda: trava transacional, limite diário, 48h, remarcação atômica, disponibilidade real. Pix: conferência manual e referência única; preço calculado no banco. Reembolso: registro posterior à devolução, sem transferência bancária. Entrega: assinatura temporária e proprietário verificado. UX: formulários com carregamento/erro; testar mobile e teclado. SEO: sitemap público e áreas privadas noindex; identidade e metadados serão atualizados. Dependências: resultado atual registrado em VALIDACAO.md após npm audit.

Não executar fixtures em produção. Não afirmar proteção absoluta, ausência de todas as vulnerabilidades ou conformidade jurídica integral. Rate limit de RPC protege operações concluídas; tentativas que abortam a transação não acumulam contador. Auth possui limites próprios do Supabase; abuso volumétrico requer políticas de borda e monitoramento. CSP mantém unsafe-inline para compatibilidade com Next; não usar isso como evidência de prevenção integral de XSS.

# Relatório financeiro em Excel

## Pagamentos pelo WhatsApp

A migration 014 inclui o filtro **WhatsApp**. O canal de contratação é registrado sem presumir qual meio de transferência o cliente utilizou. Apenas créditos conferidos pelo administrador entram no faturamento. A taxa de checkout da plataforma é zero nas vendas diretas. Eventuais custos bancários externos não são importados. Em compras com várias leituras, cada linha registra seu próprio valor e o ticket médio considera o carrinho uma única vez. O histórico anterior do Mercado Pago é preservado.

## Exportar
No painel, abra **Financeiro** ou **Relatórios**. Confira os filtros da seção **Relatório financeiro em Excel** e clique em **Exportar relatório financeiro**. O botão CSV anterior continua independente.

- A data inicial e a final são inclusivas em São Paulo. O período usa a data de aprovação, com a data de conferência como alternativa para pagamentos antigos. Pedidos sem recebimento entram por data de criação.
- Os filtros de consulta, método e status se combinam. Pedidos sem método conhecido aparecem como **Não informado**. O status de pagamento é independente da execução da consulta.
- Uma linha em **Vendas** equivale a uma leitura. A coluna Compra identifica um pagamento em conjunto. Para o ticket médio, uma compra entra uma vez, usando apenas o valor das leituras filtradas. Faturamento bruto inclui o valor original de pagamentos confirmados. Taxas e estornos são atribuídos ao mês do recebimento. Disputas ficam separadas, sem somar ao faturamento confirmado.
- O sistema usa a taxa informada ao vendedor pelo Mercado Pago, descontando a parte da tarifa devolvida quando há detalhamento. Calcula o rateio proporcional pela diferença de arredondamentos acumulados em centavos antes de filtrar. Não calcula uma porcentagem presumida. Para taxas ausentes, o campo fica em branco e os valores líquidos afetados mostram **n.d.**. Use a conciliação administrativa do Mercado Pago para atualizar transações antigas.
- Receita líquida = bruto recebido menos taxas e estornos. Ainda não há fonte de despesas no Supabase. **Despesas** permanece sem lançamentos. O saldo e as despesas ficam indisponíveis. O gráfico compara o bruto e o líquido mensal, sem estimativa de lucro.
- O painel agrupa serviços pelo nome comercial registrado no pedido. Ele acompanha a quantidade de meses e de consultas. Os filtros refletem a posição atual, inclusive estornos posteriores. O arquivo reflete a seleção no momento do download. Para incluir novas vendas, exporte novamente.

## Infraestrutura
Aplicar a migration 012 depois da 011 antes de publicar o código. Ela não aplica seeds e não muda estados de pedidos existentes. O backend utiliza a resposta verificada da API do Mercado Pago para guardar apenas os campos financeiros necessários. O processamento adicional ocorre na mesma transação da conciliação. O ambiente de testes é excluído do relatório. A função financial_export valida is_admin(), mesmo se chamada diretamente. A rota /api/report/financial exige sessão administrativa e responde sem cache. Os dados do cliente e os identificadores bancários não são selecionados para exportação.

O navegador monta o arquivo XLSX com as partes do modelo original, sem bibliotecas externas ou upload. A estrutura está em src/lib/financial/layout.json. O arquivo baixado não é armazenado no servidor. A exportação suporta até 10.000 leituras e 3.660 dias por seleção. Se ultrapassar o limite, divida o período. Nenhuma linha excedente é descartada silenciosamente.

## Entrega em até 48 horas

A partir da migration 013, a compra dispensa agendamento. A confirmação do pagamento registrada pela plataforma inicia o prazo de 48 horas corridas, inclusive fins de semana e feriados. No painel, abra **Pedidos**, filtre por **Pagamento aprovado** e confira o prazo em Brasília. Em cada pedido, envie a foto e o áudio e use **Concluir e liberar entrega**. A leitura fica disponível em **Minhas consultas**. O prazo informado não publica arquivos automaticamente. A agenda continua disponível para atendimentos do fluxo anterior.

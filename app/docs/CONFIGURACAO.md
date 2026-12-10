# Instalação e operação da Tarotify

Aplicação Next.js com Supabase Auth, PostgreSQL e Storage privado. Consultas exclusivamente por áudio e foto. Contato: **tarotify7@gmail.com** ou **redes sociais** (@tarotify__). Nenhuma carta do dia ou chamada de vídeo.

## Estado da entrega

Código e migrations implementados e testados localmente. É necessário conectar um projeto Supabase, cadastrar administrador, códigos Pix reais e disponibilidade, e configurar hospedagem. Não foram criados clientes, transferências ou consultas fictícias em produção. Sem configuração, o catálogo funciona e a contratação fica bloqueada. O código não altera DNS nem publica automaticamente o site.

## Executar

Requisitos: Node.js 22.12+ e npm. Na pasta que contém package.json:

```sh
npm ci
cp .env.example .env.local
npm run dev
```

No PowerShell, use `Copy-Item .env.example .env.local`. Acesse `http://127.0.0.1:3000`. Para autenticação local, configure `NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000`. Reinicie após mudar o ambiente.

```sh
npm run build
npm run start
```

## Supabase

1. Crie um **projeto novo dedicado**. As migrations são iniciais, não atualizações genéricas de bancos existentes. Não execute novamente sobre tabelas já criadas.
2. No SQL Editor, execute nesta ordem: `supabase/migrations/202612090001_platform.sql`, `supabase/migrations/202612090002_storage.sql` e `supabase/seed.sql`.
3. Copie a URL do projeto e a chave **publishable** para `.env.local`, conforme `.env.example`. A aplicação usa a sessão do usuário e RLS. **Não precisa de service_role, chave secreta nem senha do banco. Nunca coloque essas credenciais no frontend, em NEXT_PUBLIC ou no Git.**
4. Habilite e-mail/senha e confirmação de e-mail. Configure SMTP de produção e limites/proteção contra abuso do provedor.
5. Site URL: `https://tarotify.site`. Autorize redirecionamentos `https://tarotify.site/auth/callback` e `https://tarotify.site/auth/callback?next=/entrar?recuperar=1`. Adicione equivalentes `http://127.0.0.1:3000` somente para desenvolvimento e o domínio exato necessário para homologação.
6. O bucket `consultations` deve permanecer **privado**, com limite de 20 MB. A segunda migration cria suas políticas. Não adicione políticas públicas.

Referências: [SSR Auth](https://supabase.com/docs/guides/auth/server-side/nextjs), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [upload assinado](https://supabase.com/docs/reference/javascript/storage-from-createsigneduploadurl).

## Conta administrativa

Cadastre a conta pelo site e confirme seu e-mail. No SQL Editor, autenticado como proprietário do projeto, substitua o endereço abaixo pelo e-mail confirmado do responsável:

```sql
insert into public.admin_profiles(user_id)
select id from auth.users
where email = 'EMAIL_CONFIRMADO_DO_ADMIN' and email_confirmed_at is not null
on conflict do nothing;
```

Verifique que a conta correta foi inserida. Acesse `/admin`. Para revogar, remova a linha correspondente de admin_profiles no SQL Editor. O e-mail de contato da marca não recebe privilégios automaticamente. Nunca autorize o navegador a inserir administradores. Use senha forte exclusiva e proteja também Supabase, GitHub e hospedagem.

## Serviços e Pix Nubank

| Serviço | Preço inicial | Duração |
|---|---:|---:|
| 1 pergunta | R$ 7,00 | 10 min |
| 2 perguntas | R$ 15,00 | 15 min |
| 3 perguntas | R$ 30,00 | 20 min |
| Consulta completa | R$ 80,00 | 60 min |
| Templo de Afrodite | R$ 75,00 | 45 min |
| Mandala Anual | R$ 150,00 | 90 min |
| Mandala Mensal | R$ 70,00 | 45 min |

Em `/admin/servicos`, edite preço, duração, descrição, perguntas e ativação. Obtenha no Nubank o **Pix Copia e Cola original, estático e com valor fixo** de cada serviço. Cole o conteúdo inteiro e informe o favorecido. O QR é renderizado a partir desse mesmo conteúdo, sem modificar dados bancários. Códigos dinâmicos, sem valor, inválidos ou de valor diferente são recusados. A verificação de estrutura/CRC não comprova banco ou titularidade: confira origem e favorecido no aplicativo bancário.

Ao alterar preço, gere outro código do mesmo valor. Pix vazio bloqueia novas contratações daquele serviço. Pedidos existentes preservam preço, duração e Pix originais. Antes da abertura, leia cada QR e Copia e Cola no banco e confira favorecido e valor; não é necessário transferir só para conferir a leitura.

## Fluxo de atendimento

1. Cliente confirma e-mail, escolhe serviço e informa nome, contato, perguntas e contexto. O banco cria UUID e número sequencial, calcula o valor pelo serviço e mantém pedido/pagamento pendentes.
2. Cliente paga no banco. O botão de comprovante abre WhatsApp se `RECEIPT_WHATSAPP` contiver DDI+DDD+número, somente dígitos. O comprovante deve ser anexado manualmente no aplicativo. Sem número configurado, oferecemos e-mail. Informar envio **não confirma pagamento**.
3. Administrador confere crédito real no extrato, valor e pagador. Aprova com identificador da transferência ou rejeita com motivo. Uma referência bancária não aprova dois pedidos.
4. Administrador gera link individual e encaminha por e-mail ou redes sociais. O botão de e-mail prepara a mensagem, não envia automaticamente. Link expira em 48 horas, exige conta titular e só admite uma reserva bem-sucedida. Novo link revoga o anterior. Segredo fica no fragmento da URL; banco guarda somente hash.
5. Cliente escolhe dia/horário disponíveis. A duração é o tempo reservado à produção da leitura, não duração garantida do arquivo nem chamada ao vivo.
6. Administrador envia áudio(s) e foto(s), até 20 MB por arquivo, e conclui. O upload vai direto ao Storage privado por URL assinada; o servidor valida formato antes de registrar. Cliente só acessa após conclusão. Links de leitura duram 5 minutos; não os compartilhe.

## Agenda e reagendamento

Agenda de **um profissional**, em `America/Sao_Paulo`. Cadastre faixas semanais em `/admin/agenda`; nenhuma disponibilidade fictícia é criada. Padrões editáveis: intervalo 10 min, inícios a cada 15 min, antecedência 24 h, horizonte 60 dias, até 2 reagendamentos com antecedência de 24 h.

Cadastre feriados manualmente: 00:00 do dia até 00:00 do dia seguinte. Também são aceitos intervalos específicos. Não há importação automática de feriados. Bloqueios que conflitem com reserva existente são recusados; reagende ou cancele antes.

Cliente solicita reagendamento pelo contato/área da conta. Administrador gera novo link quando permitido. A troca é transacional: se o novo horário falhar, o anterior permanece. A administração pode ultrapassar o limite de reagendamentos do cliente, mas respeita disponibilidade e conflitos. Mudar faixas/regras não cancela reservas existentes.

Cancelamento libera horário e revoga links; **não executa reembolso bancário**. Devoluções são feitas e documentadas manualmente. O dashboard mostra créditos aprovados, não saldo líquido bancário nem contabilidade de reembolsos.

## Administração

Dashboard com totais e série diária; pedidos com filtros/paginação; agenda diária/semanal/mensal; serviços/Pix; clientes/histórico; privacidade e auditoria. CSV com período e proteção contra fórmulas. Datas em São Paulo. Conta exibe os 100 pedidos recentes; agenda administrativa consulta até 1.000 registros, auditoria mostra 50 recentes. Histórico adicional pode ser consultado/exportado pelo ambiente administrativo do banco, conforme a necessidade.

## Segurança e LGPD

Preços/status não são aceitos do navegador. Escritas diretas são revogadas; RPCs verificam identidade/permissões. Todas as tabelas da aplicação têm RLS. Reservas usam trava transacional, consumo atômico de token, índice único por pedido e exclusão GiST de intervalos. Arquivos são privados e mutações HTTP verificam origem/sessão. A limitação SQL por conta não substitui proteção de rede/autenticação contra abuso.

Há política de privacidade e solicitações de acesso, correção/exclusão. **Adequação operacional à LGPD não se resume ao código.** Antes da operação comercial, revise identificação legal do controlador, bases aplicáveis, retenção, transferências internacionais, fornecedores e cancelamento com orientação apropriada. Não há analytics ou cookies publicitários implementados. Oriente clientes a não enviar informações sensíveis desnecessárias ou dados de terceiros.

Defina prazos reais de retenção antes da abertura. Marcar solicitação como resolvida não apaga dados automaticamente. Verifique identidade/deveres de conservação, atenda pelo ambiente administrativo, registre a providência e remova arquivos quando aplicável. Não apague usuários sem avaliar vínculos e registros necessários. Restrinja backups/exports e teste restauração. Analise e remova uploads abandonados sem metadados; nunca apague arquivos usados por consultas.

## Hospedagem e domínio

É necessária hospedagem **Next.js/Node com SSR e Route Handlers**. GitHub Pages e hospedagem exclusiva de HTML não executam o sistema. Ao importar o repositório completo, configure **Root Directory `app`**. Para o pacote somente da aplicação, use a pasta de package.json.

Configure as variáveis antes do build. Use `npm ci`, `npm run build`. Em Node dedicado, execute `npm run start -- --hostname 0.0.0.0` com HTTPS/reverse proxy do provedor. Teste em homologação e projeto Supabase separado. A hospedagem deve suportar download interno de 20 MB e tempo de execução da validação dos arquivos; os bytes de upload não passam pelo corpo da requisição Next.

Adicione `tarotify.site` ao novo provedor e aplique **os registros DNS fornecidos por ele**, somente depois da validação. Preserve registros MX de e-mail. O CNAME original permanece na raiz do repositório como referência da versão HTML; não configura sozinho uma hospedagem Node. Rotas `.html` antigas redirecionam às novas. Só desative a hospedagem antiga após validar domínio, HTTPS, autenticação e contratação.

## Testes

```sh
npm run lint
npm run build
npm run typecheck
npm run test
npm run test:integration
npx playwright install chromium
npm run test:e2e
```

Build gera os tipos de rotas usados no typecheck. Integração inicia PostgreSQL real isolado, porta 55439, encerrado ao final. Personalize `TEST_DATABASE_PORT`/`TEST_DATABASE_DIR` se necessário. Diretório padrão: `../../work/`, apenas dados de teste. Auth/Storage e auth.uid são reproduzidos localmente para testar migrations. Isso não testa serviços remotos nem e-mail. Pix sintético existe só no teste isolado; nunca leve fixtures à produção. Consulte `VALIDACAO.md`.

## Estrutura

- `src/app`: páginas públicas/cliente/admin e rotas de servidor.
- `src/components`: formulários, calendários, identidade visual.
- `supabase/migrations`: tabelas, funções, RLS e Storage.
- `supabase/seed.sql`: somente os sete serviços reais.
- `.env.example`: configuração sem segredos.
- `tests`: navegação, acesso e integridade.

O pacote HTML é a vitrine independente anterior, atualizada. Login, pagamento e agenda pertencem à aplicação Next.js.

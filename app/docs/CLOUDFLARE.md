> Atualização de 13/12/2026: para novos pagamentos, siga [MERCADO-PAGO.md](MERCADO-PAGO.md). As referências a Pix direto/conferência manual abaixo são do fluxo anterior. A conciliação Checkout Pro usa uma chave Supabase privada **somente no servidor**, nunca no frontend. Consulte o [estado da publicação](PUBLICACAO-2026-12-13.md); registros de testes anteriores são históricos.

# Cloudflare Workers, GitHub Desktop e domínio

## Arquitetura preservada

O diretório raiz da aplicação no repositório continua **`app/`**. Next.js 16.5.1 e React 19.3.1 executam com `@opennextjs/cloudflare` 1.20.20 e Wrangler 4.172.1. O Supabase mantém Auth, PostgreSQL/RLS e Storage. GitHub versiona o código; não é necessário contratar servidor Node separado. Não use GitHub Pages ou exportação estática para executar login, painel e APIs.

Foi mantido OpenNext para aproveitar a aplicação existente. A Cloudflare também apresenta outras opções de Next.js, mas a entrega não migra framework nem depende da Vercel. [Guia OpenNext na Cloudflare](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/).

## Limites gratuitos e possíveis custos

Workers e SMTP consultados em 12/12/2026; demais franquias registradas na preparação anterior; confirme no painel do provedor antes de publicar ou trocar de plano.

| Recurso | Limite relevante / consequência |
|---|---|
| Workers Free | 100.000 requisições/dia, 10 ms de CPU por invocação, memória 128 MB. SSR do Next pode ultrapassar a CPU gratuita; medir em homologação hospedada é obrigatório antes de assumir custo zero. |
| Workers Builds Free | 3.000 minutos de build/mês, um build simultâneo, até 20 minutos por build. |
| Supabase Free | Banco 500 MB, arquivos 1 GB, franquias de tráfego e autenticação; projeto pode pausar após uma semana de inatividade. Áudios e fotos consomem rapidamente o espaço. |
| E-mail | O SMTP padrão do Supabase é restrito. Pode ser necessário um provedor SMTP externo; escolha uma franquia gratuita compatível ou aprove o custo antes. |
| Domínio | A renovação de tarotify.site na Hostinger continua sendo um custo do domínio. Trocar hospedagem não elimina essa renovação. |

Fontes: [limites Workers](https://developers.cloudflare.com/workers/platform/limits/), [preços Workers](https://developers.cloudflare.com/workers/platform/pricing/), [limites de Builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), [Supabase](https://supabase.com/pricing), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

Workers Paid tem cobrança mínima de US$ 5/mês; Supabase Pro parte de US$ 25/mês. Nenhum foi habilitado por esta entrega. Se o Free não atender ao uso real, avalie otimização, franquia de arquivos e plano pago **antes de autorizar custos**. Teste local e dry-run não medem CPU nem cotas da conta hospedada. Não foi prometida operação gratuita ilimitada.

Não há R2, D1, KV, Cloudflare Images, API bancária ou provedor de mensagens obrigatório. Os arquivos grandes sobem diretamente ao Supabase. Comprovantes e entregas usam validação de cabeçalho; imagens QR são decodificadas integralmente com limite de 5 MB/1 milhão de pixels para comparação de payload, aumentando consumo de CPU. O CSV é dividido em lotes. O QR é renderizado no navegador. A imagem de compartilhamento é estática. Rotas autenticadas usam `no-store` e não devem receber regra “Cache Everything”.

## Instalação local

Use Node.js **22.12+** e npm. Use a mesma versão do build hospedado (Node 24.22 na última publicação) em Linux/WSL para maior paridade. OpenNext emite aviso de suporte limitado ao Windows; o build e workerd locais passaram neste Windows, mas o ambiente Linux da Cloudflare deve ser homologado.

```powershell
cd app
npm ci
Copy-Item .env.example .env.local
# Edite .env.local com a URL e a chave pública do seu projeto de homologação.
npm run dev
```

URL local Next: `http://127.0.0.1:3000`. Para preview Workers, copie `.dev.vars.example` para `.dev.vars`, use URL `http://127.0.0.1:8787` e as mesmas chaves públicas do projeto de homologação. Configure também o build com esses valores. Para permitir HTTP localhost no preview do bundle de produção, `.dev.vars.example` traz `ALLOW_LOCAL_HTTP_ORIGIN=true`. Use essa opção somente no computador; nunca a habilite no Worker hospedado. Sem ela, a proteção aceita apenas HTTPS em produção. `.env.local` e `.dev.vars` são ignorados pelo Git; nunca os inclua no ZIP ou commit.

```sh
npm run cf:build
npm run check:cloudflare
npm run cf:preview
```

`cf:build` é alias de `build:cloudflare`; `cf:preview` é alias de `preview:cloudflare`; `cf:deploy` preserva o nome existente e executa `deploy:cloudflare`. `cf:setup` executa `npm ci`, pois adapter e Wrangler já estão fixados no lockfile. `check:cloudflare` é dry-run: não publica.

## Variáveis de build e execução

| Variável | Local / Cloudflare | Conteúdo |
|---|---|---|
| NEXT_PUBLIC_APP_URL | Build e runtime | `https://tarotify.site` em produção. |
| NEXT_PUBLIC_SUPABASE_URL | Build e runtime | URL do projeto, sem senha. |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Build e runtime | Chave publishable ou anon legada; nunca service_role/secret. |
| TRUSTED_ORIGINS | Runtime servidor | Origens HTTPS exatas adicionais, separadas por vírgula, por exemplo o endereço workers.dev real de homologação. Vazio se não necessário. |
| RECEIPT_WHATSAPP | Runtime servidor, opcional | Número real com DDI+DDD, somente dígitos; vazio esconde botão. |

Variáveis `NEXT_PUBLIC_*` são públicas e incorporadas no build. Mudá-las exige reconstrução. Configure-as nas variáveis de **Builds** e nas **Variables and Secrets** do Worker; somente configurar runtime não corrige um bundle já construído com outro projeto. Não coloque segredos em `NEXT_PUBLIC_*` ou em `wrangler.jsonc`. O validador de deploy recusa chaves secretas e URLs públicas inválidas sem imprimir seus valores.

O script de deploy precisa enxergar as três variáveis públicas no ambiente onde é executado. A integração Builds deve fornecê-las. Para CLI local, o validador carrega os arquivos de ambiente pelo `@next/env`, incluindo `.env.local`. Use a configuração de produção correta no momento da publicação autorizada; não cole segredos no histórico. Para habilitar pagamentos, grave SUPABASE_SECRET_KEY, MERCADOPAGO_ACCESS_TOKEN e MERCADOPAGO_WEBHOOK_SECRET como segredos de execução no Worker. Veja as demais variáveis em [Mercado Pago](MERCADO-PAGO.md#3-cloudflare-workers).

## Configuração do Worker existente

Preserve o projeto Worker já associado ao site. O `wrangler.jsonc` mantém `name: tarotify`, `main: .open-next/worker.js`, `compatibility_date: 2026-12-09`, `nodejs_compat`, assets `.open-next/assets` ligados a `ASSETS` e a referência `WORKER_SELF_REFERENCE` ao próprio Worker. Se o Worker real tiver outro nome, ajuste **ambos** os nomes em uma alteração revisada antes de publicar; não crie outro projeto acidentalmente. `keep_vars` conserva variáveis configuradas no painel. O arquivo conserva a rota de domínio personalizado `tarotify.site` já publicada; não altere seu destino.

Foi mantido `middleware.ts` para renovação da sessão e cabeçalhos privados, pois o Node proxy do adapter ainda é experimental na versão selecionada. Next emite aviso de depreciação, sem falhar o build. Não aplique automaticamente o codemod para `proxy.ts` sem retestar o adapter. `images.unoptimized` evita dependência do serviço Images. O domínio e as rotas já configurados no painel devem permanecer como estão.

## Publicação pelo GitHub Desktop

1. Abra o repositório `victorgabrielnunes2026/tarotify.io-` no GitHub Desktop e faça **Fetch origin**. Se houver alterações locais suas, revise-as antes de qualquer atualização.
2. Selecione a branch de trabalho `feat/cloudflare-painel-tarotify` quando disponível no remoto, ou crie uma branch de revisão a partir da principal e copie o código atualizado para `app/`. Preserve seus arquivos `.env.local` apenas no computador.
3. Confira a lista de Changes: código, documentação, lockfile e migrations. Não inclua `node_modules`, `.next`, `.open-next`, `.wrangler`, `.cloudflare-check`, `.env*` reais, `.dev.vars` reais, comprovantes ou dados pessoais.
4. Faça commit e **Push origin** na branch de revisão. A branch de produção da integração Cloudflare deve continuar sendo a principal. Se sua integração publica todas as branches, ajuste a política antes de enviar mudanças. Uma branch de revisão não deve substituir tarotify.site.
5. Na Cloudflare, confira Workers & Pages → Worker existente → Settings/Builds: repositório correto, diretório raiz `app`, branch de produção correta. Comando de build: `npm run cf:build`. Comando de deploy: `npm run cf:deploy`. Instalação via lockfile (`npm ci`); Node 22.12+.
6. Use homologação separada com Supabase separado, configure variáveis e teste todos os fluxos. Não use produção como ambiente de fixtures. Se usar preview de branch, inclua sua origem exata e callback no Supabase de homologação.
7. Depois de homologar, preparar a janela de atualização das migrations e obter autorização do responsável, faça merge da branch revisada na branch que a Cloudflare acompanha. Isso poderá disparar deploy automaticamente. A integração é quem publica; não é necessário executar Wrangler manualmente também.
8. Acompanhe o build, os logs e as métricas. Valide domínio, HTTPS, cadastro, login, pedidos e agenda. Se uma alteração precisar de correção, faça novo commit/migration incremental. Não apague dados para tentar “voltar”.

Esta entrega não fez merge na principal nem executou deploy. O comando manual `npm run cf:deploy` é fornecido apenas como alternativa para uso autorizado.

## Domínio Hostinger

Como tarotify.site já está publicado na Cloudflare, **não altere DNS nem nameservers se a conexão já funciona**. Confira apenas se o Worker existente mantém o domínio personalizado.

Para uma configuração inicial ou recuperação autorizada: adicione o domínio à sua conta Cloudflare, confira os registros importados e preserve MX/TXT de e-mail e outros serviços. No hPanel da Hostinger, abra Domínios → DNS/Nameservers e substitua somente pelos dois nameservers que a sua conta Cloudflare fornecer. Não use nomes genéricos de exemplos. O registro e a renovação continuam na Hostinger; não é necessário transferir o domínio.

Se houver DNSSEC antigo, siga o procedimento de migração do provedor antes da troca e reconfigure o DS correto depois. Aguarde a zona ficar ativa. No Worker existente, em Settings → Domains & Routes, use Custom Domain para `tarotify.site`. Remova somente um registro conflitante depois de revisar o impacto; não apague toda a zona. Cloudflare gerencia DNS e certificado para o domínio do Worker. Se usar `www`, configure também esse nome e o redirecionamento desejado, com as origens de Auth correspondentes.

O arquivo CNAME da vitrine HTML na raiz não configura o Worker. Preserve-o como histórico, mas não aponte o sistema completo para GitHub Pages. Teste HTTPS e callbacks antes de desativar hospedagem anterior. Nenhum registro foi alterado automaticamente.

Referências: [domínios personalizados Workers](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), [configuração DNS Cloudflare](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/), [nameservers na Hostinger](https://www.hostinger.com/support/1696789-how-to-change-nameservers-at-hostinger/).

## Revisão atual: aprovação, e-mail e custos

O domínio e o Worker já foram publicados em 11/12/2026. A branch local atual não foi enviada ao GitHub nem implantada. Antes de fazer push, confira regras de builds de branches: um push pode publicar um preview automaticamente. A autorização específica deve abranger migrations, push/merge e deploy. Mantenha `main` intacta até lá. No GitHub, abra uma PR revisável depois dessa autorização e confirme Root Directory `app`, build `npm run cf:setup && npm run cf:build`, deploy `npm run cf:deploy`.

Acrescente somente se for ativar e homologar e-mails: `TRANSACTIONAL_EMAIL_ENABLED=false` inicialmente, `MAIL_HTTP_ENDPOINT` HTTPS confiável e `MAIL_HTTP_TOKEN` como Secret servidor. São independentes do SMTP Auth. Veja EMAILS.md. Nunca use prefixo NEXT_PUBLIC para token ou senha.

O catálogo usa cliente público separado e deduplicação React por renderização, sem cache persistente de catálogo. A página de contato é dinâmica; o rodapé de páginas estáticas se atualiza no navegador por /api/public-contacts (quatro campos públicos, cache HTTP de 60 segundos). Sem JavaScript, páginas estáticas conservam os contatos do último build. Isso preserva HTTP 404 de caminhos inexistentes e evita tornar todo o site SSR. Não adicione cache compartilhado a páginas privadas. Uma estratégia persistente de cache público exige adapter de cache e invalidação verificada; não foi introduzida implicitamente.

Os limites Free atuais de Workers incluem 100 mil requisições/dia, 10 ms CPU e 128 MB. Decodificar QR e renderizar Next podem ultrapassar CPU; build/dry-run não comprovam enquadramento. Meça p50/p95, erros 1102, memória, subrequests e storage numa homologação autorizada. Nenhum upgrade foi feito. Se não couber, preserve contratações suspensas e apresente orçamento/otimização antes de escolher um plano.

Resend é uma opção a avaliar para SMTP: a tabela consultada apresenta 3.000 e-mails/mês e 100/dia no Free; confirme limites e autentique domínio antes de configurar. Não foi contratada nem integrada automaticamente. [Preços](https://resend.com/pricing). Áudios/fotos, downloads repetidos, SMTP, build e renovação de domínio podem gerar necessidade de contratação futura.

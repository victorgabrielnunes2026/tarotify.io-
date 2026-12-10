# Publicação na Cloudflare Workers (pré-configuração)

Esta configuração é candidata à publicação, não uma implantação validada. A instalação do adaptador não pôde ser executada no ambiente de preparação (registro npm inacessível). A compatibilidade das versões originais de Next.js, React e demais dependências precisa ser confirmada. Não use --force nem --legacy-peer-deps para ocultar conflitos.

## 1. Preparar dependências
Com Node.js 22, na pasta app, execute `npm run cf:setup`. Isso instala OpenNext e Wrangler e atualiza package.json e package-lock.json. Envie ambos ao GitHub. Depois, `npm ci` deve funcionar. A configuração original do Next e as migrations SQL foram preservadas.

## 2. Supabase
Crie um projeto de homologação e execute migrations e seed na ordem do guia CONFIGURACAO.md. Configure autenticação e URLs de redirecionamento para a URL de teste e posteriormente para https://tarotify.site. Não publique senhas, service_role ou .env.local.

## 3. Cloudflare
Workers & Pages > Create application > conectar GitHub. Escolha o repositório e branch corretos. Diretório raiz: `app`. Nome do Worker: `tarotify` (se mudar, altere também name e services[0].service em wrangler.jsonc). Com dependências já instaladas e lock atualizado, use build command `npm run cf:build` e deploy command `npm run cf:deploy`. Configure Node 22 no ambiente de build. Se não puder preparar localmente, tente build command `npm run cf:setup && npm run cf:build` provisoriamente; depois registre o lock atualizado no GitHub para builds reproduzíveis.

Configure no ambiente de build e nas variáveis de runtime do Worker:
- NEXT_PUBLIC_APP_URL: URL HTTPS exata do Worker de teste (sem barra final), depois https://tarotify.site.
- NEXT_PUBLIC_SUPABASE_URL: URL do projeto Supabase.
- NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: chave pública do projeto.
- RECEIPT_WHATSAPP: opcional, dígitos internacionais.

NEXT_PUBLIC_* são incorporadas no build: mudar exige novo build/deploy. O código valida a origem das requisições; não desative essa proteção para testar. Use a URL exata configurada.

## 4. Validação obrigatória
Execute npm run lint, npm run typecheck, npm run test, npm run test:integration, npm run cf:build e npm run cf:preview. Verifique catálogo, cadastro/login, cookies, Pix, aprovação manual, agendamento, administração, upload privado e acesso negado a outros clientes. Teste arquivos de até 20 MB e a imagem de compartilhamento. Confira logs, tamanho do bundle e limites de CPU/memória do plano gratuito. O proxy de autenticação do Next 16 também requer validação específica no adaptador. Se houver incompatibilidade, não publique até resolver. Não há garantia de que o plano gratuito comporte todas as operações.

## 5. Domínio
Somente após os testes, adicione o domínio à Cloudflare e siga os nameservers fornecidos, preservando MX/TXT. Em Workers > tarotify > Settings > Domains & Routes, adicione o domínio personalizado. Remova registros conflitantes do GitHub Pages no momento da troca e atualize as URLs do Supabase e do build. Não cancele o registro na Hostinger. Mantenha o site antigo até a migração.

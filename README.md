# Portfólio

Portfólio estático com painel administrativo executado no Cloudflare Pages. A API usa Pages Functions, D1 para os dados e R2 para imagens e currículo. O painel e as operações administrativas são protegidos por Cloudflare Access.

## Desenvolvimento local

Requisitos: Node.js 24 e uma conta Cloudflare para criar os recursos.

```sh
npm install
npx wrangler d1 create portifolio
npx wrangler r2 bucket create portifolio-assets
```

Copie o `database_id` mostrado pelo primeiro comando para `wrangler.jsonc`. Aplique o schema local e inicie o ambiente:

```sh
npx wrangler d1 migrations apply portifolio --local
npm run dev
```

O comando `dev` compila o site e executa as Pages Functions localmente. Para refletir mudanças no frontend, execute o build novamente.

Para testar rotas administrativas localmente, crie `.dev.vars` na raiz com os valores da equipe e do aplicativo Cloudflare Access:

```dotenv
CF_ACCESS_TEAM_DOMAIN=your-team.cloudflareaccess.com
CF_ACCESS_AUD=your-access-application-audience
```

## Publicação no Cloudflare Pages

Conecte este repositório no Cloudflare Pages usando:

- Comando de build: `npm run build`
- Diretório de saída: `dist`
- Versão do Node.js: `24`

Crie o banco e o bucket remotos, atualize o `database_id` no `wrangler.jsonc` e aplique as migrations:

```sh
npx wrangler d1 create portifolio
npx wrangler r2 bucket create portifolio-assets
npx wrangler d1 migrations apply portifolio --remote
```

Configure `CF_ACCESS_TEAM_DOMAIN` e `CF_ACCESS_AUD` nas variáveis de ambiente do projeto Pages, nos ambientes de produção e preview. No painel Cloudflare Zero Trust, crie uma aplicação self-hosted que proteja os caminhos `/admin*` e `/api/admin*`, permitindo somente as identidades autorizadas. O middleware da API também valida a assinatura, emissor e audiência do token Access; não exponha as rotas administrativas sem configurar essa proteção.

## Dados existentes

O schema inicial está em `migrations/0001_init.sql`. Dados que estavam no banco anterior não são copiados automaticamente: exporte os registros de configurações, projetos e habilidades e importe-os no D1 antes da publicação. Uploads novos são armazenados no bucket R2 e servidos pela rota pública `/api/files/`.


git commit --allow-empty -m "Trigger Cloudflare deployment"
git push
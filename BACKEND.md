# Ativação do acesso

1. No projeto Supabase destinado ao Dieta Selvagem, aplique as migrações de acesso, área pessoal e administração da pasta `supabase`. Confira as políticas de acesso antes de utilizar dados de compradores.
2. Na Vercel, configure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RATE_LIMIT_SECRET` (32 bytes aleatórios ou mais), `CAKTO_WEBHOOK_SECRET` e `APP_ORIGIN` (origem HTTPS canônica). A chave service role e os segredos ficam exclusivamente no servidor.
3. No Supabase Auth, habilite e-mail, configure SMTP, Site URL e o retorno permitido para a raiz da mesma origem. Mantenha o link de confirmação no modelo de e-mail. O envio ocorre somente depois que o comprador abre a área pessoal e solicita o link.
4. Cadastre os IDs reais de oferta ou produto Cakto em `ds_products`. A oferta tem precedência quando também existir mapeamento do produto. Essencial deve mapear `guia,jornada,receitas`; Plus também inclui `pos,vitalidade,elixires,treinamento`. Em cada bump, deixe o plano nulo e inclua apenas o módulo adquirido. A permissão é calculada para cada requisição. Um bump vinculado ao pedido original requer que esse pedido esteja aprovado.
5. Cadastre a URL HTTPS `/api/cakto` na Cakto para todos os produtos e bumps. Selecione compra aprovada, reembolso, chargeback, cancelamento de assinatura e renovação quando aplicável. A API valida os cabeçalhos assinados sobre os bytes originais e aceita entregas individuais e agrupadas. Reenvie entregas históricas reais que precisem ser importadas para essa instalação. Uma entrega de exemplo avalia o transporte; somente ofertas e produtos mapeados concedem permissão.
6. Na administração, revise e publique os módulos. A API de leitura verifica a sessão, a compra atual e o módulo antes de responder e transmite apenas a edição publicada ou itens já aprovados. Sirva como conteúdo estático apenas o diretório de build do frontend. Mantenha o catálogo editorial, as migrações e a pasta server fora de public.

## Verificação ao ativar

Confira os fluxos com uma venda de teste da loja, reenvio do mesmo evento, reembolso e tentativa posterior com o mesmo cookie. Verifique o envio do link de acesso pessoal e o retorno na mesma origem. Use outra conta autenticada para confirmar o bloqueio de troca de identidade. A ausência de configuração retorna uma mensagem de indisponibilidade. O app nunca cria uma compra para simular uma aprovação.

## Referências

[Eventos, lote e assinatura da Cakto](https://docs.cakto.com.br/conceitos/webhooks) · [Link de autenticação do Supabase](https://supabase.com/docs/reference/javascript/auth-signinwithotp)

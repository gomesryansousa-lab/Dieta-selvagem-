# Dieta Selvagem

Implementação inicial mobile-first em React, TypeScript e Tailwind.

## Executar
Use Node 22 ou superior. Execute npm ci e npm run dev. O comando npm run build gera o frontend. As funções em api são executadas na Vercel. npm run dev serve somente a interface.

## Configurar
Consulte BACKEND.md. Aplique supabase/001-access.sql, supabase/personal.sql e supabase/admin.sql nessa ordem. Configure as variáveis de .env.example no servidor. Cadastre os produtos reais e valide webhooks em ambiente de teste separado.

## Estado da entrega
Build do frontend validado. Acesso educativo por e-mail, integração preparada com Supabase/Cakto, autenticação por link para dados privados, demonstração isolada de três dias, interface administrativa e Empório implementados.
A biblioteca completa de 120 receitas, 30 dias e demais módulos ainda está pendente. O catálogo está vazio e informa preparação editorial. As integrações não foram ativadas com credenciais reais. Testes end-to-end e revisão completa de segurança ainda não foram concluídos. O Mentor precisa de recuperação do conteúdo publicado, revisão de limites configuráveis e validação real do provedor antes da ativação.
A publicação na Vercel foi bloqueada pela revisão automática de autorização. Não houve implantação.

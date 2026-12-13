# Segurança

Obrigado por ajudar a manter o EtiquetaJá seguro.

## Reportar uma vulnerabilidade

Não publique detalhes de uma vulnerabilidade explorável em uma issue pública. Entre em contato com a Axiomatex pelo canal de contato publicado em https://axiomatex.com e inclua passos para reproduzir, impacto observado e, se possível, uma prova de conceito não destrutiva.

## Boas práticas do projeto

- Nunca inclua arquivos `.env.local`, tokens, senhas, chaves secretas ou dados pessoais em commits.
- A chave Supabase publishable pode estar no frontend; ela não substitui autorização. O acesso aos dados deve ser limitado pelas políticas RLS.
- Chaves `service_role` e `sb_secret` nunca podem ser incluídas no frontend, no Git ou em variáveis `VITE_*`.
- Toda tabela acessível pelo cliente deve ter RLS habilitado e políticas revisadas.
- Valide arquivos importados como entrada não confiável.

## Escopo

O EtiquetaJá é uma aplicação web. A segurança da conta e do banco depende também das configurações do projeto Supabase, Google OAuth, SMTP e domínio de produção.

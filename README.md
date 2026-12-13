# EtiquetaJá

**Crie, personalize e imprima etiquetas. Sem complicação.**

EtiquetaJá é um editor visual de etiquetas para uso diário. Crie uma etiqueta do zero ou comece por um modelo, organize elementos em camadas, gere QR Codes e códigos de barras, salve seus trabalhos e imprima em tamanho físico.

## Recursos

- Editor visual com unidades em milímetros.
- Criação livre: textos, formas, imagens, QR Codes e códigos CODE128.
- Seleção, movimentação, redimensionamento, rotação, duplicação e exclusão de elementos.
- Modelos iniciais e biblioteca de modelos personalizados.
- Biblioteca de projetos e modelos sincronizada com a conta Supabase.
- Salvamento automático do rascunho neste dispositivo e backup/importação em JSON.
- Cadastro e login por e-mail, recuperação de senha e login social com Google (após configurar credenciais OAuth).
- Perfis iniciais por fabricante de impressora e campo para modelo.
- Impressão de múltiplas cópias e ajustes de papel.
- Interface responsiva.
- Conta necessária para acessar o estúdio; os projetos salvos e modelos ficam vinculados ao usuário.

## Estado dos dados e privacidade

O rascunho em edição e as preferências do navegador continuam locais. Projetos salvos e modelos personalizados são sincronizados com o Supabase por usuário, protegidos por Row Level Security (RLS). Na primeira entrada, a biblioteca local existente é importada quando a conta ainda não tem dados na nuvem.

A autenticação usa Supabase Auth: e-mail/senha, confirmação de e-mail, recuperação de senha e Google OAuth. O login com Google exige credenciais OAuth próprias no Google Cloud e ativação do provedor no Supabase. Para envio confiável de confirmação e recuperação em produção, configure SMTP próprio (por exemplo, Resend).

## Impressoras

Os perfis por fabricante aplicam configurações iniciais de papel e resolução, que o usuário pode ajustar. O fabricante/modelo informado não garante detecção física nem comunicação direta com a impressora. A seleção do dispositivo, calibração, corte, sensores e opções específicas continuam sob responsabilidade do driver do sistema operacional. Impressão direta por ZPL/EPL/TSPL e detecção automática exigem uma ponte local ou aplicativo desktop e não fazem parte desta versão web.

## Desenvolvimento local

Requisitos: Node.js 20+.

```bash
npm install
npm run dev
```

## Verificação

```bash
npm run build
npm run test
npm run preview
```

## Deploy na Vercel

1. Envie este repositório para o GitHub.
2. Na Vercel, importe o repositório.
3. Framework preset: **Vite**; build command: `npm run build`; output: `dist`.
4. Cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` nas variáveis de ambiente da Vercel.
5. O arquivo `vercel.json` já configura o fallback de rotas para a SPA.

## Preparação para Supabase

1. Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` no `.env.local` (local) e nas variáveis de ambiente da Vercel (produção).
2. As migrations `initial_workspace_schema` e `optimize_owner_policies` já foram aplicadas ao projeto remoto.
3. No Supabase Auth, configure a Site URL e os Redirect URLs para o endereço local e o domínio de produção.
4. Para Google OAuth, crie um cliente OAuth Web no Google Cloud e cadastre o callback `https://<PROJECT_REF>.supabase.co/auth/v1/callback` no Google. Ative Google em Authentication > Sign In / Providers no Supabase e informe Client ID e Client Secret.
5. Para e-mails de confirmação e recuperação em produção, configure SMTP próprio (Resend ou outro provedor) em Authentication > SMTP Settings.
6. Nunca coloque chaves `service_role` ou `sb_secret` no frontend.

## Limitações conhecidas desta versão

- Undo/redo ainda não implementados.
- Importação de planilhas e impressão de etiquetas com dados variáveis ainda não implementadas.
- PDF é gerado pelo diálogo de impressão do navegador (Salvar como PDF).
- Perfis de fabricante são presets iniciais, não uma matriz certificada de compatibilidade por modelo.
- Impressão física precisa ser validada com os modelos de impressora, mídia e drivers disponíveis.
- O rascunho em edição e os perfis de impressora ainda são locais ao navegador; projetos salvos e modelos personalizados já sincronizam com o Supabase.

## Licença

MIT. Consulte `LICENSE`.

## Documentos do projeto

- [Aviso de Privacidade](docs/PRIVACY.md)
- [Termos de Uso](docs/TERMS.md)
- [Seguran�a](SECURITY.md)


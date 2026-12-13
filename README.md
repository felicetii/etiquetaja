# EtiquetaJá

**Crie, personalize e imprima etiquetas — gratuitamente.**

O EtiquetaJá é uma ferramenta web da Axiomatex para criar etiquetas do zero, personalizar modelos, organizar dados e preparar produções em lote. Funciona no navegador, sem instalação e sem plano pago.

> **Grátis. Sem cartão. Sem assinatura.**

## Recursos

- Editor visual para criar etiquetas do zero ou adaptar modelos.
- Elementos de texto, imagem, formas, QR Code e código de barras CODE 128.
- Campos dinâmicos, validação, máscaras e fórmulas.
- Produção manual ou em lote a partir de arquivos CSV e Excel.
- Mapeamento de colunas, agrupamento de registros e pré-visualização dos dados.
- Configuração de dimensões, papel, bobina, margens e colunas.
- Histórico de produções e reimpressão a partir do retrato do layout e dos dados salvos.
- Uso como visitante: criar e imprimir sem conta.
- Conta gratuita para salvar e sincronizar projetos e modelos na nuvem.

## Como funciona

1. Crie uma etiqueta no editor ou escolha um modelo.
2. Abra **Produzir** e informe os dados manualmente ou importe uma planilha.
3. Confira os registros, as dimensões e a pré-visualização.
4. Gere o lote e imprima pelo navegador.

O editor é voltado à criação de layouts. A área de produção é otimizada para preencher dados e imprimir repetidamente.

## Armazenamento e privacidade

- É possível criar e imprimir como visitante, sem cadastro.
- Rascunhos, preferências e histórico de visitante ficam no armazenamento local do navegador.
- O login gratuito permite salvar e sincronizar projetos e modelos na nuvem.
- Os registros em nuvem são associados à conta autenticada e protegidos por políticas Row Level Security (RLS).
- Não inclua dados pessoais sensíveis ou informações confidenciais sem autorização e base legal apropriadas.

Consulte o [Aviso de Privacidade](public/privacidade.html) e os [Termos de Uso](public/termos.html).

## Impressão e limitações

A impressão é feita pelo navegador e pelo driver instalado no sistema operacional. O resultado depende da impressora, do driver, da mídia, da escala, das margens e da calibração. Faça uma impressão de teste antes de produzir em quantidade.

Os perfis de impressora são configurações iniciais, não certificações de compatibilidade. Esta versão não envia comandos diretamente por ZPL, EPL ou TSPL e não garante comunicação direta com impressoras específicas.

## Tecnologias

- React 18, TypeScript e Vite
- Supabase Auth e PostgreSQL
- QR Code e JsBarcode
- Importação de planilhas com read-excel-file
- Vitest

## Executar localmente

### Requisitos

- Node.js 20 ou superior
- npm

### Instalação

```bash
git clone https://github.com/felicetii/etiquetaja.git
cd etiquetaja
npm install
```

Crie `.env.local` na raiz:

```env
VITE_SUPABASE_URL=https://SEU_PROJETO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=SUA_CHAVE_PUBLICA
```

Use somente a chave publicável/anon no frontend. **Nunca** coloque `service_role`, `sb_secret`, tokens ou senhas em variáveis `VITE_*` ou no repositório.

```bash
npm run dev
```

## Verificação

```bash
npm run typecheck
npm run test
npm run build
```

Ou execute tudo em sequência:

```bash
npm run check
```

## Supabase

As alterações de banco estão versionadas em `supabase/migrations`. Para configurar uma nova instância:

1. Crie um projeto Supabase.
2. Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` no ambiente.
3. Aplique as migrations em ordem.
4. Configure a URL pública e as URLs de redirecionamento em Authentication.
5. Para login Google, habilite o provedor e configure as credenciais OAuth.
6. Configure SMTP de produção para mensagens de autenticação.

## Deploy na Vercel

- Framework: Vite
- Build: `npm run build`
- Diretório de saída: `dist`
- Variáveis necessárias: `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`
- Configure os domínios de produção e redirecionamento no Supabase Auth.

O arquivo `vercel.json` configura o fallback da SPA.

## Licença

Distribuído sob a licença MIT. Consulte [LICENSE](LICENSE).

---

Desenvolvido pela **Axiomatex**.
